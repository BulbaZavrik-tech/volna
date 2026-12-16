#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Volna brand asset builder.

Generates every SVG / PNG / ICO brand asset from a single vector source:
  * the wave "v" ribbon (docs/brand/src/mark.json, produced from the parametric
    brush ribbon in lab2.py);
  * Onest outlines converted to SVG paths by svgtext.mjs (via fontkit).

Run:  python docs/brand/src/build_assets.py
Deps: Pillow, numpy, tools/resvg/resvg.exe, Node + local fontkit, Onest woff2 files.
All outputs stay inside public/, resources/, assets/, src/assets/brand/, docs/brand/.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
BRAND_DIR = HERE.parent                       # volna/docs/brand
VOLNA = BRAND_DIR.parent.parent               # volna
TMP = HERE / "tmp"
BUILD = HERE / "build"
TMP.mkdir(parents=True, exist_ok=True)
BUILD.mkdir(parents=True, exist_ok=True)

RESVG = Path(os.environ.get(
    "VOLNA_RESVG",
    r"C:\Users\User\Documents\deepseek-harness\default-workspace\tools\resvg\resvg.exe"))
NODE = Path(os.environ.get(
    "VOLNA_NODE",
    r"C:\Users\User\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"))
SVGTEXT = HERE / "svgtext.mjs"
MARK = json.loads((HERE / "mark.json").read_text(encoding="utf-8"))
MARK_D = MARK["path"]
MARK_W, MARK_H = MARK["bbox"]["w"], MARK["bbox"]["h"]

# ----------------------------------------------------------------------------
# Palette
# ----------------------------------------------------------------------------
INK = "#0B0B0E"
INK_DEEP = "#08080A"
WARM = "#F5F3EE"
CORAL = "#FF6B57"
PINK = "#FF3D81"
VIOLET = "#8B5CF6"
MUTED = "#AAA59B"

GRAD_STOPS = [(0.0, CORAL), (0.5, PINK), (1.0, VIOLET)]

# ----------------------------------------------------------------------------
# Text (Onest 400 outlines + same-colour stroke for weight; see svgtext.mjs)
# ----------------------------------------------------------------------------
_TEXT_CACHE = {}


def typeset(text, size, *, color=WARM, bold=0.055, tracking=0.0, baseline=0.0):
    """Return {"svg","width"} for one line, pen at x=0, given baseline."""
    key = (text, size, color, bold, tracking, baseline)
    if key in _TEXT_CACHE:
        return _TEXT_CACHE[key]
    req = TMP / "_text_req.json"
    req.write_text(json.dumps([{
        "text": text,
        "opts": {"size": size, "color": color, "bold": bold,
                 "tracking": tracking, "x": 0, "y": baseline},
    }], ensure_ascii=False), encoding="utf-8")
    out = subprocess.run([str(NODE), str(SVGTEXT), str(req)], capture_output=True, text=True,
                         encoding="utf-8", check=True)
    res = json.loads(out.stdout)[0]
    _TEXT_CACHE[key] = res
    return res


def text_el(text, x, baseline, size, *, color=WARM, bold=0.055, tracking=0.0):
    """Placed text group (wrap the baseline-0 snippet in translate(x, 0))."""
    res = typeset(text, size, color=color, bold=bold, tracking=tracking, baseline=baseline)
    svg = f'<g transform="translate({x:.2f} 0)">{res["svg"]}</g>'
    return svg, res["width"]


