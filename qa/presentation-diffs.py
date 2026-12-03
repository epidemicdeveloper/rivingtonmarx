"""Compare quality-matched JPEG captures and write a visible pixel difference overlay."""

import json
from pathlib import Path

from PIL import Image, ImageChops, ImageOps


ROOT = Path(__file__).resolve().parent
BASELINE = ROOT / "prototype"
IMPLEMENTATION = ROOT / "implementation"
OUTPUT = ROOT / "differences"
TOLERANCE = 20


def compare(name):
    with Image.open(BASELINE / f"{name}.jpg") as baseline, Image.open(IMPLEMENTATION / f"{name}.jpg") as implementation:
        overlap = (0, 0, min(baseline.width, implementation.width), min(baseline.height, implementation.height))
        difference = ImageChops.difference(baseline.crop(overlap), implementation.crop(overlap))
        red, green, blue = difference.split()
        strongest = ImageChops.lighter(red, ImageChops.lighter(green, blue))
        mask = strongest.point(lambda value: 255 if value > TOLERANCE else 0, mode="L")
        total = max(baseline.width * baseline.height, implementation.width * implementation.height)
        overlap_area = mask.width * mask.height
        count = mask.histogram()[255] + total - overlap_area
        diff_path = OUTPUT / f"{name}.png"
        if count:
            maximum = (max(baseline.width, implementation.width), max(baseline.height, implementation.height))
            backdrop = Image.new("RGB", maximum, (255, 50, 130))
            grayscale = ImageOps.grayscale(implementation.crop(overlap)).point(lambda value: value // 3)
            backdrop.paste(grayscale.convert("RGB"), (0, 0))
            backdrop.paste((255, 50, 130), (0, 0, mask.width, mask.height), mask)
            backdrop.thumbnail((1700, 3400), Image.Resampling.BOX)
            backdrop.save(diff_path, optimize=True)
        else:
            diff_path.unlink(missing_ok=True)
        return {
            "name": name,
            "baselineSize": baseline.size,
            "implementationSize": implementation.size,
            "comparedPixels": total,
            "changedPixels": count,
            "changedPercent": round(100 * count / total, 3),
        }


def main():
    OUTPUT.mkdir(exist_ok=True)
    measurements = json.loads((IMPLEMENTATION / "measurements.json").read_text(encoding="utf-8"))
    captures = measurements["captures"]
    results = [compare(name) for name in captures if (BASELINE / f"{name}.jpg").is_file()]
    data = {"perChannelTolerance": TOLERANCE, "comparisons": results}
    (OUTPUT / "report.json").write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    for result in results:
        print(f"{result['name']:42} {result['changedPercent']:7.3f}%")


if __name__ == "__main__":
    main()
