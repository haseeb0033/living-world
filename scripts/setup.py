"""Fetch the exact Mohalla dependency without executing upstream installers."""

from pathlib import Path
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1] / "mohalla"
sha = "9ca52f7d7e0ac2ec260b9a33d449d6a14fa53757"
url = "https://github.com/MuhammadAbdulrehman-bit/Mohalla.git"
with tempfile.TemporaryDirectory() as folder:

    def git(*args):
        subprocess.run(["git", *args], cwd=folder, check=True)

    git("init", "-q")
    git("fetch", "--depth=1", url, sha)
    git("checkout", "-q", "--detach", sha)
    for pattern in (
        "agents/*.py",
        "contracts/*.py",
        "world/*.py",
        "world/config/*.py",
        "world/config/*.json",
        "orchestrator/__init__.py",
        "orchestrator/world_graph.py",
    ):
        for src in Path(folder).glob(pattern):
            dest = root / src.relative_to(folder)
            dest.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(src, dest)
print("Mohalla ready at", sha)