def gradient_text(text, x, baseline, size, *, mask_id, grad_id, grad_x1, grad_x2,
                  bold=0.055, tracking=0.0, pad_top=1.15, pad_bottom=0.3):
    """White text used as a luminance mask, painted with a horizontal gradient."""
    res = typeset(text, size, color="#FFFFFF", bold=bold, tracking=tracking, baseline=baseline)
    w = res["width"]
    top = baseline - size * pad_top
    h = size * (pad_top + pad_bottom)
    left = min(x, grad_x1) - 12
    right = max(x + w, grad_x2) + 12
    svg = (
        f'<defs>'
        f'<linearGradient id="{grad_id}" gradientUnits="userSpaceOnUse" x1="{grad_x1:.2f}" y1="0" x2="{grad_x2:.2f}" y2="0">'
        f'<stop offset="0" stop-color="{CORAL}"/><stop offset="0.52" stop-color="{PINK}"/><stop offset="1" stop-color="{VIOLET}"/>'
        f'</linearGradient>'
        f'<mask id="{mask_id}" maskUnits="userSpaceOnUse" x="{left:.2f}" y="{top:.2f}" width="{right - left:.2f}" height="{h:.2f}">'
        f'<g transform="translate({x:.2f} 0)">{res["svg"]}</g>'
        f'</mask>'
        f'</defs>'
        f'<rect x="{left:.2f}" y="{top:.2f}" width="{right - left:.2f}" height="{h:.2f}" fill="url(#{grad_id})" mask="url(#{mask_id})"/>'
    )
    return svg, w


# ----------------------------------------------------------------------------
# Core vector pieces
# ----------------------------------------------------------------------------
def mark_gradient_def(gid="markGrad", x1=15, y1=104, x2=113, y2=24):
    stops = "".join(f'<stop offset="{o:g}" stop-color="{c}"/>' for o, c in GRAD_STOPS)
    return (f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" '
            f'x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{stops}</linearGradient>')


def mark_group(cx, cy, height, gid="markGrad"):
    """Gradient mark centred at (cx,cy), ink height = height px."""
    s = height / MARK_H
    tx, ty = cx - 64 * s, cy - 64 * s
    return (f'<g transform="translate({tx:.3f} {ty:.3f}) scale({s:.5f})">'
            f'<path fill="url(#{gid})" d="{MARK_D}"/></g>')


def lockup(x0, cy, S, color=WARM, *, gid="markGrad", gap_em=0.25, hm=1.12,
           bold=0.06, tracking=-0.025):
    """Horizontal mark + 'volna' lockup. Returns (svg, width)."""
    Hm = hm * 0.707 * S
    s = Hm / MARK_H
    mw = MARK_W * s
    gap = gap_em * S
    text_x = x0 + mw + gap
    baseline = cy + 0.3505 * S
    msvg = mark_group(x0 + mw / 2, cy, Hm, gid=gid)
    tsvg, tw = text_el("volna", text_x, baseline, S, color=color, bold=bold, tracking=tracking)
    return msvg + tsvg, mw + gap + tw


# ---- icon tile (128-unit design space) ------------------------------------
def tile_defs(gid="markGrad"):
    return (
        '<linearGradient id="tileBg" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0" stop-color="#15151A"/><stop offset="0.52" stop-color="#0D0D11"/><stop offset="1" stop-color="#08080A"/>'
        '</linearGradient>'
        '<radialGradient id="tileCoral" cx="0.06" cy="1.0" r="0.84">'
        f'<stop offset="0" stop-color="{CORAL}" stop-opacity="0.25"/>'
        '<stop offset="0.42" stop-color="#FF5A63" stop-opacity="0.085"/>'
        '<stop offset="1" stop-color="#FF3D81" stop-opacity="0"/>'
        '</radialGradient>'
        '<radialGradient id="tileViolet" cx="0.96" cy="0.0" r="0.80">'
        f'<stop offset="0" stop-color="{VIOLET}" stop-opacity="0.28"/>'
        f'<stop offset="0.5" stop-color="{VIOLET}" stop-opacity="0.07"/>'
        f'<stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/>'
        '</radialGradient>'
        '<radialGradient id="tileSheen" cx="0.5" cy="0.0" r="0.72">'
        '<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.055"/>'
        '<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>'
        '</radialGradient>'
        '<linearGradient id="tileRim" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.18"/>'
        '<stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.035"/>'
        '<stop offset="1" stop-color="#FFFFFF" stop-opacity="0.09"/>'
        '</linearGradient>'
        + mark_gradient_def(gid)
    )


