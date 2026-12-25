"""Uydu görüntüsü karolarını yeniden üretir: python3 deprem/uydu-yap.py <ham klasör>   (rasterio, numpy, pillow gerekir)

Kara: ESA WorldCover Sentinel-2 2021 ortanca bileşimi (CC BY 4.0), AWS'deki açık kovadan.
Deniz: arazi/ klasöründeki derinliklerden renklendirilir.
Çıktı: goruntu/z-x-y.webp, 256x256. 5-7. düzeyler GENIS alan (telefonda ekran uzundur), 8-9. düzeyler ALAN,
10. düzey yalnızca Türkiye ve çevresi.
"""
import gzip
import json
import os
import shutil
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "4")
import numpy as np
import rasterio
from PIL import Image, ImageDraw, ImageFilter
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

BURASI = Path(__file__).parent
HAM = Path(sys.argv[1])
HAM.mkdir(parents=True, exist_ok=True)
Z, N = 10, 256
X, Y = (144 * 4, 162 * 4), (92 * 4, 104 * 4)   # arazi/ ile aynı alan, 10. düzeyde
W, H = (X[1] - X[0]) * N, (Y[1] - Y[0]) * N
CEVRE = 20037508.342789244
PX = 2 * CEVRE / (N * 2**Z)
GX, GY = (34, 42), (21, 27)                    # GENIS alan, 6. düzeyde
KOVA = "/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021"


def izgara(i0, j0):
    return from_origin(-CEVRE + (X[0] * N + i0) * PX, CEVRE - (Y[0] * N + j0) * PX, PX, PX)


def pikselde(lon, lat):
    i = (lon + 180) / 360 * N * 2**Z - X[0] * N
    j = (0.5 - np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) / (2 * np.pi)) * N * 2**Z - Y[0] * N
    return i, j


def oku(tuval, lat, lon):
    """Bir derecelik kareyi tuvale (kırmızı, yeşil, mavi, kızılötesi) yerleştirir."""
    ad = f"N{lat:02d}E{lon:03d}"
    dosya = HAM / f"{ad}.npy"
    if not dosya.exists():
        try:
            with rasterio.open(f"{KOVA}/N{lat:02d}/ESA_WorldCover_10m_2021_v200_{ad}_S2RGBNIR.tif") as d:
                np.save(dosya, d.read(out_shape=(4, 1500, 1500)))
        except rasterio.errors.RasterioIOError as e:
            if "404" not in str(e) and "does not exist" not in str(e):
                raise
            np.save(dosya, np.zeros((4, 1, 1), np.uint16))   # açık deniz: karosu yok
    a = np.load(dosya)
    if a.shape[1] == 1:
        return
    i0, j0 = (int(v) for v in pikselde(lon, lat + 1))
    i1, j1 = (int(v) + 1 for v in pikselde(lon + 1, lat))
    b = np.zeros((4, j1 - j0, i1 - i0), np.uint16)
    reproject(a, b, src_transform=from_origin(lon, lat + 1, 1 / 1500, 1 / 1500), src_crs="EPSG:4326", src_nodata=0,
              dst_transform=izgara(i0, j0), dst_crs="EPSG:3857", dst_nodata=0, resampling=Resampling.average)
    ic = (slice(max(0, j0), min(H, j1)), slice(max(0, i0), min(W, i1)))
    b = b[:, ic[0].start - j0:ic[0].stop - j0, ic[1].start - i0:ic[1].stop - i0]
    if b.size:
        t = tuval[ic]
        np.maximum(t, b.transpose(1, 2, 0), out=t)


