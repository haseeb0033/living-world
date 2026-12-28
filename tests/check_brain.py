import io, json, sys, tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mohalla"))
from bridge import Run


def reply(req, timeout):
    assert req.get_header("Authorization") == "Bearer test-only-secret"
    prompt = json.loads(req.data)
    context = json.loads(prompt["messages"][1]["content"])
    assert context["persona"]["private_goal"] and context["recent"]
    choice = next(i for i,a in enumerate(context["menu"]) if a["type"]=="work")
    content = json.dumps(dict(choice=choice,priority="Cover the rent",summary="An extra shift will help me pay rent."))
    return io.BytesIO(json.dumps({"usage":{"prompt_tokens":240,"completion_tokens":30},"choices":[{"message":{"content":content}}]}).encode())


with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)/"test.sqlite"
    r = Run(path,0)
    body = dict(run=r.data["run"],day=1,provider="DeepSeek",model="sample",key="test-only-secret",focus="teacher")
    with patch("urllib.request.OpenerDirector.open",side_effect=reply):
        d=r.handle("brain",body,None,0)
    a=next(a for a in d["history"][-1]["actions"] if a["agent"]=="teacher")
    assert d["history"][-1]["usage"]["tokens"]=={"measured":1,"input":240,"output":30}
    assert a["source"]=="DeepSeek" and a["type"]=="work" and a["after"]["cash"]>a["seen"]["cash_cents"]
    assert d["speed"]==0 and "test-only-secret" not in json.dumps(d) and b"test-only-secret" not in path.read_bytes()
    body.update(day=2,focus="all")
    with patch("urllib.request.OpenerDirector.open",side_effect=TimeoutError):
        try:
            r.handle("brain",body,None,0)
            raise AssertionError("should fail")
        except ValueError:
            assert r.world.day==2
    with patch("urllib.request.OpenerDirector.open",side_effect=reply):
        d=r.handle("brain",body,None,0)
        assert d["history"][-1]["usage"]["attempted"]==20
    print(d["history"][-1]["usage"])

with tempfile.TemporaryDirectory() as folder:
    path = Path(folder)/"continuous.sqlite"
    r = Run(path,0)
    inboxes = []
    def conversation(req, timeout):
        ctx=json.loads(json.loads(req.data)["messages"][1]["content"])
        inboxes.extend(ctx["inbox"])
        content=json.dumps(dict(choice=0,priority="Save",summary="Save for rent.",
                                recipient=ctx["neighbors"][0],message="Can we share rent?"))
        return io.BytesIO(json.dumps({"usage":{"prompt_tokens":240,"completion_tokens":30},"choices":[{"message":{"content":content}}]}).encode())
    body.update(day=1,run=r.data["run"],limit=60,minutes=1)
    with patch("urllib.request.OpenerDirector.open",side_effect=conversation) as api:
        first=r.handle("continuous",body,None,0)
        assert first["continuous"]["calls"]==20 and first["speed"]==1
        assert "test-only-secret" not in json.dumps(first) and b"test-only-secret" not in path.read_bytes()
        r.handle("speed",{"speed":0},None,10)
        assert r.handle("world",{},None,600)["day"]==2
        r.handle("speed",{"speed":1},None,600)
        assert r.handle("world",{},None,660)["day"]==3 and inboxes
        last=r.handle("world",{},None,725)
        assert last["day"]==4 and not last["continuous"] and last["speed"]==0
        assert api.call_count==60 and r.secret is None
        body.update(day=4)
        r.handle("continuous",body,None,726)
        restarted=Run(path,800)
        assert restarted.data["speed"]==0 and not restarted.data["continuous"]
        assert api.call_count == 60 + r.world.state.alive_count()
        print("Continuous mode, inbox, pause, budget, and restart passed")