def tile_inner(*, margin=0.0, rounded=0.235, mark_scale=0.9, rim=True,
               mark=True, glow=True, gid="markGrad"):
    """Rounded / full-bleed tile in the 128-unit design space (no <svg> tag)."""
    m = margin * 128
    side = 128 - 2 * m
    r = rounded * side
    clip = (f'<clipPath id="tileClip"><rect x="{m:.2f}" y="{m:.2f}" width="{side:.2f}" height="{side:.2f}" rx="{r:.2f}"/></clipPath>')
    glows = ""
    if glow:
        glows = (f'<rect x="{m:.2f}" y="{m:.2f}" width="{side:.2f}" height="{side:.2f}" fill="url(#tileCoral)"/>'
                 f'<rect x="{m:.2f}" y="{m:.2f}" width="{side:.2f}" height="{side:.2f}" fill="url(#tileViolet)"/>'
                 f'<rect x="{m:.2f}" y="{m:.2f}" width="{side:.2f}" height="{side:.2f}" fill="url(#tileSheen)"/>')
    mg = ""
    if mark:
        mg = f'<g transform="translate(64 64) scale({mark_scale}) translate(-64 -64)"><path fill="url(#{gid})" d="{MARK_D}"/></g>'
    rim_svg = ""
    if rim and r > 0:
        rim_svg = (f'<rect x="{m + 0.75:.2f}" y="{m + 0.75:.2f}" width="{side - 1.5:.2f}" height="{side - 1.5:.2f}" '
                   f'rx="{max(r - 0.75, 0):.2f}" fill="none" stroke="url(#tileRim)" stroke-width="1.5"/>')
    return (f'<defs>{tile_defs(gid)}{clip}</defs>'
            f'<g clip-path="url(#tileClip)">'
            f'<rect x="{m:.2f}" y="{m:.2f}" width="{side:.2f}" height="{side:.2f}" fill="url(#tileBg)"/>'
            f'{glows}{mg}</g>{rim_svg}')


def svg_doc(w, h, body, extra=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}"{extra}>{body}</svg>')


def icon_svg(size, *, margin=0.06, rounded=0.235, mark_scale=0.9, rim=True, title=True):
    t = f'<title>Volna</title>' if title else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
            f'viewBox="0 0 128 128">{t}'
            + tile_inner(margin=margin, rounded=rounded, mark_scale=mark_scale, rim=rim) + '</svg>')


# ---- rendering -------------------------------------------------------------
_rendered = []


def render(svg, out_path, *, width=None, height=None, png=True):
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    src = BUILD / (out_path.stem + ".svg")
    if svg is not None:
        src.write_text(svg, encoding="utf-8")
    if png:
        cmd = [str(RESVG)]
        if width:
            cmd += ["-w", str(width)]
        if height:
            cmd += ["-h", str(height)]
        cmd += [str(src), str(out_path)]
        subprocess.run(cmd, check=True, capture_output=True)
    _rendered.append(out_path)
    return out_path


def render_src(src, out_path, *, width=None):
    """Render an already-written SVG file to PNG at an explicit width."""
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [str(RESVG)]
    if width:
        cmd += ["-w", str(width)]
    cmd += [str(src), str(out_path)]
    subprocess.run(cmd, check=True, capture_output=True)
    _rendered.append(out_path)
    return out_path


