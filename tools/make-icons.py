"""Draws the app icons: a small house (red roof, blue walls, a yellow door) on a warm paper square.
Run: python tools/make-icons.py   (needs Pillow)"""
import os
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(__file__), "..", "app", "icons"); os.makedirs(OUT, exist_ok=True)
PAPER, PAPER2, ROOF, WALL, DOOR, WIN = (255, 246, 232), (255, 226, 186), (232, 72, 85), (47, 72, 170), (240, 165, 0), (227, 233, 255)

def art(maskable):
    S = 1024
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / S; d.line([(0, y), (S, y)], fill=tuple(int(PAPER[i] * (1 - t) + PAPER2[i] * t) for i in range(3)) + (255,))
    if not maskable:
        m = Image.new("L", (S, S), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=255); im.putalpha(m)
    k = 0.66 if maskable else 0.84
    def P(x, y): return (S / 2 + (x - 512) * k, S / 2 + (y - 512) * k)
    d.rounded_rectangle([*P(262, 470), *P(762, 860)], radius=int(40 * k), fill=WALL + (255,))
    d.polygon([P(170, 500), P(512, 190), P(854, 500)], fill=ROOF + (255,))
    d.rounded_rectangle([*P(452, 640), *P(572, 860)], radius=int(30 * k), fill=DOOR + (255,))
    d.rounded_rectangle([*P(320, 560), *P(410, 650)], radius=int(16 * k), fill=WIN + (255,))
    d.rounded_rectangle([*P(614, 560), *P(704, 650)], radius=int(16 * k), fill=WIN + (255,))
    return im

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True), ("apple-touch-icon.png", 180, True), ("favicon-32.png", 32, False)]:
    art(mask).resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name))
print("icons written to", OUT)
