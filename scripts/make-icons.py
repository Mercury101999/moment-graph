#!/usr/bin/env python3
"""Draw the Moment Graph app icons with the stdlib only."""

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, size: int, pixel) -> None:
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            raw.extend(pixel(x, y))
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def star(cx, cy, outer, inner, points=5):
    coords = []
    for i in range(points * 2):
        radius = outer if i % 2 == 0 else inner
        angle = -math.pi / 2 + i * math.pi / points
        coords.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    return coords


def inside_polygon(x, y, poly) -> bool:
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y):
            xinter = (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi
            if x < xinter:
                inside = not inside
        j = i
    return inside


def rounded_mask(x, y, size, radius) -> bool:
    inset = radius
    if inset <= x < size - inset and inset <= y < size - inset:
        return True
    corners = (
        (inset, inset),
        (size - inset - 1, inset),
        (inset, size - inset - 1),
        (size - inset - 1, size - inset - 1),
    )
    for cx, cy in corners:
        if (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 and (
            (x < inset or x >= size - inset) and (y < inset or y >= size - inset)
        ):
            return True
    if inset <= x < size - inset and (y < inset or y >= size - inset):
        return True
    if inset <= y < size - inset and (x < inset or x >= size - inset):
        return True
    return False


def make(size: int) -> None:
    navy = (20, 24, 46, 255)
    gold = (240, 177, 74, 255)
    red = (157, 36, 56, 255)
    poly = star(size / 2, size / 2 + size * 0.02, size * 0.34, size * 0.14)
    radius = int(size * 0.18)

    def pixel(x, y):
        if not rounded_mask(x, y, size, radius):
            return (0, 0, 0, 0)
        if inside_polygon(x + 0.5, y + 0.5, poly):
            return gold
        # A small stocking-red spark, low and to the right, like a distant light.
        dx = x - size * 0.72
        dy = y - size * 0.78
        if dx * dx + dy * dy < (size * 0.035) ** 2:
            return red
        return navy

    write_png(ROOT / f"icon-{size}.png", size, pixel)


if __name__ == "__main__":
    make(192)
    make(512)