# ----------------------------------------------------------------------------
# 1. Brand SVGs (src/assets/brand)
# ----------------------------------------------------------------------------
def build_brand_svgs():
    brand = VOLNA / "src" / "assets" / "brand"
    brand.mkdir(parents=True, exist_ok=True)

    # mark only — gradient, transparent
    mark_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Volna">'
        '<title>Volna</title>'
        f'<defs>{mark_gradient_def("volna-mark")}</defs>'
        f'<path fill="url(#volna-mark)" d="{MARK_D}"/>'
        '</svg>\n'
    )
    (brand / "logo-mark.svg").write_text(mark_svg, encoding="utf-8")

    # monochrome currentColor mark
    mono_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Volna">'
        f'<path fill="currentColor" d="{MARK_D}"/>'
        '</svg>\n'
    )
    (brand / "logo-mark-mono.svg").write_text(mono_svg, encoding="utf-8")

    # horizontal lockups (dark text for light backgrounds; light text for dark)
    W, H = 484, 152
    for fname, color in (("logo-wordmark.svg", INK), ("logo-wordmark-light.svg", WARM)):
        lsvg, lw = lockup(24.8, 76, 120, color=color, gid="volna-mark")
        body = (f'<defs>{mark_gradient_def("volna-mark")}</defs>'
                f'<title>volna</title>{lsvg}')
        doc = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
               f'role="img" aria-label="volna">{body}</svg>\n')
        (brand / fname).write_text(doc, encoding="utf-8")
        print(f"lockup {fname}: width {lw:.1f} / {W}")

    # a compact, mark-as-V lockup is handy for README / docs headers
    S = 120
    Hm = 1.12 * 0.707 * S
    s = Hm / MARK_H
    mw = MARK_W * s
    gap = 0.015 * S
    base = 76 + 0.3505 * S
    x0 = 24.8
    msvg = mark_group(x0 + mw / 2, 76, Hm, gid="volna-mark")
    tsvg, tw = text_el("olna", x0 + mw + gap, base, S, color=WARM, bold=0.06, tracking=-0.025)
    total = mw + gap + tw
    Wc = round(total + 2 * x0)
    compact = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{Wc}" height="{H}" viewBox="0 0 {Wc} {H}" '
               f'role="img" aria-label="volna"><title>volna</title>'
               f'<defs>{mark_gradient_def("volna-mark")}</defs>{msvg}{tsvg}</svg>\n')
    (brand / "logo-wordmark-compact.svg").write_text(compact, encoding="utf-8")
    print(f"compact lockup: width {total:.1f} / {Wc}")


# ----------------------------------------------------------------------------
# 2. Favicon
# ----------------------------------------------------------------------------
def build_favicon():
    public = VOLNA / "public"
    public.mkdir(parents=True, exist_ok=True)
    inner = tile_inner(margin=0.0, rounded=30 / 128, mark_scale=0.90, rim=True)
    doc = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Volna">'
        '<title>Volna</title>'
        + inner +
        '</svg>\n'
    )
    (public / "favicon.svg").write_text(doc, encoding="utf-8")
    print(f"favicon.svg: {len(doc)} bytes")
    return doc


# ----------------------------------------------------------------------------
# 3. Windows icon set (resources/)
# ----------------------------------------------------------------------------
ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]


def build_windows_icons():
    res = VOLNA / "resources"
    res.mkdir(parents=True, exist_ok=True)

    base_svg = icon_svg(1024, margin=0.06, rounded=0.235, mark_scale=0.90, rim=True)
    src = BUILD / "icon-windows.svg"
    src.write_text(base_svg, encoding="utf-8")
    render_src(src, res / "icon.png", width=1024)
    render_src(src, res / "icon-256.png", width=256)

    frames = [Image.open(render_src(src, TMP / f"ico_{s}.png", width=s)).convert("RGBA") for s in ICO_SIZES]
    master = frames[-1]
    master.save(res / "icon.ico", format="ICO", sizes=[(s, s) for s in ICO_SIZES],
                append_images=frames[:-1])
    print("icon.ico written")


