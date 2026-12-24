"""Kayalık gövdelerin yüzey ve kabartı dokuları: python3 -I evren/yuzey-yap.py <klasör>

Klasörde USGS haritalarının 4096 x 2048'e indirilmiş dizileri (.npy) beklenir: ay, ayy, mars, marsy, merkur, merkurr,
merkury, venus (sonu y olan yükseklik, metre), ayrıca bulut.jpg ve yer/ (terrarium karoları, z = 3).
Adresler veri/KAYNAKLAR.txt içinde. Kabartı dosyası tek renklidir: üst yarısı doğuya, alt yarısı kuzeye eğim (128: düz).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

G, C = Path(sys.argv[1]), Path(__file__).resolve().parent / "doku"


def yaz(ad, a, q):
    Image.fromarray(np.clip(a + 0.5, 0, 255).astype("u1")).save(C / f"{ad}.webp", quality=q, method=6)
    print(ad, a.shape, (C / f"{ad}.webp").stat().st_size)


def kucult(a, en):
    k = a.shape[1] // en
    return a.reshape(a.shape[0] // k, k, en, k, -1).mean((1, 3)).squeeze()


def kabarti(ad, z, R, tavan, en, q=82):
    """tavan: 0-255'e sığdırılan en büyük eğim"""
    z = kucult(z, en).astype("f4")
    H, W = z.shape
    en_ = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
    d = np.pi * R / H
    gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * d * np.maximum(np.cos(en_), 0.08))[:, None]
    gy = -np.gradient(z, axis=0) / d
    print("  eğim %99.5:", np.percentile(np.abs(gx), 99.5), np.percentile(np.abs(gy), 99.5))
    yaz(ad, 128 + 127 * np.tanh(np.concatenate([gx, gy]) / tavan), q)


y = lambda ad: np.load(G / f"{ad}.npy")
is_ = sys.argv[2]
if is_ == "ay":
    a = y("ay").squeeze()
    a = np.where(a < 3, nd.median_filter(a, 9), a)
    # LROC mozaiği tek renk; Ay'ın hafif kahverengi tonu eklenir
    yaz("ay", np.clip(a * 1.05, 0, 255)[..., None] * np.array([1, 0.965, 0.915]), 74)
    kabarti("ay-k", y("ayy"), 1737400, 0.35, 4096, 58)
elif is_ == "mars":
    yaz("mars", y("mars") * np.array([1.06, 1, 0.84]), 84)
    kabarti("mars-k", y("marsy"), 3396190, 0.12, 4096, 62)
elif is_ == "merkur":
    a, r = y("merkur").squeeze(), y("merkurr")
    L = a / np.maximum(nd.gaussian_filter(a, 40), 1) * 118 * 0.5 + a * 0.5
    ton = nd.gaussian_filter(r, (6, 6, 0))
    ton = ton / np.maximum(ton.mean(-1, keepdims=True), 1)
    yaz("merkur", L[..., None] * (1 + (ton - 1) * 0.35) * np.array([1.02, 1, 0.97]), 72)
    kabarti("merkur-k", y("merkury"), 2439400, 0.16, 2048, 70)
elif is_ == "venus":
    yaz("venus", y("venus"), 70)
elif is_ == "dunya":
    b = np.asarray(Image.open(G / "bulut.jpg").convert("L"))
    yaz("bulut", b.astype("f4"), 88)
    m = np.concatenate([np.concatenate([np.asarray(Image.open(G / "yer" / f"{x}-{j}.png").convert("RGB"), "f4") for x in range(8)], 1) for j in range(8)])
    z = np.maximum(m[..., 0] * 256 + m[..., 1] + m[..., 2] / 256 - 32768, 0)
    en_ = np.radians(90 - (np.arange(1024) + 0.5) / 1024 * 180)
    s = np.sin(np.clip(en_, -1.4844, 1.4844))
    j = (0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * 2048 - 0.5
    jj, ii = np.meshgrid(j, np.arange(2048), indexing="ij")
    kabarti("dunya-k", nd.map_coordinates(z, [jj, ii], order=1, mode="nearest"), 6371000, 0.05, 2048)
elif is_ == "jupiter":
    # Cassini haritası; en güneyde fotoğrafı olmayan şerit düz renktir
    j = np.asarray(Image.open(G / "jupiter.tif").convert("RGB").crop((0, 0, 3600, 1800)), "f4")
    yaz("jupiter", j * np.array([1.03, 1, 0.93]), 86)
elif is_ == "uranus":
    # Hubble'ın 2022 görüntülerindeki gibi: kuzey kutbunda açık renkli sis başlığı, ekvatorda daha mavi.
    # Kuşakların yeri ölçülmüş, dokusu yoktur; harita yalnız enleme bağlıdır.
    en_ = 90 - (np.arange(256) + 0.5) / 256 * 180
    y_ = lambda a, b: np.clip((en_ - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((en_ - a) / (b - a), 0, 1))
    bas, ek = y_(38, 58), np.exp(-((en_ - 2) / 22) ** 2)
    r = np.array([128, 178, 190]) + bas[:, None] * np.array([52, 30, 22]) - ek[:, None] * np.array([16, 8, 0])
    r = r - 9 * np.exp(-((en_ - 36) / 5) ** 2)[:, None] - 14 * y_(-30, -75)[:, None]
    yaz("uranus", np.repeat(r[:, None], 512, 1), 95)
