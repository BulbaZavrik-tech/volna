#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate Volna brand deliverables: existence, dimensions, alpha, ICO frames, SVGs."""
import json
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
VOLNA = HERE.parents[2]
TMP = HERE / "tmp"
TMP.mkdir(parents=True, exist_ok=True)
RESVG = r"C:\Users\User\Documents\deepseek-harness\default-workspace\tools\resvg\resvg.exe"

failures = []
checks = []


def ok(msg):
    checks.append(("OK", msg))


def fail(msg):
    failures.append(msg)
    checks.append(("FAIL", msg))


def expect_png(rel, size, mode="RGBA", alpha=None):
    p = VOLNA / rel
    if not p.exists() or p.stat().st_size < 500:
        return fail(f"{rel}: missing or too small")
    im = Image.open(p)
    if im.size != size:
        fail(f"{rel}: size {im.size} != {size}")
    else:
        ok(f"{rel}: {im.size[0]}x{im.size[1]}, {im.mode}, {p.stat().st_size:,} B")
    if im.mode != mode:
        fail(f"{rel}: mode {im.mode} != {mode}")
    if alpha and mode == "RGBA":
        a = im.getchannel("A")
        lo, hi = a.getextrema()
        if alpha == "opaque" and lo != 255:
            fail(f"{rel}: expected opaque, alpha min {lo}")
        elif alpha == "transparent-corners":
            corners = [a.getpixel((0, 0)), a.getpixel((im.width - 1, 0)),
                       a.getpixel((0, im.height - 1)), a.getpixel((im.width - 1, im.height - 1))]
            if any(c != 0 for c in corners):
                fail(f"{rel}: corners not transparent {corners}")
            if hi < 200:
                fail(f"{rel}: content looks empty (alpha max {hi})")
            bbox = a.getbbox()
            ok(f"{rel}: alpha corners transparent, ink bbox {bbox}, alpha max {hi}")
        elif alpha == "transparent":
            if lo != 0:
                fail(f"{rel}: expected transparent background, alpha min {lo}")
            else:
                ok(f"{rel}: transparent, alpha bbox {a.getbbox()}")
    return im


def check_svg(rel, *, mono=False, require_128=True, max_bytes=9000):
    p = VOLNA / rel
    if not p.exists():
        return fail(f"{rel}: missing")
    raw = p.read_text(encoding="utf-8")
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as e:
        return fail(f"{rel}: XML error {e}")
    tag = root.tag.split("}")[-1]
    if tag != "svg":
        fail(f"{rel}: root is {tag}")
    vb = root.attrib.get("viewBox", "")
    if require_128 and vb != "0 0 128 128":
        fail(f"{rel}: unexpected viewBox {vb!r}")
    if len(raw.encode("utf-8")) > max_bytes:
        fail(f"{rel}: too large {len(raw)} B > {max_bytes}")
    ns = "{http://www.w3.org/2000/svg}"
    texts = list(root.iter(ns + "text"))
    if texts:
        fail(f"{rel}: contains <text> (font dependency)")
    for el in root.iter():
        for k, v in el.attrib.items():
            if k.endswith("href") and not v.startswith("#"):
                fail(f"{rel}: external href {v}")
    if mono:
        if "currentColor" not in raw:
            fail(f"{rel}: no currentColor")
        if "#fff" in raw.lower() or "#f5f3ee" in raw.lower() or 'fill="#' in raw:
            fail(f"{rel}: mono mark contains hardcoded fill")
        ok(f"{rel}: {len(raw.encode())} B, currentColor, viewBox {vb}")
    else:
        if "gradient" not in raw:
            fail(f"{rel}: no gradient definition")
        ok(f"{rel}: {len(raw.encode())} B, XML valid, viewBox {vb}")
    return raw


def check_ico():
    p = VOLNA / "resources/icon.ico"
    data = p.read_bytes()
    if data[:4] != b"\x00\x00\x01\x00":
        return fail("icon.ico: bad ICONDIR header")
    count = struct.unpack_from("<H", data, 4)[0]
    entries = []
    for i in range(count):
        w, h, colors, res, planes, bpp, size, off = struct.unpack_from("<BBBBHHII", data, 6 + 16 * i)
        entries.append({"w": w or 256, "h": h or 256, "colors": colors, "bpp": bpp, "bytes": size, "off": off})
    got = sorted({(e["w"], e["h"]) for e in entries})
    want = [(s, s) for s in (16, 24, 32, 48, 64, 128, 256)]
    if got != want:
        fail(f"icon.ico: sizes {got} != {want}")
    else:
        ok(f"icon.ico: header count={count}, sizes={[g[0] for g in got]}, {len(data):,} B")
    # each frame should start with PNG magic or BMP header, be non-empty and decodable
    for e in entries:
        blob = data[e["off"]:e["off"] + e["bytes"]]
        if e["off"] + e["bytes"] > len(data):
            fail(f"icon.ico: entry {e['w']} out of bounds")
        if e["bytes"] < 100:
            fail(f"icon.ico: entry {e['w']} suspiciously small ({e['bytes']} B)")
    # decodable frames via Pillow
    ico = Image.open(p)
    sizes = sorted(ico.ico.sizes())
    if sizes != want:
        fail(f"icon.ico: Pillow sizes {sizes} != {want}")
    for s in (16, 24, 32, 48, 64, 128, 256):
        try:
            ico.size = (s, s)
            ico.load()
            im = ico.copy().convert("RGBA")
            if im.size != (s, s):
                fail(f"icon.ico frame {s}: decoded size {im.size}")
            ext = im.getchannel("A").getextrema()
            if ext[1] < 200:
                fail(f"icon.ico frame {s}: empty alpha {ext}")
            else:
                ok(f"icon.ico frame {s}: decoded, alpha {ext}, content bbox {im.getchannel('A').getbbox()}")
        except Exception as ex:  # noqa
            fail(f"icon.ico frame {s}: decode error {ex}")