# ----------------------------------------------------------------------------
# 4. Capacitor sources (assets/)
# ----------------------------------------------------------------------------
def build_capacitor_assets():
    assets = VOLNA / "assets"
    assets.mkdir(parents=True, exist_ok=True)

    # icon-only: full-bleed ink square (Capacitor masks it), mark at ~66%
    only = ('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 128 128">'
            '<title>Volna</title>' +
            tile_inner(margin=0.0, rounded=0.0, mark_scale=0.88, rim=False) + '</svg>')
    render(only, assets / "icon-only.png", width=1024)

    # icon-background: full-bleed ink with subtle gradient and glows
    bg = ('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 128 128">' +
          tile_inner(margin=0.0, rounded=0.0, mark=False, rim=False) + '</svg>')
    render(bg, assets / "icon-background.png", width=1024)

    # icon-foreground: transparent, gradient mark inside the adaptive safe zone.
    # max radial extent of the mark is 61.4 units -> scale 0.646 puts it inside
    # a 0.316 * size radius (62% diameter) circle, comfortably inside 66%.
    fg_scale = 0.646
    fg_body = ('<defs>' + mark_gradient_def("fgGrad") + '</defs>'
               f'<g transform="translate(512 512) scale({fg_scale * 8}) translate(-64 -64)">'
               f'<path fill="url(#fgGrad)" d="{MARK_D}"/></g>')
    fg = svg_doc(1024, 1024, fg_body)
    render(fg, assets / "icon-foreground.png", width=1024)

    # splash: 2732x2732, centred lockup, safe for centre crops
    splash = build_splash_svg()
    render(splash, assets / "splash.png", width=2732)
    shutil.copyfile(assets / "splash.png", assets / "splash-dark.png")
    print("capacitor assets written")


# ---- shared glow background helper ----------------------------------------
def radial(gid, cx, cy, r, stops, units="userSpaceOnUse"):
    s = "".join(
        f'<stop offset="{o:g}" stop-color="{c}"' + (f' stop-opacity="{a:g}"' if a is not None else '') + '/>'
        for o, c, a in stops
    )
    return f'<radialGradient id="{gid}" gradientUnits="{units}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'


