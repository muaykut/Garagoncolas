"""Stage the newest stable game without running any code from the release."""
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import tempfile
import zipfile

VERSION = re.compile(r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)")
REPO = os.environ["GITHUB_REPOSITORY"]
API = f"repos/{REPO}/releases"


def number(tag):
    return tuple(map(int, VERSION.fullmatch(tag).groups()))


def unpack(archive, dest):
    with zipfile.ZipFile(archive) as z:
        if sum(f.file_size for f in z.infolist()) > 1024**3:
            raise ValueError("ZIP exceeds 1 GiB")
        seen = set()
        for f in z.infolist():
            path = Path(f.filename)
            if (path.is_absolute() or ".." in path.parts or "\\" in f.filename
                    or stat.S_ISLNK(f.external_attr >> 16) or path in seen
                    or any(p.lower() in {".git", ".github", ".gitmodules",
                                         "node_modules", "world.json", ".env"}
                           or p.lower().startswith(".env.") for p in path.parts)):
                raise ValueError("Unsafe or local-only ZIP entry")
            seen.add(path)
        z.extractall(dest)


def prepare(release, temp):
    tag = release["tag_name"]
    assets = [a for a in release["assets"] if a["name"].lower().endswith(".zip")]
    if len(assets) > 1:
        assets = [a for a in assets if a["name"] == f"samininyeri-{tag}.zip"]
        if len(assets) != 1:
            raise ValueError("Ambiguous release ZIP")
    archive = temp / "release.zip"
    if assets:
        with archive.open("wb") as out:
            subprocess.run(["gh", "api", "-H", "Accept: application/octet-stream",
                            f"{API}/assets/{int(assets[0]['id'])}"], stdout=out, check=True)
    else:
        subprocess.run(["git", "archive", "--format=zip", "-o", archive,
                        f"refs/tags/{tag}", "--", tag], check=True)
    root = temp / "files"
    unpack(archive, root)
    if (root / tag).is_dir():
        root = root / tag
    elif len(list(root.iterdir())) == 1:
        root = next(root.iterdir())
    for name in ("README.md", "package.json", "package-lock.json", "index.html",
                 "oyunu-ac.cmd", "launch-game.mjs", "server/server.mjs", "src/main.ts"):
        file = root / name
        if not file.is_file() or not file.stat().st_size:
            raise ValueError(f"Missing or empty {name}")
    if json.loads((root / "package.json").read_text())["version"] != tag[1:]:
        raise ValueError("package.json version differs from release tag")
    return root


def promote(releases):
    stable = [r for r in releases if not r["draft"] and not r["prerelease"]
              and VERSION.fullmatch(r["tag_name"])]
    release = max(stable, key=lambda r: number(r["tag_name"]))
    tag = release["tag_name"]
    readme = Path("README.md")
    text = readme.read_text()
    match = re.search(r"(?m)^## Güncel sürüm\n+\[(v[0-9.]+) [^\n]+", text)
    current = match[1]
    if number(tag) < number(current):
        return
    old = [p.name for p in Path(".").iterdir() if p.is_dir()
           and VERSION.fullmatch(p.name) and number(p.name) < number(tag)]
    if tag == current and Path(tag).is_dir() and not old:
        print(f"{tag} already current")
        return
    with tempfile.TemporaryDirectory() as tmp:
        game = prepare(release, Path(tmp))
        if Path(tag).exists():
            subprocess.run(["diff", "-qr", tag, game], check=True)
        else:
            shutil.copytree(game, tag)
    link = f"## Güncel sürüm\n\n[{tag} oyun dosyaları ve başlatma talimatları]({tag}/README.md)"
    text = text[:match.start()] + link + text[match.end():]
    for version in set(old + [current]) - {tag}:
        text = text.replace(f"]({version}/README.md)", f"](https://github.com/{REPO}/releases/tag/{version})")
    readme.write_text(text)
    if old:
        subprocess.run(["git", "rm", "-qr", "--", *old], check=True)
    subprocess.run(["git", "add", "--", "README.md", tag], check=True)


if __name__ == "__main__":
    rows = subprocess.check_output(["gh", "api", "--paginate", API + "?per_page=100",
                                    "--jq", ".[] | @json"], text=True)
    promote([json.loads(line) for line in rows.splitlines()])
