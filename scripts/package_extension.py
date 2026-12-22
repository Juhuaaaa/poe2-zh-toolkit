#!/usr/bin/env python3
"""
Pack extension/ into dist/poe2-zh-toolkit-v<version>.zip with manifest.json at zip root,
excluding macOS metadata (.DS_Store, __MACOSX, ._*). Pure Python stdlib.
"""

from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"


def should_skip(rel_path: Path) -> bool:
    for part in rel_path.parts:
        if part in {".DS_Store", "__MACOSX", "__pycache__"} or part.startswith("._"):
            return True
    if rel_path.suffix == ".pyc":
        return True
    return False


def main() -> int:
    manifest_path = EXT_DIR / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    version = manifest.get("version", "0.0.0")

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    out_zip = DIST_DIR / f"poe2-zh-toolkit-v{version}.zip"
    if out_zip.exists():
        out_zip.unlink()

    files = sorted(
        p for p in EXT_DIR.rglob("*") if p.is_file() and not should_skip(p.relative_to(EXT_DIR))
    )

    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for fp in files:
            arcname = fp.relative_to(EXT_DIR).as_posix()
            zf.write(fp, arcname)

    size_mb = out_zip.stat().st_size / (1024 * 1024)
    with zipfile.ZipFile(out_zip, "r") as zf:
        assert "manifest.json" in zf.namelist(), "manifest.json must be at zip root"

    print(f"Packed {len(files)} files -> {out_zip} ({size_mb:.2f} MB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