def build_splash_svg():
    W = H = 2732
    C = 1366
    defs = [
        mark_gradient_def("markGrad"),
        radial("spViolet", 2150, 160, 1650, [(0, VIOLET, 0.30), (0.45, VIOLET, 0.10), (1, VIOLET, 0)]),
        radial("spCoral", 400, 2550, 1550, [(0, CORAL, 0.30), (0.42, "#FF5A63", 0.11), (1, PINK, 0)]),
        radial("spPink", C, 1320, 1050, [(0, PINK, 0.08), (0.55, PINK, 0.025), (1, PINK, 0)]),
        ('<linearGradient id="spRing" gradientUnits="userSpaceOnUse" x1="700" y1="2100" x2="2100" y2="650">'
         f'<stop offset="0" stop-color="{CORAL}" stop-opacity="0.55"/>'
         f'<stop offset="0.5" stop-color="{PINK}" stop-opacity="0.5"/>'
         f'<stop offset="1" stop-color="{VIOLET}" stop-opacity="0.55"/></linearGradient>'),
        ('<linearGradient id="spWave" gradientUnits="userSpaceOnUse" x1="500" y1="0" x2="2232" y2="0">'
         f'<stop offset="0" stop-color="{CORAL}" stop-opacity="0"/>'
         f'<stop offset="0.22" stop-color="{CORAL}"/><stop offset="0.52" stop-color="{PINK}"/>'
         f'<stop offset="0.8" stop-color="{VIOLET}"/><stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/></linearGradient>'),
    ]
    body = [f'<rect width="{W}" height="{H}" fill="{INK}"/>',
            f'<rect width="{W}" height="{H}" fill="url(#spViolet)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#spCoral)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#spPink)"/>']
    # soft ripples around the lockup
    cy_r = 1300
    for r, op, sw in ((590, 0.22, 3.2), (760, 0.14, 2.6), (940, 0.08, 2.2)):
        body.append(f'<circle cx="{C}" cy="{cy_r}" r="{r}" fill="none" stroke="url(#spRing)" stroke-opacity="{op}" stroke-width="{sw}"/>')

    S = 250
    # measure lockup width first
    _, lw = lockup(0, 0, S)
    x0 = C - lw / 2
    cy = 1242
    lsvg, _ = lockup(x0, cy, S, color=WARM)
    body.append(lsvg)

    # tagline: "Музыка " (warm white) + "без лишнего" (gradient)
    tag_size = 70
    tag_bold = 0.045
    w1 = typeset("Музыка ", tag_size, bold=tag_bold, tracking=-0.015, baseline=0)["width"]
    w2 = typeset("без лишнего", tag_size, bold=tag_bold, tracking=-0.015, baseline=0)["width"]
    tx = C - (w1 + w2) / 2
    tag_y = 1566
    tsvg1, _ = text_el("Музыка ", tx, tag_y, tag_size, color=WARM, bold=tag_bold, tracking=-0.015)
    gt, _ = gradient_text("без лишнего", tx + w1, tag_y, tag_size,
                          mask_id="spTagMask", grad_id="spTagGrad",
                          grad_x1=tx + w1, grad_x2=tx + w1 + w2,
                          bold=tag_bold, tracking=-0.015)
    body += [tsvg1, gt]

    # a thin wave line below the tagline (inside the safe centre square)
    wave_y = 1746
    for k, (amp, op, sw) in enumerate(((26, 0.42, 3.4), (18, 0.24, 2.8), (11, 0.14, 2.4))):
        yy = wave_y + k * 34
        d = (f'M {530} {yy + amp} C {760} {yy - amp * 1.3}, {970} {yy - amp * 1.3}, {C} {yy + amp * 0.2} '
             f'S {1960} {yy + amp * 1.4}, {2202} {yy - amp * 0.6}')
        body.append(f'<path d="{d}" fill="none" stroke="url(#spWave)" stroke-opacity="{op}" stroke-width="{sw}" stroke-linecap="round"/>')

    return svg_doc(W, H, '<defs>' + "".join(defs) + '</defs>' + "".join(body))


