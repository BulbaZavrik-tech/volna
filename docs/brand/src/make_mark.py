#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generate the Volna wave-"v" mark (docs/brand/src/mark.json).

The mark is a single calligraphic ribbon: a centreline spline (Catmull-Rom) with a
smoothly varying half-width. The outline is sampled, simplified (RDP), smoothed
back into closed cubic Béziers and recentred in a 128×128 box.

This file is the design source of the mark; build_assets.py consumes mark.json.
Run:  python docs/brand/src/make_mark.py
"""
import json
import math
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent

# ---- design parameters -----------------------------------------------------
# Flowing "v": left wave crest → deep trough (the V) → right rising crest.
POINTS = [(20, 36), (31, 33), (42, 40), (49, 58), (56, 80), (64, 96),
          (73, 90), (81, 70), (88, 47), (99, 33), (110, 31)]
# half-width profile: (t, width), t in 0..1 — thinner tips, bold belly.
PROFILE = [(0, 8), (0.10, 12), (0.27, 18), (0.46, 22), (0.58, 20),
           (0.76, 15), (0.90, 10.5), (1, 8)]
RDP_EPS = 0.6
SAMPLES_PER_SEG = 40
BOX = 128.0


def catmull(points, samples_per_seg=24):
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for j in range(samples_per_seg):
            t = j / samples_per_seg
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append((x, y))
    out.append(points[-1])
    return out


def width_at(profile, t):
    for i in range(len(profile) - 1):
        (t0, w0), (t1, w1) = profile[i], profile[i + 1]
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0
            u = u * u * (3 - 2 * u)
            return w0 + (w1 - w0) * u
    return profile[-1][1]


def ribbon_outline(points, profile, samples_per_seg=40):
    """Closed outline polygon of the variable-width ribbon with round caps."""
    c = catmull(points, samples_per_seg)
    n = len(c)
    left, right, tang = [], [], []
    for i, (x, y) in enumerate(c):
        t = i / (n - 1)
        a, b = c[max(0, i - 1)], c[min(n - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy) or 1.0
        tx, ty = dx / ln, dy / ln
        nx, ny = -ty, tx
        hw = width_at(profile, t) / 2.0
        left.append((x + nx * hw, y + ny * hw, i, hw))
        right.append((x - nx * hw, y - ny * hw, i, hw))
        tang.append((tx, ty))

    def trim(side):
        # drop samples that fold backwards along the centreline (inner bend)
        out = [side[0]]
        for p in side[1:]:
            out.append(p)
        changed, guard = True, 0
        while changed and guard < 20:
            changed, guard = False, guard + 1
            new = [out[0]]
            for p in out[1:]:
                if p[2] < new[-1][2] - 0.5:
                    changed = True
                    continue
                new.append(p)
            out = new
        return out

    def cap(center, tangent, hw, sign, steps=14):
        ang0 = math.atan2(tangent[1], tangent[0])
        pts = []
        for k in range(1, steps):
            # end cap: +90° → -90°; start cap: -90° → -270° (clockwise on screen)
            a = ang0 + sign * math.pi / 2 - math.pi * k / steps
            pts.append((center[0] + math.cos(a) * hw, center[1] + math.sin(a) * hw))
        return pts

    L, R = trim(left), trim(right)
    hw0 = (L[0][3] + R[0][3]) / 2
    hw1 = (L[-1][3] + R[-1][3]) / 2
    end_cap = cap(c[-1], tang[-1], hw1, +1)
    start_cap = cap(c[0], tang[0], hw0, -1)
    poly = ([(p[0], p[1]) for p in L] + end_cap +
            [(p[0], p[1]) for p in R[::-1]] + start_cap)
    return poly


def rdp(points, eps):
    if len(points) < 3:
        return points
    a, b = points[0], points[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    den = math.hypot(dx, dy) or 1e-9
    dmax, idx = 0, 0
    for i in range(1, len(points) - 1):
        p = points[i]
        d = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / den
        if d > dmax:
            dmax, idx = d, i
    if dmax > eps:
        return rdp(points[:idx + 1], eps)[:-1] + rdp(points[idx:], eps)
    return [a, b]


def simplify_closed(poly, eps):
    p0 = poly[0]
    idx = max(range(len(poly)), key=lambda i: (poly[i][0] - p0[0]) ** 2 + (poly[i][1] - p0[1]) ** 2)
    a = rdp(poly[:idx + 1], eps)
    b = rdp(poly[idx:] + [p0], eps)
    return a[:-1] + b[:-1]


def smooth_path(points):
    """Closed Catmull-Rom → cubic Bézier path string."""
    n = len(points)
    d = f"M {points[0][0]:.2f} {points[0][1]:.2f}"
    for i in range(n):
        p0, p1 = points[(i - 1) % n], points[i]
        p2, p3 = points[(i + 1) % n], points[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C {c1[0]:.2f} {c1[1]:.2f} {c2[0]:.2f} {c2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}"
    return d + " Z"


def shift_path_d(d, dx, dy):
    toks = re.findall(r"[A-Za-z]|-?\d+(?:\.\d+)?", d)
    out, idx = [], 0
    for t in toks:
        if t.isalpha():
            out.append(t)
            idx = 0
        else:
            v = float(t) + (dx if idx % 2 == 0 else dy)
            out.append(f"{v:.2f}")
            idx += 1
    return " ".join(out)


def main():
    poly = ribbon_outline(POINTS, PROFILE, SAMPLES_PER_SEG)
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    dx, dy = BOX / 2 - (x0 + x1) / 2, BOX / 2 - (y0 + y1) / 2
    simp = simplify_closed(poly, RDP_EPS)
    d = shift_path_d(smooth_path(simp), dx, dy)
    data = {
        "name": "Volna wave-v",
        "note": "Calligraphic wave forming a lowercase v; generated by make_mark.py.",
        "viewBox": [0, 0, 128, 128],
        "bbox": {"x": round(x0 + dx, 2), "y": round(y0 + dy, 2),
                 "w": round(x1 - x0, 2), "h": round(y1 - y0, 2)},
        "path": d,
    }
    out = HERE / "mark.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {out} — bbox {data['bbox']}, path {len(d)} chars, {d.count('C')} curves")


if __name__ == "__main__":
    main()
