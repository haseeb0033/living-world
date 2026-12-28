from policy import prepare, settle, PROFILES

"""One serialized owner of the Mohalla database. Node talks to it on private pipes."""
import json
import os
from pathlib import Path
import shutil
import sys
from time import time
import traceback
from uuid import uuid4

from agents.adapter import RealWorldAdapter
from agents.memory import MemoryStore
from agents.logging import CallLogger
from agents.personas import get_persona
from agents.stub_llm import StubLLM
from world.autopilot import run_autopilot
from world.checkpoint import load_checkpoint, save_checkpoint
from world.config import economy as config
from world.events import EVENT_TYPES, inject_event
from world.metrics import full_metrics
from world.snapshot import ending_label, open_requests, town_snapshot
from world.world import World

ROLES = {r["key"]: r for r in config.ROLES}
ILLNESSES = {i["id"]: i["name"] for i in config.ILLNESSES}
MINUTES_PER_SECOND = 0.8
MORNING = 8 * 60 + 40
MODES = ("autopilot", "stub")


def rows(world, query, args=()):
    result = world.db.execute(query, args)
    keys = [x[0] for x in result.description]
    return [dict(zip(keys, values)) for values in result]


def day_report(world, mode, result):
    amounts = dict(
        world.db.execute(
            "SELECT reason, SUM(amount_cents) FROM transactions WHERE day=? GROUP BY reason",
            (world.day,),
        )
    )
    decisions = {a["agent"]: a for a in result.get("agent_results", [])}
    purchases = {
        row[0]: row[1:]
        for row in world.db.execute(
            """SELECT a.name, t.reason, t.amount_cents, b.name
        FROM transactions t JOIN accounts a ON a.id=t.from_account
        JOIN accounts b ON b.id=t.to_account
        WHERE t.day=? AND (t.reason LIKE 'buy %' OR t.reason='gift')""",
            (world.day,),
        )
    }
    actions = []
    for action in result["results"]:
        key = action["agent"]
        meta = decisions.get(key, {})
        entry = dict(action)
        if mode == "stub":
            entry["source"] = "Stub" if meta.get("source") == "llm" else "Default"
            if meta.get("thoughts"):
                entry["note"] = meta["thoughts"][-1].replace(";", ".")
        if key in purchases:
            reason, cents, target = purchases[key]
            entry.update(item=reason.removeprefix("buy "), cents=cents, target=target)
        actions.append(entry)
    return dict(
        day=world.day,
        mode=mode,
        alive=result["alive"],
        moneyOK=result["money_ok"],
        actions=actions,
        aid=amounts.get("gift", 0),
        rent=amounts.get("rent", 0),
        income=sum(
            amounts.get(r, 0) for r in ("salary", "pension", "allowance", "work")
        ),
        spending=sum(v for k, v in amounts.items() if k.startswith("buy ")),
    )


