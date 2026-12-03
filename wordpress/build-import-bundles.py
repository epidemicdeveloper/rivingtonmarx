"""Build the WordPress plugin ZIP and its verified media archives."""

import argparse
import hashlib
import json
import zipfile
from pathlib import Path
from urllib.parse import unquote


HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
MIME_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


def asset_manifest(seed):
    assets = {}
    for page in seed["pages"]:
        for field in page["fields"]:
            if field["type"] != "image" or not field["value"]:
                continue
            value = field["value"]
            if not value.startswith("/assets/"):
                raise ValueError(f"Seed asset is outside /assets: {value}")
            name = unquote(value.removeprefix("/assets/"))
            root = (PROJECT / "assets").resolve()
            path = (root / name).resolve(strict=True)
            if not path.is_relative_to(root) or path.suffix.lower() not in MIME_TYPES:
                raise ValueError(f"Unsupported seed asset: {value}")
            if name in assets:
                if assets[name]["asset"] != value:
                    raise ValueError(f"Conflicting paths for asset: {value}")
                if not assets[name]["alt"]:
                    assets[name]["alt"] = field.get("alt", "")
                continue
            data = path.read_bytes()
            assets[name] = {
                "asset": value,
                "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
                "mime": MIME_TYPES[path.suffix.lower()],
                "alt": field.get("alt", ""),
            }
    return assets


def write_plugin(output, manifest):
    path = output / "rivington-headless.zip"
    files = [HERE / "rivington-headless.php", HERE / "content-seed.json", HERE / "portfolio-seed.json", HERE / "navigation-seed.json", HERE / "admin-import.js", *sorted((HERE / "includes").glob("*.php"))]
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        for file in files:
            archive.write(file, f"rivington-headless/{file.relative_to(HERE).as_posix()}")
        archive.writestr("rivington-headless/asset-checksums.json", json.dumps(manifest, ensure_ascii=False, separators=(",", ":")))
    return path


def write_assets(output, manifest, budget):
    batches = []
    batch = []
    size = 0
    for name, item in sorted(manifest.items()):
        entry_size = item["bytes"] + 1024  # ZIP headers and small expansion margin.
        if entry_size > budget:
            raise ValueError(f"Asset exceeds the archive budget: {name}")
        if batch and (size + entry_size > budget or len(batch) == 10):
            batches.append(batch)
            batch = []
            size = 0
        batch.append(name)
        size += entry_size
    if batch:
        batches.append(batch)

    paths = []
    for number, names in enumerate(batches, start=1):
        path = output / f"rivington-assets-{number:02}.zip"
        with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as archive:
            for name in names:
                archive.write(PROJECT / "assets" / name, name)
        paths.append(path)
    return paths


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Output directory for the plugin ZIP and image archives")
    parser.add_argument("--max-mib", type=int, default=7, choices=range(1, 16), help="Maximum size of an individual image archive in MiB")
    options = parser.parse_args()
    options.output.mkdir(parents=True, exist_ok=True)
    seed = json.loads((HERE / "content-seed.json").read_text(encoding="utf-8"))
    manifest = asset_manifest(seed)
    plugin = write_plugin(options.output, manifest)
    archives = write_assets(options.output, manifest, options.max_mib * 1024 * 1024)
    print(plugin.resolve())
    print(f"{len(archives)} image archives, {len(manifest)} verified images, largest {max(path.stat().st_size for path in archives):,} bytes")


if __name__ == "__main__":
    main()
