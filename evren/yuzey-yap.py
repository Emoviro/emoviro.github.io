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
elif is_ == "neptun":
    # Gözle görünen renk Uranüs'e yakın soluk mavidir (Irwin ve ark. 2024). Koyu leke ve buz bulutları
    # Voyager 2'nin 1989 görüntülerindeki yerlerine göre, biçimleri temsilî.
    H, W = 768, 1536
    en_, boy_ = np.meshgrid(90 - (np.arange(H) + 0.5) / H * 180, (np.arange(W) + 0.5) / W * 360 - 180, indexing="ij")
    rs = np.random.default_rng(8)
    def gurultu(sy, sx):
        n = nd.gaussian_filter(rs.standard_normal((H, W)), (sy, sx), mode=("nearest", "wrap"))
        return n / n.std()
    k = lambda e, w: np.exp(-((en_ - e) / w) ** 2)
    kay = en_ + gurultu(14, 60) * 0.8
    b = 0.05 * np.sin(np.radians(kay * 9)) + 0.03 * np.sin(np.radians(kay * 23 + 40)) + 0.012 * gurultu(2.5, 40)
    b += -0.13 * k(-63, 7) + 0.06 * k(-82, 9) - 0.05 * k(8, 12) + 0.05 * k(38, 12)
    leke = lambda e, l, a, c: np.sqrt(((en_ - e) / a) ** 2 + ((boy_ - l) * np.cos(np.radians(e)) / c) ** 2)
    yu = lambda d, a, c: np.clip((a - d) / (a - c), 0, 1) ** 2 * (3 - 2 * np.clip((a - d) / (a - c), 0, 1))
    b -= 0.24 * yu(leke(-20, -20, 6.5, 15), 1.25, 0.6) + 0.2 * yu(leke(-54, 62, 3, 5.5), 1.3, 0.5)
    renk = np.array([84, 138, 176]) * (1 + b[..., None] * np.array([1.5, 1.1, 0.75]))
    # Buz bulutları: enlem boyunca uzayan ince lifler
    lif = np.clip(gurultu(1.6, 26) * 0.6 + gurultu(4, 60) * 0.7 - 0.9, 0, 1.6)
    yer = 0.75 * k(-29, 3.2) * yu(leke(-29, -18, 6, 26), 1.6, 0.3) + 0.5 * k(-42, 3) * (gurultu(12, 90) > 0.2) + 0.38 * k(27, 4) * (gurultu(12, 90) > 0) + 0.3 * k(-71, 2)
    yer = nd.gaussian_filter(yer, (2, 12), mode=("nearest", "wrap"))
    bl = np.clip(lif * yer * 1.5 + 0.5 * yu(leke(-28.5, -18, 1.3, 13), 1.6, 0.1) * (0.6 + 0.4 * np.tanh(gurultu(1.2, 14))) + 0.35 * yu(leke(-54, 62, 0.9, 2), 1.5, 0.1), 0, 0.85)[..., None]
    yaz("neptun", renk * (1 - bl) + np.array([214, 230, 240]) * bl, 92)
