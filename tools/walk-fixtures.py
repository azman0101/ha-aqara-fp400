"""Reproduce the public Walk & Map fixtures from geometry alone (no file inputs)."""

import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "docs" / "walk-map"


def write_fixture(name, laps):
    samples = []
    for lap, vertices in enumerate(laps, 1):
        for start, end in zip(vertices, vertices[1:]):
            # 12 equal steps per edge, including both endpoints (pause at corners).
            for j in range(13):
                col, row = [a + (b - a) * j / 12 for a, b in zip(start, end)]
                samples.append(dict(
                    x=round((8 - col) * 50), y=round(row * 50),
                    ms=len(samples) * 500, lap=lap, segment=lap, target=1,
                    row=int(row), col=8 - round(8.5 - col),
                ))
    if name == "synthetic-gap.json":
        for i in range(22, 30):
            samples[i] = dict(ms=i*500, lap=1, segment=1, reason="missing")
        samples[30].update(target=2, reason="changed")
        for i in (31, 32):
            samples[i].update(target=2, reason="waiting")
        for sample in samples[33:]:
            sample.update(target=2, segment=2)
    data = dict(schema_version=1, rows=20, cols=16, cell_cm=50, mount="left_corner", samples=samples)
    (OUT / name).write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    outline = [(3, 2), (13, 2), (13, 8), (8, 8), (8, 15), (3, 15), (3, 2)]
    small = [(2, 2), (6, 2), (6, 6), (2, 6), (2, 2)]
    large = [(2, 2), (8, 2), (8, 8), (2, 8), (2, 2)]
    write_fixture("synthetic-l.json", [outline])
    write_fixture("synthetic-tie.json", [large, small])
    write_fixture("synthetic-open.json", [outline[:-1]])
    write_fixture("synthetic-gap.json", [outline])
