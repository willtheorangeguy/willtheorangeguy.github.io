"""Stage both static MkDocs sites from adjacent checkouts for the Astro build.

Run with Python 3.12 and the docs requirements installed. Review the public
diff before deployment. Source checkouts and their git histories stay private.
"""

from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
apps = root.parent
with tempfile.TemporaryDirectory() as tmp:
    for repo, relative in [
        ("garmin-watchlm", "docs"),
        ("garmin-watchlm-pro", "pro/docs"),
    ]:
        source = apps / repo
        target = root / "public/watchlm" / relative
        staging = Path(tmp) / repo
        subprocess.run(
            [
                sys.executable,
                "-m",
                "mkdocs",
                "build",
                "--strict",
                "--site-dir",
                str(staging),
            ],
            cwd=source,
            check=True,
        )
        if not (staging / "search/search_index.json").is_file():
            raise RuntimeError("Missing search index")
        for file in staging.rglob("*"):
            if not file.is_file() or file.suffix in {".map", ".gz"}:
                continue
            path = file.relative_to(staging)
            if file.suffix not in {
                ".html",
                ".xml",
                ".css",
                ".js",
                ".json",
                ".svg",
                ".png",
            }:
                raise ValueError(path)
            if file.suffix in {".html", ".json", ".xml"}:
                text = file.read_text(encoding="utf8")
                if any(
                    s in text
                    for s in (
                        "github.com/willtheorangeguy/garmin-watchlm",
                        "file://",
                        "C:\\Users\\",
                    )
                ):
                    raise ValueError(f"Review private reference in {path}")
            dest = target / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, dest)
        print(f"Staged {target}")
        if target.exists():
            for dest in target.rglob("*"):
                if dest.is_file() and not (staging / dest.relative_to(target)).exists():
                    print(f"Review stale output: {dest}")