class Run:
    def __init__(self, path, now):
        self.secret = None
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if self.path.exists():
            self.restore()
            if self.data.get("continuous"):
                self.stop("Server restarted. Reconnect to continue.")
                self.save()
        else:
            self.start(1, "autopilot", now, 1)
            self.save()

    def start(self, seed, mode, now, speed, profile="full"):
        if profile not in PROFILES:
            raise ValueError("Unknown policy")
        self.world = World(seed)
        self.memory = MemoryStore()
        self.data = dict(
            run=uuid4().hex,
            seed=seed,
            profile=profile,
            mode=mode,
            history=[],
            speed=speed,
            minute=MORNING,
            stamp=now,
        )
        self.advance()

    def save(self):
        self.data["revision"] = uuid4().hex
        self.world._set_meta("living_world", json.dumps(self.data))
        self.world._set_meta("memory", json.dumps(self.memory._notes))
        temp = self.path.with_suffix(".new.sqlite")
        save_checkpoint(self.world, temp)
        os.replace(temp, self.path)

    def restore(self):
        self.world = load_checkpoint(self.path)
        self.data = json.loads(self.world._get_meta("living_world"))
        self.memory = MemoryStore()
        self.memory._notes = json.loads(self.world._get_meta("memory"))

    def advance(self):
        prepare(self.world, self.data.get("profile", "legacy"))
        if self.data["mode"] == "autopilot":
            outcome = run_autopilot(self.world, 1)[0]
        else:
            # Import on demand. No remote LLM, API server or key loader is used.
            from orchestrator.world_graph import run_days

            outcome = run_days(
                RealWorldAdapter(self.world),
                StubLLM(),
                1,
                memory=self.memory,
                logger=CallLogger(self.path.parent / "agent_calls.jsonl"),
            )[0]
        if not outcome["money_ok"]:
            raise RuntimeError("The ledger failed its balance check.")
        report = day_report(self.world, self.data["mode"], outcome)
        settle(self.world, report)
        self.data["history"].append(report)
        if ending_label(self.world):
            self.data.update(speed=0, minute=MORNING)

    def stop(self, reason):
        self.secret = None
        self.data.update(continuous=None, stopped=reason, speed=0)

    def model_day(self, body, automatic=False):
        from brain import run_model_day

        state = self.data
        prepare(self.world, state.get("profile", "legacy"))
        outcome, usage = run_model_day(self.world, state["history"], body)
        if not outcome["money_ok"]:
            raise ValueError("Ledger error. Day unchanged.")
        report = day_report(self.world, "llm", outcome)
        settle(self.world, report)
        report["usage"] = usage
        state["history"].append(report)
        if automatic:
            session = state["continuous"]
            session["calls"] += usage["attempted"]
            if (
                ending_label(self.world)
                or session["limit"] - session["calls"] < outcome["alive"]
            ):
                self.stop(
                    ending_label(self.world)
                    or "Call limit reached for full-town rounds."
                )
                state["minute"] = MORNING
        else:
            state.update(speed=0, minute=MORNING, stopped=None)

    def sync(self, now):
        state = self.data
        live = state.get("continuous")
        rate = 24 / live["minutes"] if live else MINUTES_PER_SECOND
        minutes = max(0, now - state["stamp"]) * state["speed"] * rate
        state.update(stamp=now, minute=state["minute"] + minutes)
        if state["minute"] >= 1440:
            if live:
                # Never send a burst of missed rounds after a suspended clock.
                state["minute"] = 0
                try:
                    self.model_day(dict(**live, key=self.secret, focus="all"), True)
                except Exception as exc:
                    from brain import ProviderError

                    self.restore()
                    self.stop(
                        str(exc)
                        if isinstance(exc, ProviderError)
                        else "Model round failed. Check provider access, model and quota."
                    )
            else:
                while state["minute"] >= 1440:
                    state["minute"] -= 1440
                    self.advance()
            self.save()

    def change(self, command, body, now):
        state = self.data
        if state.get("continuous") and command not in (
            "stop",
            "speed",
            "reset",
            "influence",
        ):
            raise ValueError("Stop continuous mode first.")
        if command == "stop":
            self.stop("Continuous mode stopped.")
        elif command in ("brain", "continuous"):
            if (
                ending_label(self.world)
                or body.get("run") != state["run"]
                or body.get("day") != self.world.day
            ):
                raise ValueError("Start a new run or refresh the current day.")
            if command == "continuous":
                limit, minutes = body.get("limit"), body.get("minutes")
                if (
                    type(limit) is not int
                    or not self.world.state.alive_count() <= limit <= 420
                    or minutes not in (1, 5, 30)
                ):
                    raise ValueError("Invalid call limit or interval.")
                state.update(
                    continuous=dict(
                        provider=body["provider"],
                        model=body["model"],
                        calls=0,
                        limit=limit,
                        minutes=minutes,
                    ),
                    speed=1,
                    minute=MORNING,
                    stopped=None,
                )
                self.model_day(dict(body, focus="all"), True)
                if state.get("continuous"):
                    self.secret = body.get("key")
            else:
                self.model_day(body)
        elif command == "reset":
            seed = body.get("seed")
            mode = body.get("mode", state["mode"])
            if type(seed) is not int or not 0 <= seed <= 999999999 or mode not in MODES:
                raise ValueError("Choose a valid seed and decision mode.")
            if body.get("run") != state["run"]:
                raise ValueError("This run has already changed. Refresh to try again.")
            folder = self.path.parent / "archive"
            folder.mkdir(exist_ok=True)
            shutil.copy2(self.path, folder / (state["run"] + ".sqlite"))
            self.secret = None
            self.start(
                seed,
                mode,
                now,
                state["speed"] or (1 if ending_label(self.world) else 0),
                body.get("profile", "full"),
            )
        elif ending_label(self.world):
            raise ValueError("This run has ended. Start a new one in Settings.")
        elif (
            command == "speed"
            and type(body.get("speed")) is int
            and body["speed"] in (0, 1, 2, 5)
        ):
            state["speed"] = body["speed"]
        elif command == "mode" and body.get("mode") in MODES:
            state["mode"] = body["mode"]
        elif command == "next" or (
            command == "influence" and body.get("kind") == "morning"
        ):
            if state.get("continuous"):
                raise ValueError("Stop continuous mode first.")
            if body.get("day", self.world.day) != self.world.day:
                raise ValueError("The next day has already started.")
            state["minute"] = MORNING
            self.advance()
        elif command == "influence" and body.get("kind") in EVENT_TYPES:
            kind, target = body["kind"], body.get("target") or None
            if target and (
                kind not in ("outbreak", "unemployment") or target not in ROLES
            ):
                raise ValueError("Invalid event target.")
            inject_event(self.world, kind, target=target)
        else:
            raise ValueError("Invalid action.")
        self.save()

    def dashboard(self):
        w = self.world
        snapshot = town_snapshot(w).model_dump(mode="json")
        for person in snapshot["agents"]:
            key = person["role_key"]
            stats = w.state.get(key)
            person.update(
                persona=get_persona(key),
                inventory=w.market.inventory_of(key),
                dwelling=w.props.home_of(key),
                canFire=ROLES[key]["can_be_fired"],
                illness=ILLNESSES.get(stats["illness_id"]),
                incomeType=ROLES[key]["income_type"],
                lockout=stats["job_lockout_until_day"],
            )
        snapshot.update(
            self.data,
            minutesPerSecond=24 / self.data["continuous"]["minutes"]
            if self.data.get("continuous")
            else MINUTES_PER_SECOND,
            maxDays=config.DEFAULT_MAX_DAYS,
            metrics=full_metrics(w),
            requests=[r.model_dump(mode="json") for r in open_requests(w)],
            properties=rows(
                w,
                "SELECT id, kind, colony, owner, tenant, weekly_rent_cents, condition_points, rent_missed_days FROM properties ORDER BY id",
            ),
            ledger=rows(
                w,
                """SELECT t.id, t.day, a.name AS payer, b.name AS payee,
                           t.amount_cents AS cents, t.reason FROM transactions t
                           JOIN accounts a ON a.id=t.from_account JOIN accounts b ON b.id=t.to_account
                           ORDER BY t.id DESC""",
            ),
            log=rows(
                w,
                """SELECT id, day, kind, agent, text FROM events
                         WHERE kind NOT IN ('action_order','day_end') ORDER BY id DESC""",
            ),
        )
        return snapshot

    def handle(self, command, body, revision, now):
        try:
            if self.data.get("continuous") and (
                command in ("stop", "reset")
                or (command == "speed" and body.get("speed") == 0)
            ):
                self.data["stamp"] = now
            else:
                self.sync(now)
            if command != "world":
                self.change(command, body, now)
            data = self.data
            if revision == data["revision"]:
                return {"minute": data["minute"], "revision": revision}
            return self.dashboard()
        except Exception:
            # A failed day or partial injection must never leak into later reads.
            self.restore()
            raise


def main():
    os.umask(0o077)
    run = None
    for line in sys.stdin:
        try:
            req = json.loads(line)
            now = time()
            if run is None:
                run = Run(sys.argv[1], now)
            reply = run.handle(
                req["command"], req.get("body", {}), req.get("revision"), now
            )
            payload = json.dumps(reply, separators=(",", ":"), allow_nan=False)
        except ValueError as exc:
            payload = json.dumps({"error": str(exc)})
        except Exception:
            traceback.print_exc(file=sys.stderr)
            payload = json.dumps(
                {"error": "Could not update Mohalla. Check the server log."}
            )
        print(payload, flush=True)


if __name__ == "__main__":
    main()
