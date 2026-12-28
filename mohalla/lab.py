"""Independent seeded runs. Protocol uses stdin for secrets, stdout for results."""

import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from bridge import Run, World, MemoryStore, ending_label, inject_event
from brain import ProviderError

SHOCKS = {
    3: [("earthquake", None)],
    7: [("unemployment", "police_officer")],
    8: [("price_shock", None), ("outbreak", "bakery_owner")],
    9: [("earthquake", None)],
    10: [("unemployment", "factory_worker_1")],
    12: [
        ("outbreak", k)
        for k in "landlord_2 domestic_helper accountant bakery_owner factory_worker_1 grocery_owner security_guard".split()
    ]
    + [("unemployment", k) for k in ("nurse", "security_guard", "day_laborer")]
    + [("price_shock", None)] * 5
    + [("earthquake", None)] * 2,
}


class Trial(Run):
    def __init__(self, path, seed, profile, mode):
        self.path = Path(path) / "lab.sqlite"
        self.world = World(seed)
        self.memory = MemoryStore()
        self.data = dict(mode=mode, profile=profile, history=[])


def simulate(seed, profile, brain, days, path):
    mode = brain["provider"]
    trial = Trial(path, seed, profile, mode)
    w = trial.world
    daily = []
    for _ in range(days):
        if mode in ("autopilot", "stub"):
            trial.advance()
        else:
            trial.model_day(dict(brain, focus="all"))
        r = trial.data["history"][-1]
        events = []
        if profile != "calm":
            for kind, target in SHOCKS.get(w.day, []):
                try:
                    events.append(inject_event(w, kind, target=target)["summary"])
                except ValueError:
                    events.append(f"Skipped {kind} {target}")
        keys = w.state.alive_keys()
        balances = [w.ledger.balance(k) for k in keys]
        gini = sum(abs(a - b) for a in balances for b in balances) / max(
            1, 2 * len(keys) * sum(balances)
        )
        daily.append(
            dict(
                day=w.day,
                alive=len(keys),
                hungry=sum(w.state.get(k)["food_days_left"] == 0 for k in keys),
                cash=sum(balances),
                gini=round(gini, 4),
                events=events,
                aid=r["aid"],
                policy=r["policy"],
                spending=r["spending"],
                usage=r.get("usage"),
                failed=sum(not a["ok"] for a in r["actions"]),
            )
        )
        if ending_label(w):
            break
    return dict(daily=daily, ending=ending_label(w) or "Horizon reached")


if __name__ == "__main__":
    cfg = json.load(sys.stdin)
    with TemporaryDirectory() as path:
        for b in cfg["brains"]:
            for seed in cfg["seeds"]:
                for profile in cfg["profiles"]:
                    row = dict(
                        provider=b["provider"],
                        model=b.get("model", ""),
                        profile=profile,
                        seed=seed,
                    )
                    try:
                        row.update(simulate(seed, profile, b, cfg["days"], path))
                    except ProviderError as exc:
                        row.update(error=str(exc))
                    except Exception:
                        import traceback

                        traceback.print_exc(file=sys.stderr)
                        row.update(error="Trial failed. Check server logs.")
                    print(json.dumps(row), flush=True)
                    if row.get("error"):
                        break
                if row.get("error"):
                    break
