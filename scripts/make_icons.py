"""Hasilkan ikon launcher Android (jalankan manual bila ingin ganti desain)."""
from PIL import Image, ImageDraw
import os, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "resources/android-res"
BG = (220, 235, 250, 255)
BLUE = (31, 106, 208, 255)
DEEP = (18, 70, 154, 255)
WHITE = (255, 255, 255, 255)

def glyph(size, with_bg):
    """Dokumen dengan centang. Area aman adaptif = tengah 66%."""
    S = size * 4
    img = Image.new("RGBA", (S, S), BG if with_bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # badan dokumen
    w, h = S * 0.40, S * 0.50
    x0, y0 = (S - w) / 2, (S - h) / 2
    r = S * 0.05
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=r, fill=BLUE)
    # lipatan pojok
    f = S * 0.12
    d.polygon([(x0 + w - f, y0), (x0 + w, y0 + f), (x0 + w - f, y0 + f)], fill=DEEP)
    # garis teks
    lx0, lx1 = x0 + w * 0.18, x0 + w * 0.82
    for i, ly in enumerate((0.28, 0.40)):
        d.rounded_rectangle([lx0, y0 + h * ly, lx1 - (w * 0.2 if i else 0), y0 + h * ly + S * 0.018], radius=S * 0.01, fill=(255, 255, 255, 190))
    # lingkaran centang
    cx, cy, cr = x0 + w * 0.5, y0 + h * 0.70, S * 0.085
    d.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=WHITE)
    pts = [(cx - cr * 0.45, cy + cr * 0.02), (cx - cr * 0.1, cy + cr * 0.38), (cx + cr * 0.5, cy - cr * 0.35)]
    d.line(pts, fill=BLUE, width=int(S * 0.02), joint="curve")
    return img.resize((size, size), Image.LANCZOS)

def rounded(img, radius_ratio):
    s = img.size[0]
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * radius_ratio), fill=255)
    out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out

def circle(img):
    s = img.size[0]
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, s - 1, s - 1], fill=255)
    out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out

legacy = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
adaptive = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
for dens in legacy:
    d = os.path.join(OUT, "mipmap-" + dens)
    os.makedirs(d, exist_ok=True)
    # glyph dibuat lebih besar untuk ikon legacy (tanpa zona aman adaptif)
    base = glyph(legacy[dens] * 3, True).resize((legacy[dens], legacy[dens]), Image.LANCZOS)
    rounded(base, 0.22).save(os.path.join(d, "ic_launcher.png"))
    circle(base).save(os.path.join(d, "ic_launcher_round.png"))
    glyph(adaptive[dens], False).save(os.path.join(d, "ic_launcher_foreground.png"))
print("ikon dibuat di", OUT)
