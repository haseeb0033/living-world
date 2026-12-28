"""Offline regression checks for the comparison protocol and model adapters."""

import io
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mohalla"))
from lab import simulate
from policy import PROFILES

with TemporaryDirectory() as folder:

    def trial(p):
        return simulate(1, p, dict(provider="autopilot"), 21, folder)["daily"]

    rows = {p: trial(p) for p in PROFILES}
    assert rows["full"] == trial("full")
    assert not any(d["events"] for d in rows["calm"])
    for p in PROFILES[1:]:
        assert len(rows[p][11]["events"]) == 17
    assert any(d["policy"]["taxes"] for d in rows["mayor"])
    assert rows["vote"][0]["policy"]["ballots"]
    assert sum(d["aid"] for d in rows["cooperate"]) > sum(
        d["aid"] for d in rows["control"]
    )
    assert rows["full"][-1]["alive"] > rows["control"][-1]["alive"]

    def reply(req, timeout):
        ctx = json.loads(json.loads(req.data)["messages"][1]["content"])
        msg = dict(
            choice=0,
            action="skip",
            priority="Reserve",
            summary="Saving up.",
            recipient=ctx["neighbors"][0],
            message="I can help.",
            pledge_cents=25,
        )
        return io.BytesIO(
            json.dumps(
                dict(choices=[dict(message=dict(content=json.dumps(msg)))])
            ).encode()
        )

    for name in ("DeepSeek", "Grok", "Groq"):
        with patch("urllib.request.OpenerDirector.open", side_effect=reply):
            run = simulate(
                1,
                "full",
                dict(provider=name, key="test-secret", model="sample"),
                2,
                folder,
            )
            assert "test-secret" not in json.dumps(run)
            assert run["daily"][0]["usage"]["used"] == 20
            assert run["daily"][0]["aid"] == 500
print("Policy replay, relief, voting, cooperation and three mock providers passed.")
