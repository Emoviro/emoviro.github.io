"""Gökyüzü dosyalarını üretir: python3 kara-delik/gok-yap.py <samanyolu.jpg> <stars.8.json>

samanyolu.jpg : Kevinmloch, Gaia EDR3 çizimi (npm astraeus-data paketindeki 3840x1920 kopya)
stars.8.json  : d3-celestial paketindeki yıldız listesi (kadir 8'e kadar)
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

cikti = Path(__file__).parent / "gok"
Image.open(sys.argv[1]).convert("RGB").save(cikti / "samanyolu.webp", quality=82, method=6)

# Yıldızlar küpün altı yüzüne bölünmüş bir ızgarada: her gözde en parlak yıldız.
# Göz başına 4 bayt: yatay konum, dikey konum, kadir, renk (B-V).
N = 96
y = json.load(open(sys.argv[2]))["features"]
ra, dec = np.radians(np.array([s["geometry"]["coordinates"] for s in y])).T
kadir = np.array([s["properties"]["mag"] for s in y], float)
bv = np.array([float(s["properties"]["bv"] or 0.6) for s in y])
ekv = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])
# J2000 ekvator -> galaktik koordinatlar
M = np.array([[-0.0548755604, -0.8734370902, -0.4838350155],
              [0.4941094279, -0.4448296300, 0.7469822445],
              [-0.8676661490, -0.1980763734, 0.4559837762]])
g = (M @ ekv).T
eksen = np.abs(g).argmax(1)
i = np.arange(len(g))
ana = g[i, eksen]
yuz = eksen * 2 + (ana < 0)
u = g[i, (eksen + 1) % 3] / np.abs(ana) * 0.5 + 0.5
v = g[i, (eksen + 2) % 3] / np.abs(ana) * 0.5 + 0.5
cu, cv = np.minimum((u * N).astype(int), N - 1), np.minimum((v * N).astype(int), N - 1)
t = np.zeros((6 * N, N, 4), np.uint8)
for k in np.argsort(-kadir):  # en parlak en son yazılır, gözde o kalır
    t[yuz[k] * N + cv[k], cu[k]] = [
        np.clip((u[k] * N - cu[k]) * 255, 0, 255), np.clip((v[k] * N - cv[k]) * 255, 0, 255),
        np.clip((kadir[k] + 2) * 25, 1, 255), np.clip((bv[k] + 0.4) / 2.4 * 255, 0, 255)]
(cikti / "yildizlar.bin").write_bytes(t.tobytes())
print(len(y), "yıldızdan", int((t[..., 2] > 0).sum()), "tanesi")
