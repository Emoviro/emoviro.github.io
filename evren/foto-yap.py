"""Galaksi ve bulutsu fotoğraflarını haritanın dokularına çevirir: python3 -I evren/foto-yap.py <klasör>

Klasörde m45, lmc, smc, m31, m33, m51, m81, m104, m87, n1275, cena, m42, m1 ve karina adlı fotoğraflar beklenir
(indirme adresleri veri/KAYNAKLAR.txt içinde).
Işık golge.js içinde Güneş'ten bakış doğrultusunda galaksinin diskine ve topağına dağıtılır.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
G, C = Path(sys.argv[1]), Path(__file__).resolve().parent / "doku"
SEC = sys.argv[2:]


def oku(ad, en):
    p = next(G.glob(ad + ".*"))
    i = Image.open(p)
    i.draft("RGB", (en, en))
    i = i.convert("RGB")
    k = en / i.width
    i = i.resize((en, round(i.height * k)), Image.LANCZOS)
    return (np.asarray(i, "f4") / 255) ** 2.2


def yaz(ad, t, q=86):
    Image.fromarray((np.clip(t, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype("u1")).save(C / f"{ad}.webp", quality=q, method=6)
    print(ad, t.shape, (C / f"{ad}.webp").stat().st_size)


def bul(t, s):
    return np.stack([nd.gaussian_filter(t[..., k], s) for k in range(3)], -1)


def yum(x, a, b):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def yildizsiz(t, r, esik):
    """Önümüzdeki Samanyolu yıldızlarını siler: çevresinden çok parlak, küçük lekeler."""
    L = t.mean(-1)
    a = nd.percentile_filter(L, 40, size=2 * r + 1)
    m = nd.binary_dilation(L > a * (1 + esik) + 0.012, iterations=max(2, r // 3))
    w = (~m).astype("f4")
    b = bul(t * w[..., None], r * 0.7) / np.maximum(nd.gaussian_filter(w, r * 0.7), 1e-3)[..., None]
    s = nd.gaussian_filter(m.astype("f4"), 1.2)[..., None]
    return t * (1 - s) + b * s


def foto(ad, en, W, mx=0.5, my=0.5, R=0.5, oran=1.0, zemin=(0, 0, 0), kenar=0.04, bos=False, daire=None, yildiz=None, sil=None, q=86):
    """mx, my: merkez, R: çıkan resmin yarı eni (fotoğraf eninin oranı), oran: boyu / eni.
    bos: fotoğrafın boş köşeleri var; karşı yarı ile doldurulur. daire: ışığın sıfıra indiği yarıçaplar."""
    t = oku(ad, en)
    h, w = t.shape[:2]
    m = nd.binary_opening(nd.gaussian_filter(t.mean(-1), 3) > 2e-4, iterations=4) if bos else np.ones((h, w), bool)
    t = np.maximum(t - np.array(zemin, "f4"), 0)
    if yildiz:
        t = yildizsiz(t, *yildiz)
    m = yum(nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] / en, 0.002, kenar).astype("f4")
    H = round(W * oran)
    y, x = np.mgrid[0:H, 0:W].astype("f4")
    X, Y = (x + 0.5) / W * 2 - 1, (1 - (y + 0.5) / H * 2) * oran
    al = lambda a: nd.map_coordinates(a, [my * h - R * Y * en - 0.5, (mx + R * X) * en - 0.5], order=1, mode="constant")
    A = al(m)
    T = np.stack([al(t[..., k] * m) for k in range(3)], -1)
    if bos:
        K = T
        if sil:  # Karşı yarıya kopyalanmaması gereken uydu galaksi
            k = yum(np.hypot(X - sil[0], Y - sil[1]), sil[2] * 0.7, sil[2])
            K = T * k[..., None] + np.roll(T, -round(W * sil[2] * 1.3), 1) * (1 - k)[..., None]
        T, A = T + K[::-1, ::-1] * (1 - A)[..., None], A + A[::-1, ::-1] * (1 - A)
        T *= yum(nd.gaussian_filter(A, W / 100), 0.1, 0.95)[..., None]
    if daire:
        T *= yum(np.hypot(X, Y), daire[1], daire[0])[..., None]
    yaz(ad, T, q)


def lmc():
    """Kızılötesi: 3,6 mikrondaki yıldız ışığı turkuazdan mavimsi beyaza çevrilir, toz kırmızı kalır."""
    en = 2048
    t = oku("lmc", en)
    t = np.maximum(t - np.array([0.004, 0.012, 0.016], "f4"), 0)
    yil = np.minimum(t[..., 1], t[..., 2])
    t[..., 0] += yil * 0.75
    t[..., 1] += yil * 0.05
    L = t.mean(-1, keepdims=True)
    t = (t * 0.68 + L * 0.32) * np.array([1.05, 1.0, 0.92], "f4")
    y, x = np.mgrid[0:en, 0:en] / en * 2 - 1
    t *= yum(np.hypot(x + 0.06, y + 0.02), 1.0, 0.72)[..., None]
    yaz("lmc", t, 80)


def smc():
    """Kızılötesi: 3,6 mikron (mavi) yıldız ışığı, 8 ve 24-160 mikron (yeşil, kırmızı) toz.
    Köşelerdeki yeşil bulutlar bizim galaksimizin tozudur; galaksinin çevresi dışında silinir."""
    en = 2048
    t = np.maximum(oku("smc", en) - np.array([0.012, 0.016, 0.02], "f4"), 0)
    h = t.shape[0]
    y, x = np.mgrid[0:h, 0:en].astype("f4")
    X, Y = x / en * 2 - 1, (1 - y / h * 2) * h / en
    r, g, b = t[..., 0], t[..., 1], t[..., 2]
    yil = b * 0.8
    toz = np.maximum(np.minimum(r * 1.2, g * 1.5) + 0.35 * np.maximum(r - g, 0) - 0.25 * b, 0)
    c = yil[..., None] * np.array([0.8, 0.92, 1.15], "f4") + toz[..., None] * np.array([1.15, 0.42, 0.36], "f4")
    c[..., 0] += 0.25 * np.maximum(r - g, 0)
    govde = yum(np.hypot((X + 0.36) / 0.62, (Y - 0.1) / 0.78), 1, 0.55)
    kanat = yum(np.hypot((X - 0.38) / 0.62, (Y - 0.02) / 0.3), 1, 0.4)
    yaz("smc", c * np.maximum(govde, kanat)[..., None] * 0.8, 82)


def ulker():
    """Yıldızlar silinir, haritada ayrıca çizilir. Plakada parlak yıldızların çevresinde oluşan yansıma halkaları
    çepeçevre ortalamayla çıkarılır; bulutsunun yıldıza yakın parıltısı yumuşak olarak geri eklenir."""
    en = 2048
    t = np.maximum(oku("m45", en) - np.array([0.008, 0.009, 0.010], "f4"), 0)
    h = t.shape[0]
    t = yildizsiz(yildizsiz(t, 7, 0.35), 14, 0.5)
    y, x = np.mgrid[0:h, 0:en].astype("f4")
    for X, Y in [(1928, 1920), (556, 2090), (4048, 1910), (3282, 996), (2862, 2492), (3786, 644)]:
        r = np.hypot(x - X * en / 4877, y - Y * en / 4877)
        R, n = 158, np.minimum(r, 175).astype(int)
        for k in range(3):
            P = np.array([np.percentile(t[..., k][n == i], 35) for i in range(175)])
            taban = P[162:174].mean()
            fazla = np.maximum(P - taban, 0)
            g = fazla[45:70].mean() * 1.5
            t[..., k] += np.where(r < R, g * np.exp(-r / 48) * yum(r, R, 90) - np.interp(r, np.arange(175), fazla), 0)
    # Kırınım çizgileri ve yıldızların kendisi komşu gökyüzüyle doldurulur
    for X, Y, c, cizgi in [(1928, 1920, 24, 240), (556, 2090, 24, 150), (4048, 1910, 22, 200), (3282, 996, 24, 200), (2862, 2492, 20, 200), (3786, 644, 20, 90),
                           (540, 1792, 20, 0), (4110, 1282, 18, 0), (3220, 328, 20, 0), (3106, 422, 16, 0), (3440, 1112, 16, 0), (2038, 1885, 14, 0), (2058, 1805, 14, 0)]:
        dx, dy = x - X * en / 4877, y - Y * en / 4877
        q = np.hypot(dx, dy)
        for a, b, e in ((dx, dy, 1), (dy, dx, 0)):
            w = yum(np.abs(a), 7, 4) * yum(np.abs(b), cizgi + 1, cizgi * 0.8) if cizgi else 0 * a
            w = np.nan_to_num(w)[..., None]
            t = t * (1 - w) + (np.roll(t, 10, e) + np.roll(t, -10, e)) / 2 * w
        w = yum(q, c * 1.7, c)[..., None]
        ort = t[(q > c * 1.3) & (q < c * 2)]
        t = t * (1 - w) + np.percentile(ort, 50, axis=0) * (1 + 0.25 * yum(q, c, 0))[..., None] * w
    t = np.maximum(t, 0)
    t = nd.gaussian_filter(t, (1.2, 1.2, 0))
    X, Y = np.abs(x / en * 2 - 1), np.abs(y / h * 2 - 1)
    yaz("m45", t * (yum(X, 1, 0.65) * yum(Y, 1, 0.55))[..., None], 84)


IS = {
    "m45": ulker,
    "smc": smc,
    "lmc": lmc,
    "m31": lambda: foto("m31", 6000, 3072, 0.4155, 0.66, 0.56, 0.25, kenar=0.012, bos=True, sil=(-0.262, 0.167, 0.05), q=88),
    "m33": lambda: foto("m33", 1559, 1536, 0.605, 0.528, 0.62, 1.25, kenar=0.09, bos=True),
    "m51": lambda: foto("m51", 3600, 2048, 0.50, 0.5, 0.5, 0.694, zemin=(0.003, 0.004, 0.005), kenar=0.06),
    "m81": lambda: foto("m81", 4000, 2048, 0.5230, 0.486, 0.5, 0.67, zemin=(0.002,) * 3, kenar=0.05),
    "m104": lambda: foto("m104", 3000, 2048, 0.4990, 0.492, 0.46, 0.6, zemin=(0.006, 0.006, 0.005), kenar=0.08, daire=(0.6, 1.0)),
    "m87": lambda: foto("m87", 2400, 1024, 0.5545, 0.4985, 0.44, zemin=(0.011, 0.011, 0.014), daire=(0.35, 0.98)),
    "n1275": lambda: foto("n1275", 1280, 1024, 0.508, 0.484, 0.36, zemin=(0.01, 0.007, 0.006), daire=(0.4, 0.98)),
    "cena": lambda: foto("cena", 2000, 1024, 0.485, 0.504, 0.40, zemin=(0.016, 0.018, 0.014), daire=(0.5, 0.98), yildiz=(14, 0.9)),
    "m42": lambda: foto("m42", 2048, 1536, kenar=0.006, yildiz=(6, 0.7)),
    "m1": lambda: foto("m1", 1536, 1536, kenar=0.02, yildiz=(4, 1.6)),
    "karina": lambda: foto("karina", 2048, 2048, oran=0.484, kenar=0.006, yildiz=(5, 0.6)),
}
for ad in SEC or IS:
    IS[ad]()
