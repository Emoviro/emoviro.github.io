"""Samanyolu'nun üstten haritasını dokuya çevirir: python3 -I evren/galaksi-yap.py <PIA10748.jpg>

Çizim NASA/JPL-Caltech/R. Hurt'ün; kolların ve çubuğun yeri ölçümlerdendir. Güneş merkezin tam altındadır.
Renk kanalları ışık, saydamlık kanalı tozdur. Dokunun yarı eni 20 kpc.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
W, YARI, GUNES = 2560, 20.0, 8.178      # piksel, kpc, kpc
KPC = 268.5 / 1400 / GUNES              # resim eninin oranı olarak 1 kpc
i = Image.open(sys.argv[1]).convert("RGB")
r, mx, my = YARI * KPC, 0.5, 0.4996
kutu = [round(v * i.width) for v in (mx - r, my - r, mx + r, my + r)]
t = np.asarray(i.crop(kutu).resize((W, W), Image.LANCZOS), "f4") / 255
t = t ** 2.2
y, x = np.mgrid[0:W, 0:W].astype("f4")
X, Y = (x + .5 - W / 2) / W * 2 * YARI, (W / 2 - y - .5) / W * 2 * YARI
R = np.hypot(X, Y)


def yum(v, a, b):
    v = np.clip((v - a) / (b - a), 0, 1)
    return v * v * (3 - 2 * v)


def bul(a, s):
    k = 4 if s > 12 else 1          # geniş bulanıklık küçük resimde
    b = nd.zoom(a, 1 / k, order=1) if k > 1 else a
    b = nd.gaussian_filter(b, s / k)
    return nd.zoom(b, W / b.shape[0], order=1) if k > 1 else b


L = t @ np.array([.2126, .7152, .0722], "f4")
# Çizimdeki eşit mavi pus: kolların arasındaki parlaklık. Ayrılıp yaşlı yıldızların rengine çevrilir.
kucuk = L.reshape(W // 4, 4, W // 4, 4).mean((1, 3))
pus = nd.zoom(nd.gaussian_filter(nd.percentile_filter(kucuk, 30, size=25), 9), 4, order=1)
ince = np.maximum(t - pus[..., None] * (t / np.maximum(L, 1e-4)[..., None]), 0)
sar = yum(t[..., 0] / np.maximum(t[..., 2], 1e-3), .85, 1.5) * yum(R, 5.2, 3.6)
sar = np.clip(bul(sar, 10), 0, 1)[..., None]    # çubuk: olduğu gibi kalır
u = yum(R, 2, 13)[..., None]
yasli = (1 - u) * np.array([1.15, .98, .80], "f4") + u * np.array([.78, .98, 1.32], "f4")
isik = ince * 1.5 + pus[..., None] * yasli * .5 * (1 + .5 * yum(R, 7, 3))[..., None]
isik = isik * (1 - sar) + t * np.array([1, .9, .74], "f4") * sar
isik *= yum(R, 20, 17.5)[..., None]
# Toz: çevresinden koyu ve kızıl lifler, bir de kol boyunca yaygın pay
cev = bul(L, 14)
koyu = yum(1 - L / np.maximum(cev, 1e-4), .12, .8) * yum(t[..., 0] / np.maximum(t[..., 2], 1e-3), .75, 1.5)
kol = np.clip(bul(np.linalg.norm(ince, axis=-1), 26) * 3, 0, 1)
toz = np.clip(koyu * .8 + kol * .3, 0, 1) * yum(R, 19, 15)
c = np.dstack([np.clip(isik, 0, 1) ** (1 / 2.2), toz])
cik = Path(__file__).resolve().parent / "doku"
d = (c * 255 + .5).astype("u1")
Image.fromarray(d[..., :3]).save(cik / "galaksi.webp", quality=84, method=4)
Image.fromarray(d[..., 3]).resize((W // 2, W // 2), Image.LANCZOS).save(cik / "galaksi-toz.webp", quality=80, method=4)
print(*[(p.name, p.stat().st_size) for p in cik.glob("galaksi*")])
