"""Galaksilerin çevresinin kalabalıklığını hesaplar: python3 evren/yogunluk-yap.py  (veri-yap.py'den sonra)

Altıncı komşuya uzaklık, aynı uzaklıktaki galaksilerin ortancasına bölünür; böylece uzakta
daha az galaksi ölçülmüş olması rengi değiştirmez. 0: boşluk, 255: küme ortası.
"""
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

V = Path(__file__).resolve().parent / "veri"


def kalabalik(p):
    d = cKDTree(p).query(p, k=7, workers=-1)[0][:, 6]
    r = np.linalg.norm(p, axis=1)
    s = np.argsort(r)
    n = max(400, len(p) // 400)
    orta = [(r[q].mean(), np.median(d[q])) for q in np.array_split(s, len(p) // n)]
    o = np.log2(np.interp(r, *zip(*orta)) / np.maximum(d, 0.05))     # 0: ortalama
    return np.clip((o + 1.2) / 3.4 * 255, 0, 255).round().astype("i4")


ad = [V / f"desi{i}.bin" for i in range(1, 5)]
t = [np.fromfile(q, "<i2").reshape(-1, 4) for q in ad]
k = np.split(kalabalik(np.concatenate(t)[:, :3] * 0.25), np.cumsum([len(q) for q in t])[:-1])
for q, a, b in zip(ad, t, k):
    a[:, 3] = (a[:, 3] & 3) | (b << 2)
    a.tofile(q)
g = np.fromfile(V / "galaksi.bin", np.dtype([("yer", "<f4", 3), ("ara", "u1", 7), ("k", "u1")]))
g["k"] = kalabalik(g["yer"].astype("f8"))
g.tofile(V / "galaksi.bin")
print(np.percentile(np.concatenate(k), [5, 25, 50, 75, 95, 99]), np.percentile(g["k"], [5, 25, 50, 75, 95, 99]))
