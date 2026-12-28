"""Optional policy interventions. All financial changes pass through the ledger."""

from agents.personas import get_persona
from world.actions import FOOD_ITEMS, buy, eat, give, buy_medicine
from world.extended import set_price, treat_illness, work

PROFILES = (
    "calm",
    "control",
    "market",
    "cooperate",
    "mayor",
    "vote",
    "advanced",
    "full",
)


def prepare(w, profile):
    w.profile = profile
    w.measures = dict(
        ballots={}, rent=[], grants=0, taxes=0, shared=0, steps=[], board=[]
    )
    if profile == "legacy":
        return
    m = w.measures
    keys = w.state.alive_keys()
    shops = [w.market.get_shop(i) for i in FOOD_ITEMS]
    crisis = (
        any(s["wholesale_cents"] > s["price_cents"] for s in shops)
        or min(s["wholesale_cents"] for s in shops) >= 600
        or sum(w.state.get(k)["food_days_left"] <= 1 for k in keys) >= 4
    )
    if profile in ("market", "full"):
        for s in shops:
            if s["price_cents"] < s["wholesale_cents"]:
                price = (s["wholesale_cents"] * 110 + 99) // 100
                if set_price(w, s["seller"], s["item"], price).ok:
                    m["steps"].append(f"{s['item']} repriced to ${price / 100:.2f}")
    if profile in ("vote", "full"):
        for k in keys:
            m["ballots"][k] = crisis and (
                w.ledger.balance(k) < 4500
                or get_persona(k)["generosity"] >= 0.5
                or w.state.get(k)["food_days_left"] <= 1
            )
        crisis = sum(m["ballots"].values()) > len(keys) / 2
    m["relief"] = crisis and profile in ("vote", "mayor", "full")
    if not m["relief"]:
        return
    if w.ledger.balance("relief") is None:
        w.ledger.open_account("relief")
    if (w.day + 1) % 7 == 0:
        m["rent"] = w.db.execute(
            "SELECT weekly_rent_cents,id FROM properties"
        ).fetchall()
        w.db.execute("UPDATE properties SET weekly_rent_cents=0")