def genis():
    """GENIS alanın 7. düzeyde görüntüsü"""
    def kare(k):
        lat, lon = k
        ad = f"N{lat:02d}E{lon:03d}"
        dosya = HAM / f"g-{ad}.npy"
        if not dosya.exists():
            a = np.zeros((4, 1, 1), np.uint16)
            try:
                with rasterio.open(f"{KOVA}/N{lat:02d}/ESA_WorldCover_10m_2021_v200_{ad}_S2RGBNIR.tif") as d:
                    a = d.read(out_shape=(4, 750, 750))
            except rasterio.errors.RasterioIOError as e:
                if "404" not in str(e) and "does not exist" not in str(e):
                    raise
            np.save(dosya, a)
        return lat, lon, np.load(dosya)

    def derinlik(k):
        dosya = HAM / f"6-{k[0]}-{k[1]}.png"
        if not dosya.exists():
            urllib.request.urlretrieve(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/6/{k[0]}/{k[1]}.png", dosya)
        r = np.asarray(Image.open(dosya).convert("RGB")).astype(np.float32)
        return k, r[..., 0] * 256 + r[..., 1] + r[..., 2] / 256 - 32768

    w, h = (GX[1] - GX[0]) * 2 * N, (GY[1] - GY[0]) * 2 * N
    px = 2 * CEVRE / (N * 2**7)
    hedef = from_origin(-CEVRE + GX[0] * 2 * N * px, CEVRE - GY[0] * 2 * N * px, px, px)
    t = np.zeros((4, h, w), np.uint16)
    with ThreadPoolExecutor(16) as e:
        for lat, lon, a in e.map(kare, [(lat, lon) for lat in range(26, 53) for lon in range(11, 57)]):
            if a.shape[1] == 1:
                continue
            b = np.zeros_like(t)
            reproject(a, b, src_transform=from_origin(lon, lat + 1, 1 / 750, 1 / 750), src_crs="EPSG:4326", src_nodata=0,
                      dst_transform=hedef, dst_crs="EPSG:3857", dst_nodata=0, resampling=Resampling.average)
            np.maximum(t, b, out=t)
        y = np.zeros((h // 2, w // 2), np.float32)
        for (i, j), k in e.map(derinlik, [(i, j) for i in range(*GX) for j in range(*GY)]):
            y[(j - GY[0]) * N:(j - GY[0] + 1) * N, (i - GX[0]) * N:(i - GX[0] + 1) * N] = k
    y = Image.fromarray(y)
    kiyida = np.asarray(y.filter(ImageFilter.MinFilter(3)).resize((w, h), Image.NEAREST))
    return Image.fromarray((renk(t.transpose(1, 2, 0), np.asarray(y.resize((w, h), Image.BILINEAR)), kiyida) * 255 + 0.5).astype(np.uint8))


def yukseklik(x, y):
    """arazi/8-x-y.gz (arazi-yap.js'in biçimi), metre"""
    b = np.frombuffer(gzip.decompress((BURASI / f"arazi/8-{x}-{y}.gz").read_bytes()), np.uint8).astype(np.int32)
    z = (b[:N * N] | b[N * N:] << 8).reshape(N, N)
    f = (z >> 1) ^ -(z & 1)
    return f.cumsum(0).cumsum(1) * 10.0


def renk(k, h, kiyida):
    """k: Sentinel-2 yansıması, h: yükseklik (metre), kiyida: yakın çevredeki en düşük yükseklik. Aynı boydadırlar."""
    v = np.clip(k[..., :3] / 10000 / 0.31, 0, 1) ** 0.76
    gri = v.mean(-1, keepdims=True)
    v = np.clip(gri + (v - gri) * 1.2, 0, 1)
    d = np.clip(-h / 1000, 0, 2.4)[..., None]
    sig, orta, derin = (np.array(c) / 255 for c in [(58, 116, 134), (22, 68, 96), (10, 37, 62)])
    deniz = np.where(d < 0.25, sig + (orta - sig) * (d / 0.25), orta + (derin - orta) * np.clip((d - 0.25) / 1.9, 0, 1))
    yesil, kizil = k[..., 1].astype(np.float32), k[..., 3].astype(np.float32)
    bos = k[..., 0] == 0
    # Yükseklik verisi kıyıda bir iki örnek kayıktır: su, denize yakınsa deniz sayılır.
    su = bos | ((yesil > kizil) & (kiyida <= 0))
    return np.where(su[..., None], deniz, v)


def kaydet(ad, kare):
    kare.save(BURASI / f"goruntu/{ad}.webp", quality=58, method=6)


def main():
    tuval = np.memmap(HAM / "tuval.u16", np.uint16, "w+", shape=(H, W, 4))
    kareler = [(lat, lon) for lat in range(31, 46) for lon in range(22, 48)]
    with ThreadPoolExecutor(12) as e:
        list(e.map(lambda k: oku(tuval, *k), kareler))
    print("indi", flush=True)

    klasor = BURASI / "goruntu"
    shutil.rmtree(klasor, ignore_errors=True)
    klasor.mkdir()
    # 10. düzey: Türkiye sınırına yakın karolar
    maske = Image.new("L", (W // 64, H // 64))
    for u in json.loads((BURASI / "harita.json").read_text())["il"]:
        for h in u["h"]:
            i, j = pikselde(np.array(h[::2]), np.array(h[1::2]))
            ImageDraw.Draw(maske).polygon(list(zip(i / 64, j / 64)), fill=255)
    yakin = np.asarray(maske.filter(ImageFilter.MaxFilter(9))).reshape(H // 256, 4, W // 256, 4).max((1, 3)) > 0

    # Hangi 10. düzey karolarının bulunduğu; sayfa olmayanı istemez
    satir = ["".join("01"[int(v)] for v in s) for s in yakin]
    (klasor / "var.json").write_text(json.dumps({"x": X[0], "y": Y[0], "satir": satir}))

    def parca(k):
        """8. düzeyin bir karosu: 4x4 tane 10. düzey karosu. Döner: 9. düzey boyunda görüntü"""
        x, y = k
        # Kenarda da düzgün ara değer için komşularla birlikte büyütülür
        t = np.zeros((N + 2, N + 2), np.float32)
        t[1:-1, 1:-1] = yukseklik(x, y)
        t[0], t[-1] = t[1], t[-2]
        t[:, 0], t[:, -1] = t[:, 1], t[:, -2]
        h = np.asarray(Image.fromarray(t).resize((4 * N, 4 * N), Image.BILINEAR, box=(1, 1, N + 1, N + 1)))
        i0, j0 = (x * 4 - X[0]) * N, (y * 4 - Y[0]) * N
        enaz = Image.fromarray(t).filter(ImageFilter.MinFilter(7)).resize((4 * N, 4 * N), Image.NEAREST, box=(1, 1, N + 1, N + 1))
        g = Image.fromarray((renk(np.asarray(tuval[j0:j0 + 4 * N, i0:i0 + 4 * N]), h, np.asarray(enaz)) * 255 + 0.5).astype(np.uint8))
        for b in range(4):
            for a in range(4):
                if yakin[j0 // N + b, i0 // N + a]:
                    kaydet(f"10-{x * 4 + a}-{y * 4 + b}", g.crop((a * N, b * N, (a + 1) * N, (b + 1) * N)))
        return k, g.resize((2 * N, 2 * N), Image.BOX)

    dokuz = Image.new("RGB", (W // 2, H // 2))
    with ThreadPoolExecutor(4) as e:
        for (x, y), g in e.map(parca, [(x, y) for x in range(X[0] // 4, X[1] // 4) for y in range(Y[0] // 4, Y[1] // 4)]):
            dokuz.paste(g, ((x - X[0] // 4) * 2 * N, (y - Y[0] // 4) * 2 * N))
    def bol(z, t, x0, y0):
        for y in range(t.height // N):
            for x in range(t.width // N):
                kaydet(f"{z}-{x0 + x}-{y0 + y}", t.crop((x * N, y * N, (x + 1) * N, (y + 1) * N)))

    def yarila(t):
        return t.resize((t.width // 2, t.height // 2), Image.BOX)

    bol(9, dokuz, X[0] // 2, Y[0] // 2)
    sekiz = yarila(dokuz)
    bol(8, sekiz, X[0] // 4, Y[0] // 4)
    # 7. düzeyden sonra geniş alan; ortasına ayrıntılı görüntünün küçültülmüşü oturur
    t = genis()
    t.paste(yarila(sekiz), ((X[0] // 8 - GX[0] * 2) * N, (Y[0] // 8 - GY[0] * 2) * N))
    bol(7, t, GX[0] * 2, GY[0] * 2)
    t = yarila(t)
    bol(6, t, *(GX[0], GY[0]))
    # 5. düzeyde tek sayılı kenar yarım karo kalır
    k = Image.new("RGB", (t.width + 2 * N, t.height + 2 * N), (22, 68, 96))
    k.paste(t, (GX[0] % 2 * N, GY[0] % 2 * N))
    bol(5, yarila(k), GX[0] // 2, GY[0] // 2)
    boy = sum(d.stat().st_size for d in klasor.iterdir())
    print(f"{boy / 1e6:.1f} MB, {len(list(klasor.iterdir()))} karo")


main()