def check_render(rel, out_name, width, *, expect_alpha=True):
    """Render an SVG deliverable with resvg to prove it rasterizes standalone."""
    p = VOLNA / rel
    out = TMP / out_name
    try:
        subprocess.run([RESVG, "-w", str(width), str(p), str(out)], check=True, capture_output=True)
        im = Image.open(out).convert("RGBA")
        a = im.getchannel("A")
        if a.getbbox() is None:
            fail(f"{rel}: renders empty at {width}px")
        else:
            ok(f"{rel}: renders at {width}px, alpha bbox {a.getbbox()}")
    except Exception as ex:  # noqa
        fail(f"{rel}: resvg failed: {ex}")


def main():
    # PNG deliverables + exact dimensions
    expect_png("resources/icon.png", (1024, 1024), alpha="transparent-corners")
    expect_png("resources/icon-256.png", (256, 256), alpha="transparent-corners")
    expect_png("assets/icon-only.png", (1024, 1024), alpha="opaque")
    expect_png("assets/icon-foreground.png", (1024, 1024), alpha="transparent")
    expect_png("assets/icon-background.png", (1024, 1024), alpha="opaque")
    expect_png("assets/splash.png", (2732, 2732), alpha="opaque")
    expect_png("assets/splash-dark.png", (2732, 2732), alpha="opaque")
    expect_png("docs/brand/banner.png", (1280, 640), alpha="opaque")
    expect_png("docs/brand/social-preview.png", (1280, 640), alpha="opaque")

    # splash dark identical to splash
    if (VOLNA / "assets/splash.png").read_bytes() != (VOLNA / "assets/splash-dark.png").read_bytes():
        fail("splash-dark.png differs from splash.png")
    else:
        ok("splash-dark.png identical to splash.png")

    # foreground: check safe-zone radius of visible content
    im = Image.open(VOLNA / "assets/icon-foreground.png").convert("RGBA")
    a = im.getchannel("A")
    pix = a.load()
    rmax = 0.0
    for y in range(0, 1024, 4):
        for x in range(0, 1024, 4):
            if pix[x, y] > 24:
                r = ((x + 0.5 - 512) ** 2 + (y + 0.5 - 512) ** 2) ** 0.5
                rmax = max(rmax, r)
    if rmax > 0.33 * 1024:
        fail(f"icon-foreground: content radius {rmax:.0f}px exceeds 33% of 1024 (safe zone)")
    else:
        ok(f"icon-foreground: content radius {rmax:.0f}px = {rmax / 1024 * 100:.1f}% of width (<= 66% diameter safe zone)")

    # SVGs
    check_svg("src/assets/brand/logo-mark.svg")
    check_svg("src/assets/brand/logo-mark-mono.svg", mono=True)
    check_svg("src/assets/brand/logo-wordmark.svg", require_128=False)
    check_svg("src/assets/brand/logo-wordmark-light.svg", require_128=False)
    check_svg("src/assets/brand/logo-wordmark-compact.svg", require_128=False)
    check_svg("public/favicon.svg")
    check_svg("src/assets/brand/BRAND.md", require_128=False) if False else None

    check_render("src/assets/brand/logo-mark.svg", "val_mark.png", 128)
    check_render("src/assets/brand/logo-mark-mono.svg", "val_mono.png", 128)
    check_render("src/assets/brand/logo-wordmark.svg", "val_wm_dark.png", 484)
    check_render("src/assets/brand/logo-wordmark-light.svg", "val_wm_light.png", 484)
    check_render("public/favicon.svg", "val_fav16.png", 16)
    check_render("public/favicon.svg", "val_fav32.png", 32)
    check_render("public/favicon.svg", "val_fav128.png", 128)

    # 16px favicon has real, readable content (not a nearly-empty pixel soup)
    im16 = Image.open(TMP / "val_fav16.png").convert("RGBA")
    al = im16.getchannel("A")
    ext = al.getextrema()
    if ext[1] < 200:
        fail(f"favicon 16px alpha weak: {ext}")
    else:
        ok(f"favicon 16px: alpha {ext}, content bbox {al.getbbox()}")

    check_ico()

    # Required files exist & non-empty (broader list)
    required = [
        "src/assets/brand/logo-mark.svg", "src/assets/brand/logo-mark-mono.svg",
        "src/assets/brand/logo-wordmark.svg", "src/assets/brand/logo-wordmark-light.svg",
        "src/assets/brand/logo-wordmark-compact.svg", "src/assets/brand/BRAND.md",
        "public/favicon.svg", "resources/icon.png", "resources/icon.ico",
        "resources/icon-256.png", "assets/icon-only.png", "assets/icon-foreground.png",
        "assets/icon-background.png", "assets/splash.png", "assets/splash-dark.png",
        "assets/README.md", "docs/brand/banner.png", "docs/brand/social-preview.png",
    ]
    for rel in required:
        p = VOLNA / rel
        if not p.exists() or p.stat().st_size == 0:
            fail(f"required missing/empty: {rel}")
    ok(f"required deliverables present: {len(required)} files")

    print("\n".join(f"[{s}] {m}" for s, m in checks))
    print("\nRESULT:", "PASS" if not failures else f"FAIL ({len(failures)})")
    for f in failures:
        print("  -", f)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