def settle(w, report):
    p, m = w.profile, w.measures
    if p == "legacy":
        return
    w.db.executemany(
        "UPDATE properties SET weekly_rent_cents=? WHERE id=?", m.pop("rent")
    )
    cash = w.ledger.balance
    keys = sorted(
        w.state.alive_keys(), key=lambda k: (w.state.get(k)["food_days_left"], cash(k))
    )

    def pack(k):
        return next((i for i in FOOD_ITEMS if w.market.inventory_of(k).get(i, 0)), None)

    def record(k, step):
        m["steps"].append(f"{k} · {step}")
        w.log.add(w.day, "community", k, step)

    if m["relief"]:
        w.log.add(
            w.day, "community", None, "Emergency relief active. Rent suspended today."
        )
        for k in keys:
            tax = max(0, cash(k) - 3500) // 8
            if tax and w.ledger.transfer(k, "relief", tax, w.day, "relief tax").ok:
                m["taxes"] += tax
    for act in report["actions"]:
        k = act["agent"]
        pledge = act.get("pledge")
        if pledge:
            target, amount = pledge["target"], pledge["amount_cents"]
            pledge["fulfilled"] = give(
                w.ledger,
                w.state,
                w.market,
                w.log,
                k,
                target,
                w.day,
                amount_cents=amount,
            ).ok
            record(
                k,
                ("Paid" if pledge["fulfilled"] else "Could not pay")
                + f" pledge of ${amount / 100:.2f} to {target}",
            )
    for k in keys:
        a = w.state.get(k)
        advanced = p in ("advanced", "full")
        if a["illness_id"]:
            s = w.market.get_shop("medicine")
            if (
                k == s["seller"]
                and s["stock"]
                and w.ledger.transfer(
                    k, "sink", s["wholesale_cents"], w.day, "self treatment"
                ).ok
            ):
                w.market.take_stock("medicine", 1)
                treat_illness(w, k)
                record(k, "Used own medicine at cost")
            elif advanced and k != s["seller"] and buy_medicine(w, k, 1, w.day).ok:
                record(k, "Treated illness")
        if a["food_days_left"] > (1 if advanced else 0):
            continue
        if not pack(k):
            shops = sorted(
                (
                    s
                    for s in map(w.market.get_shop, FOOD_ITEMS)
                    if s["seller"] in keys and s["seller"] != k and s["stock"]
                ),
                key=lambda s: s["price_cents"],
            )
            need = dict(agent=k, fulfilled=False)
            m["board"].append(need)
            if p in ("cooperate", "full"):
                for donor in reversed(keys):
                    item = pack(donor)
                    if (
                        donor != k
                        and item
                        and w.state.get(donor)["food_days_left"] >= 2
                        and give(
                            w.ledger,
                            w.state,
                            w.market,
                            w.log,
                            donor,
                            k,
                            w.day,
                            item=item,
                        ).ok
                    ):
                        m["shared"] += 1
                        need["donor"] = donor
                        record(donor, "Shared " + item + " with " + k)
                        break
            for s in shops:
                if pack(k):
                    break
                seller = s["seller"]
                loss = max(0, s["wholesale_cents"] - s["price_cents"] - cash(seller))
                gap = max(0, s["price_cents"] - cash(k))
                if (
                    p in ("cooperate", "full")
                    and loss
                    and (not m["relief"] or cash("relief") < loss + gap)
                ):
                    # Voluntary underwriting only if the pooled contributions cover a sale.
                    pool = [
                        (d, max(0, cash(d) - 1500))
                        for d in keys
                        if d not in (seller, k) and get_persona(d)["generosity"] >= 0.5
                    ]
                    if not gap and sum(n for _, n in pool) >= loss:
                        for donor, n in sorted(pool, key=lambda x: -x[1]):
                            amount = min(n, loss)
                            if (
                                amount
                                and give(
                                    w.ledger,
                                    w.state,
                                    w.market,
                                    w.log,
                                    donor,
                                    seller,
                                    w.day,
                                    amount_cents=amount,
                                ).ok
                            ):
                                record(
                                    donor,
                                    f"Funded {seller} ${amount / 100:.2f} for {k}",
                                )
                                loss -= amount
                            if not loss:
                                break
                if m["relief"] and loss + gap <= cash("relief"):
                    for recipient, amount in [(seller, loss), (k, gap)]:
                        if (
                            amount
                            and w.ledger.transfer(
                                "relief", recipient, amount, w.day, "food relief"
                            ).ok
                        ):
                            m["grants"] += amount
                elif gap and not loss and p in ("cooperate", "full"):
                    for donor in sorted(keys, key=cash, reverse=True):
                        if (
                            donor != k
                            and cash(donor) >= gap + 1000
                            and give(
                                w.ledger,
                                w.state,
                                w.market,
                                w.log,
                                donor,
                                k,
                                w.day,
                                amount_cents=gap,
                            ).ok
                        ):
                            need["sponsor"] = donor
                            break
                if buy(w.ledger, w.state, w.market, k, s["item"], 1, w.day).ok:
                    record(k, "Bought emergency food")
            need["fulfilled"] = bool(pack(k))
        item = pack(k)
        if item and eat(w.state, w.market, k, item, world=w).ok:
            record(k, "Ate " + item)
    for action in report["actions"]:
        k = action["agent"]
        if (
            p in ("advanced", "full")
            and k in keys
            and action["type"] != "work"
            and cash(k) < 1500
            and work(w, k).ok
        ):
            record(k, "Worked an extra shift")
        if "after" in action:
            a = w.state.get(k)
            action["after"].update(
                cash=cash(k), food=a["food_days_left"], wellness=a["wellness"]
            )
    report["policy"] = m
    report["aid"], report["spending"] = w.db.execute(
        """SELECT coalesce(sum(case when reason='gift' then amount_cents end),0),
        coalesce(sum(case when reason like 'buy %' then amount_cents end),0) FROM transactions WHERE day=?""",
        (w.day,),
    ).fetchone()
    report["income"] = w.db.execute(
        "SELECT coalesce(sum(amount_cents),0) FROM transactions WHERE day=? AND reason in ('work','salary','pension','allowance')",
        (w.day,),
    ).fetchone()[0]
    if not w.ledger.money_check().ok:
        raise RuntimeError("Intervention failed ledger audit")