# ----------------------------------------------------------------------------
# 5. Banner + social preview (docs/brand)
# ----------------------------------------------------------------------------
def build_banner_svg():
    W, H = 1280, 640
    defs = [
        mark_gradient_def("markGrad"),
        radial("bnViolet", 1080, 0, 640, [(0, VIOLET, 0.34), (0.45, VIOLET, 0.11), (1, VIOLET, 0)]),
        radial("bnCoral", 40, 665, 590, [(0, CORAL, 0.28), (0.45, "#FF5A63", 0.09), (1, PINK, 0)]),
        radial("bnPink", 1040, 312, 390, [(0, PINK, 0.20), (0.55, PINK, 0.06), (1, PINK, 0)]),
        ('<linearGradient id="bnRing" gradientUnits="userSpaceOnUse" x1="700" y1="600" x2="1300" y2="80">'
         f'<stop offset="0" stop-color="{CORAL}"/><stop offset="0.5" stop-color="{PINK}"/><stop offset="1" stop-color="{VIOLET}"/></linearGradient>'),
        ('<linearGradient id="bnWave" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1280" y2="0">'
         f'<stop offset="0" stop-color="{CORAL}" stop-opacity="0"/>'
         f'<stop offset="0.12" stop-color="{CORAL}"/><stop offset="0.5" stop-color="{PINK}"/>'
         f'<stop offset="0.86" stop-color="{VIOLET}"/><stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/></linearGradient>'),
        ('<linearGradient id="bnBase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1280" y2="640">'
         '<stop offset="0" stop-color="#101014"/><stop offset="0.55" stop-color="#0C0C10"/><stop offset="1" stop-color="#08080A"/></linearGradient>'),
    ]
    body = [f'<rect width="{W}" height="{H}" fill="{INK}"/>',
            f'<rect width="{W}" height="{H}" fill="url(#bnBase)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#bnViolet)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#bnCoral)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#bnPink)"/>']

    # ripples behind the icon
    icx, icy, isz = 1040, 312, 318
    for r, op, sw in ((205, 0.30, 1.6), (262, 0.19, 1.4), (324, 0.10, 1.2)):
        body.append(f'<circle cx="{icx}" cy="{icy}" r="{r}" fill="none" stroke="url(#bnRing)" stroke-opacity="{op}" stroke-width="{sw}"/>')

    # icon tile
    tile = tile_inner(margin=0.0, rounded=0.235, mark_scale=0.90, rim=True, gid="tileMarkGrad")
    # nested svg gives its own 128-unit coordinate system and defs
    body.append(f'<svg x="{icx - isz / 2}" y="{icy - isz / 2}" width="{isz}" height="{isz}" viewBox="0 0 128 128">{tile}</svg>')

    # waves along the bottom edge
    for k, (y0, op, sw) in enumerate(((592, 0.55, 1.6), (615, 0.30, 1.4), (638, 0.15, 1.2))):
        d = (f'M -20 {y0} C 120 {y0 - 46}, 250 {y0 + 38}, 390 {y0 + 6} '
             f'S 640 {y0 - 56}, 800 {y0 - 18} S 1120 {y0 + 46}, 1300 {y0 - 12}')
        body.append(f'<path d="{d}" fill="none" stroke="url(#bnWave)" stroke-opacity="{op}" stroke-width="{sw}" stroke-linecap="round"/>')

    # lockup
    lsvg, lw = lockup(88, 104, 60, color=WARM)
    body.append(lsvg)

    # accent rule between lockup and headline
    body.append(f'<rect x="88" y="206" width="54" height="4" rx="2" fill="url(#bnWave)"/>')

    # headline
    h_size, h_bold, h_tr = 102, 0.055, -0.03
    t1, w1 = text_el("Музыка", 84, 322, h_size, color=WARM, bold=h_bold, tracking=h_tr)
    w2 = typeset("без лишнего", h_size, bold=h_bold, tracking=h_tr, baseline=0)["width"]
    gt, _ = gradient_text("без лишнего", 84, 432, h_size, mask_id="bnTagMask", grad_id="bnTagGrad",
                          grad_x1=84, grad_x2=84 + w2, bold=h_bold, tracking=h_tr)
    body += [t1, gt]

    # supporting line
    sup = "Онлайн-каталог Audius · локальная библиотека · Windows и Android"
    ssvg, swid = text_el(sup, 86, 516, 26, color=MUTED, bold=0.022, tracking=0.0)
    body.append(ssvg)

    return svg_doc(W, H, '<defs>' + "".join(defs) + '</defs>' + "".join(body))


