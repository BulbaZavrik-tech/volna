"""QA contact sheet: renders the deliverables in context for visual inspection."""
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
VOLNA = HERE.parents[2]
TMP = HERE / "tmp"
RESVG = r"C:\Users\User\Documents\deepseek-harness\default-workspace\tools\resvg\resvg.exe"
INK, WARM = "#0B0B0E", "#F5F3EE"


def rsvg(src, out, width=None):
    cmd = [RESVG] + (["-w", str(width)] if width else []) + [str(src), str(out)]
    subprocess.run(cmd, check=True, capture_output=True)
    return Image.open(out).convert("RGBA")


def main():
    sheet = Image.new("RGB", (1400, 1420), "#26262c")
    d = ImageDraw.Draw(sheet)

    # lockups on appropriate backgrounds
    dark_bg = Image.new("RGB", (660, 210), INK)
    lw = rsvg(VOLNA / "src/assets/brand/logo-wordmark-light.svg", TMP / "qa_lw_light.png", 560)
    dark_bg.paste(lw, (40, (210 - lw.height) // 2), lw)
    sheet.paste(dark_bg, (20, 20))
    light_bg = Image.new("RGB", (660, 210), WARM)
    lw2 = rsvg(VOLNA / "src/assets/brand/logo-wordmark.svg", TMP / "qa_lw_dark.png", 560)
    light_bg.paste(lw2, (40, (210 - lw2.height) // 2), lw2)
    sheet.paste(light_bg, (710, 20))
    d.text((28, 234), "logo-wordmark-light.svg on ink", fill="#ddd")
    d.text((718, 234), "logo-wordmark.svg on warm white", fill="#ddd")

    # mark on ink / warm; mono on coral; compact lockup
    tile1 = Image.new("RGB", (320, 270), INK)
    m1 = rsvg(VOLNA / "src/assets/brand/logo-mark.svg", TMP / "qa_m1.png", 210)
    tile1.paste(m1, (55, 30), m1)
    sheet.paste(tile1, (20, 270))
    tile2 = Image.new("RGB", (320, 270), WARM)
    m2 = rsvg(VOLNA / "src/assets/brand/logo-mark.svg", TMP / "qa_m2.png", 210)
    tile2.paste(m2, (55, 30), m2)
    sheet.paste(tile2, (350, 270))
    tile3 = Image.new("RGB", (320, 270), "#FF6B57")
    m3 = rsvg(VOLNA / "src/assets/brand/logo-mark-mono.svg", TMP / "qa_m3.png", 210)
    tile3.paste(m3, (55, 30), m3)
    sheet.paste(tile3, (680, 270))
    tile4 = Image.new("RGB", (380, 270), INK)
    m4 = rsvg(VOLNA / "src/assets/brand/logo-wordmark-compact.svg", TMP / "qa_m4.png", 320)
    tile4.paste(m4, (30, (270 - m4.height) // 2), m4)
    sheet.paste(tile4, (1010, 270))
    for x, t in ((28, "logo-mark.svg on ink"), (358, "logo-mark.svg on warm"),
                 (688, "logo-mark-mono.svg in coral"), (1018, "logo-wordmark-compact.svg")):
        d.text((x, 548), t, fill="#ddd")

    # favicon sizes on dark & light strips
    fav = VOLNA / "public/favicon.svg"
    y = 590
    sheet.paste(Image.new("RGB", (660, 150), "#202124"), (20, y))
    sheet.paste(Image.new("RGB", (660, 150), "#ffffff"), (710, y))
    x = 40
    for s in (16, 32, 48, 64):
        im = rsvg(fav, TMP / f"qa_fav_{s}.png", s)
        sheet.paste(im, (x, y + 20), im)
        x += s + 26
    im = rsvg(fav, TMP / "qa_fav_128.png", 128)
    sheet.paste(im, (x + 10, y + 12), im)
    # nearest zoom of 16 on both backgrounds
    im16 = rsvg(fav, TMP / "qa_fav_16.png", 16)
    z = im16.resize((112, 112), Image.Resampling.NEAREST)
    sheet.paste(z, (x + 170, y + 18), z)
    sheet.paste(z, (x + 170 + 690, y + 18), z)
    x = 740
    for s in (16, 32, 48, 64, 128):
        im = rsvg(fav, TMP / f"qa_fav_{s}.png", s)
        sheet.paste(im, (x, y + (12 if s == 128 else 24)), im)
        x += s + 20
    d.text((28, 744), "favicon.svg — 16/32/48/64/128 on dark and light, 16px nearest x7", fill="#ddd")

    # app icon / capacitor previews
    ic = Image.open(VOLNA / "resources/icon.png").convert("RGBA").resize((220, 220), Image.Resampling.LANCZOS)
    sheet.paste(Image.new("RGB", (250, 250), "#e9e7e2"), (20, 780))
    sheet.paste(ic, (35, 795), ic)
    ico256 = Image.open(VOLNA / "resources/icon-256.png").convert("RGBA")
    sheet.paste(Image.new("RGB", (280, 280), "#202124"), (290, 780))
    sheet.paste(ico256, (302, 792), ico256)
    # ico frames from the ICO itself
    ico = Image.open(VOLNA / "resources/icon.ico")
    ix = 610
    for s in (16, 24, 32, 48, 64, 128):
        ico.size = (s, s)
        ico.load()
        f = ico.copy().convert("RGBA")
        sheet.paste(Image.new("RGB", (s + 8, 136), "#202124"), (ix, 780))
        sheet.paste(f, (ix + 4, 784), f)
        ix += s + 18
    d.text((28, 1044), "resources/icon.png (1024), icon-256.png, icon.ico frames 16–128", fill="#ddd")

    # adaptive foreground over background, circle + squircle masks
    fg = Image.open(VOLNA / "assets/icon-foreground.png").convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
    bg = Image.open(VOLNA / "assets/icon-background.png").convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
    comp = Image.alpha_composite(bg, fg)
    only = Image.open(VOLNA / "assets/icon-only.png").convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
    sheet.paste(Image.new("RGB", (280, 280), "#202124"), (20, 1070))
    sheet.paste(comp, (32, 1082), comp)
    sheet.paste(Image.new("RGB", (280, 280), "#202124"), (310, 1070))
    msk = Image.new("L", (256, 256), 0)
    ImageDraw.Draw(msk).ellipse((20, 20, 236, 236), fill=255)
    cm = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    cm.paste(comp, (0, 0), msk)
    sheet.paste(cm, (322, 1082), cm)
    sheet.paste(Image.new("RGB", (280, 280), "#202124"), (600, 1070))
    sheet.paste(only, (612, 1082), only)
    d.text((28, 1356), "icon-foreground + icon-background (raw, circle mask); icon-only.png", fill="#ddd")

    # splash preview
    sp = Image.open(VOLNA / "assets/splash.png").convert("RGB").resize((330, 330), Image.Resampling.LANCZOS)
    sheet.paste(Image.new("RGB", (350, 350), "#202124"), (900, 1060))
    sheet.paste(sp, (910, 1070))
    d.text((908, 1410), "splash.png (2732)", fill="#ddd")

    sheet.save(TMP / "qa_sheet.png")
    print("qa sheet written", sheet.size)


if __name__ == "__main__":
    main()
