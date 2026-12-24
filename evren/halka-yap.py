"""Satürn'ün halkalarını tek satırlık dokuya çevirir: python3 -I evren/halka-yap.py <PIA11142.jpg>

Renk ve parlaklık Cassini'nin doğal renkli taramasından (NASA/JPL/Space Science Institute).
Saydamlık parlaklıktan kestirilir. Doku 1,2 ile 2,34 Satürn yarıçapı arasını kaplar.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
N, SATURN = 4096, 60268.0
# Bilinen kenarlar: C içi, B içi, B dışı, Encke, A dışı, F (piksel, km)
PX = [1117, 3790, 8099, 10573, 11023, 11634]
KM = [74658, 91975, 117570, 133410, 136770, 140220]
t = np.asarray(Image.open(sys.argv[1]).convert("RGB"), "f4") / 255
o = t.shape[0] // 2
s = (t[o - 30:o + 30] ** 2.2).mean(0)
km = (1.2 + 1.14 * (np.arange(N) + 0.5) / N) * SATURN
px = np.interp(km, KM, PX, left=0, right=len(s) - 1)
c = np.stack([np.interp(px, np.arange(len(s)), s[:, k]) for k in range(3)], 1)
c[(km < KM[0] - 50) | (km > KM[-1] + 250)] = 0
L = c.max(1) ** (1 / 2.2)
a = np.clip((L / 0.8) ** 1.35, 0, 1)
r = np.clip(c / np.maximum(a, 0.02)[:, None] / 0.75, 0, 1) ** (1 / 2.2)
d = (np.column_stack([r, a])[None] * 255 + 0.5).astype("u1")
p = Path(__file__).resolve().parent / "doku" / "saturn-halka.webp"
Image.fromarray(d, "RGBA").save(p, lossless=True, exact=True, method=6)
print(p.name, p.stat().st_size, a[::256].round(2))