def build_social_svg():
    W, H = 1280, 640
    C = 640
    defs = [
        mark_gradient_def("markGrad"),
        radial("soViolet", 1100, 0, 700, [(0, VIOLET, 0.30), (0.48, VIOLET, 0.10), (1, VIOLET, 0)]),
        radial("soCoral", 120, 660, 640, [(0, CORAL, 0.26), (0.45, "#FF5A63", 0.09), (1, PINK, 0)]),
        radial("soPink", C, 340, 600, [(0, PINK, 0.14), (0.55, PINK, 0.04), (1, PINK, 0)]),
        ('<linearGradient id="soRing" gradientUnits="userSpaceOnUse" x1="240" y1="600" x2="1040" y2="80">'
         f'<stop offset="0" stop-color="{CORAL}"/><stop offset="0.5" stop-color="{PINK}"/><stop offset="1" stop-color="{VIOLET}"/></linearGradient>'),
        ('<linearGradient id="soWave" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1280" y2="0">'
         f'<stop offset="0" stop-color="{CORAL}" stop-opacity="0"/>'
         f'<stop offset="0.15" stop-color="{CORAL}"/><stop offset="0.52" stop-color="{PINK}"/>'
         f'<stop offset="0.85" stop-color="{VIOLET}"/><stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/></linearGradient>'),
        ('<linearGradient id="soBase" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="640">'
         '<stop offset="0" stop-color="#0F0F13"/><stop offset="0.55" stop-color="#0B0B0E"/><stop offset="1" stop-color="#08080A"/></linearGradient>'),
    ]
    body = [f'<rect width="{W}" height="{H}" fill="{INK}"/>',
            f'<rect width="{W}" height="{H}" fill="url(#soBase)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#soViolet)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#soCoral)"/>',
            f'<rect width="{W}" height="{H}" fill="url(#soPink)"/>']

    # faint ripples centred on the stack
    for r, op, sw in ((310, 0.13, 1.5), (410, 0.09, 1.3), (520, 0.055, 1.2)):
        body.append(f'<circle cx="{C}" cy="330" r="{r}" fill="none" stroke="url(#soRing)" stroke-opacity="{op}" stroke-width="{sw}"/>')

    # waves along the bottom edge
    for k, (y0, op, sw) in enumerate(((566, 0.42, 1.6), (588, 0.24, 1.4), (610, 0.12, 1.2))):
        d = (f'M -20 {y0} C 120 {y0 - 46}, 250 {y0 + 38}, 390 {y0 + 6} '
             f'S 640 {y0 - 56}, 800 {y0 - 18} S 1120 {y0 + 46}, 1300 {y0 - 12}')
        body.append(f'<path d="{d}" fill="none" stroke="url(#soWave)" stroke-opacity="{op}" stroke-width="{sw}" stroke-linecap="round"/>')

    # centred lockup
    S = 104
    _, lw = lockup(0, 0, S)
    lsvg, _ = lockup(C - lw / 2, 186, S, color=WARM)
    body.append(lsvg)

    # single-line tagline, "без лишнего" in gradient
    tg_size, tg_bold, tg_tr = 76, 0.055, -0.03
    w1 = typeset("Музыка ", tg_size, bold=tg_bold, tracking=tg_tr, baseline=0)["width"]
    w2 = typeset("без лишнего", tg_size, bold=tg_bold, tracking=tg_tr, baseline=0)["width"]
    tx = C - (w1 + w2) / 2
    ty = 372
    a, _ = text_el("Музыка ", tx, ty, tg_size, color=WARM, bold=tg_bold, tracking=tg_tr)
    b, _ = gradient_text("без лишнего", tx + w1, ty, tg_size, mask_id="soTagMask", grad_id="soTagGrad",
                         grad_x1=tx + w1, grad_x2=tx + w1 + w2, bold=tg_bold, tracking=tg_tr)
    body += [a, b]

    sup = "Онлайн-каталог Audius · локальная библиотека · Windows и Android"
    winfo = typeset(sup, 25, bold=0.022, tracking=0.0, baseline=0)["width"]
    ssvg, _ = text_el(sup, C - winfo / 2, 446, 25, color=MUTED, bold=0.022, tracking=0.0)
    body.append(ssvg)

    return svg_doc(W, H, '<defs>' + "".join(defs) + '</defs>' + "".join(body))


def build_docs_pngs():
    docs = VOLNA / "docs" / "brand"
    docs.mkdir(parents=True, exist_ok=True)
    render(build_banner_svg(), docs / "banner.png", width=1280)
    render(build_social_svg(), docs / "social-preview.png", width=1280)
    print("banner + social written")


# ----------------------------------------------------------------------------
def main():
    what = sys.argv[1:] or ["all"]
    if "all" in what or "brand" in what:
        build_brand_svgs()
    if "all" in what or "favicon" in what:
        build_favicon()
    if "all" in what or "windows" in what:
        build_windows_icons()
    if "all" in what or "capacitor" in what:
        build_capacitor_assets()
    if "all" in what or "docs" in what:
        build_docs_pngs()
    print("done")


if __name__ == "__main__":
    main()
