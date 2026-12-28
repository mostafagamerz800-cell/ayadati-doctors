#!/usr/bin/env python3
"""Name the bundle after its own content and stamp that name into it.

Run after any change to the bundle: `python3 scripts/build_bundle.py`.
It strips the previous build stamp, hashes what is left, renames the file to
assets/app-<hash10>.js, writes the stamp back in, and repoints index.html.
The stamp is the name the browser actually loaded, so a page can always say
which build it is running.
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
INDEX = ROOT / "index.html"
STAMP = re.compile(r";window\.__ayaBuild='[^']*';")


def main() -> int:
    bundles = [p for p in ASSETS.glob("app-*.js")]
    if len(bundles) != 1:
        print(f"expected exactly one bundle in assets/, found {len(bundles)}: {bundles}")
        return 1
    src = bundles[0]
    body = STAMP.sub("", src.read_text(encoding="utf-8"))
    build = hashlib.sha256(body.encode("utf-8")).hexdigest()[:10]
    stamped = body + f";window.__ayaBuild='app-{build}';"
    # The file name hashes the stamped bytes, so any change at all - including a new stamp -
    # produces a new URL. The stamp itself names the build from the code it belongs to.
    name = hashlib.sha256(stamped.encode("utf-8")).hexdigest()[:10]
    target = ASSETS / f"app-{name}.js"
    target.write_bytes(stamped.encode("utf-8"))
    if target != src:
        src.unlink()
    index = INDEX.read_text(encoding="utf-8")
    index = re.sub(r"/assets/app-[0-9a-f]{10}\.js", f"/assets/{target.name}", index)
    INDEX.write_text(index, encoding="utf-8")
    print(f"{target.name}  {len(stamped.encode())} bytes  build app-{build}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
