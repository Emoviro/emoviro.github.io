"""Evren haritasının veri dosyalarını üretir: python3 evren/veri-yap.py <klasör>

Klasörde şunlar beklenir (indirme adresleri veri/KAYNAKLAR.txt içinde):
  hip_gaia3/      Stellarium 25.4 yıldız kataloğu (Hipparcos + Gaia DR3)
  catalog.dat     Stellarium 25.4 derin gökyüzü kataloğu
  desi/*.npy      DESI DR1 LSS katalogları: her satırda RA, Dec, z
  ilc.fits        WMAP 9 yıllık ILC haritası
Bütün konumlar galaktik eksenlerdedir: x galaksi merkezine, z galaksinin kuzey kutbuna.
"""
import gzip, json, struct, sys
from pathlib import Path
import healpy as hp
import numpy as np
from PIL import Image
from scipy.integrate import cumulative_trapezoid
from scipy.spatial import cKDTree

G = Path(sys.argv[1])
C = Path(__file__).parent / "veri"
rng = np.random.default_rng(7)
# J2000 ekvator -> galaktik
M = np.array([[-0.0548755604, -0.8734370902, -0.4838350155],
              [0.4941094279, -0.4448296300, 0.7469822445],
              [-0.8676661490, -0.1980763734, 0.4559837762]])


def yon(ra, dec):
    return np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1) @ M.T


# Eşlik eden uzaklık (Mpc), düz ΛCDM, Planck 2018: H0 = 67.66, Ωm = 0.3111
_z = np.linspace(0, 8, 80001)
_d = cumulative_trapezoid(299792.458 / 67.66 / np.sqrt(0.3111 * (1 + _z) ** 3 + 0.6889), _z, initial=0)
uzaklik = lambda z: np.interp(z, _z, _d)


# ---------- Yıldızlar ----------
def yildizlar():
    tur = np.dtype([("id", "<i8"), ("x", "<i4", 3), ("dx", "<i4", 3), ("bv", "<i2"), ("mag", "<i2"),
                    ("plx", "<u2"), ("hata", "<u2"), ("rv", "<i2"), ("sp", "<u2"), ("ot", "u1"), ("hip", "u1", 3)])
    hepsi = []
    for f in sorted((G / "hip_gaia3").glob("stars_[0-3]_*.cat")):
        b = f.read_bytes()
        bolge = 20 * 4 ** struct.unpack_from("<I", b, 16)[0] + 1
        n = int(np.frombuffer(b, "<u4", bolge, 28).sum())
        hepsi.append(np.frombuffer(b, tur, n, 28 + 4 * bolge))
    s = np.concatenate(hepsi)
    toplam = len(s)
    plx, hata = s["plx"] * 0.02, s["hata"] * 0.01  # mas
    iyi = (plx > 0) & (hata < plx * 0.25)  # uzaklığı %25'ten kötü bilinen yıldız konmaz
    s, plx = s[iyi], plx[iyi]
    i = np.argsort(s["mag"], kind="stable")
    s, plx = s[i], plx[i]
    u = (s["x"] / 2e9) @ M.T
    # Sekiz yüzlüye açılmış yön (2x16 bit)
    p = u[:, :2] / np.abs(u).sum(1, keepdims=True)
    k = u[:, 2] < 0
    p[k] = (1 - np.abs(p[k][:, ::-1])) * np.where(p[k] >= 0, 1, -1)
    t = np.zeros(len(s), np.dtype([("p", "<i2", 2), ("d", "<u2"), ("m", "u1"), ("r", "u1")]))
    t["p"] = np.round(p * 32767)
    t["d"] = np.clip(np.round((np.log2(1000 / plx) + 1) * 4000), 0, 65535)  # log2(pc)
    t["m"] = np.clip(np.round((s["mag"] / 1000 + 2) * 20), 0, 255)
    t["r"] = np.clip(np.round((s["bv"] / 1000 + 0.4) / 2.6 * 255), 0, 255)
    (C / "yildiz1.bin").write_bytes(t[:90000].tobytes())
    (C / "yildiz2.bin").write_bytes(t[90000:].tobytes())
    h = s["hip"].astype(int)
    hip = (h[:, 0] | h[:, 1] << 8 | h[:, 2] << 16) >> 5
    print("yıldız", toplam, "->", len(s))
    sira = {}
    for j, v in enumerate(hip):  # çift yıldızda aynı numara iki kez geçer, parlak olan kalır
        if v:
            sira.setdefault(int(v), j)
    return sira, len(s)


# ---------- Stellarium derin gökyüzü kataloğu ----------
def dso_oku():
    b, p, R = gzip.decompress((G / "catalog.dat").read_bytes()), 0, []

    def al(f, n):
        nonlocal p
        v = struct.unpack_from(f, b, p)
        p += n
        return v

    def yazi():
        nonlocal p
        n = al(">I", 4)[0]
        if n == 0xFFFFFFFF:
            return ""
        p += n
        return b[p - n:p].decode("utf-16-be")

    yazi(), yazi()
    while p < len(b):
        i, ra, dec, B, V, tur = al(">IddddI", 40)
        mt = yazi()
        a, k, pa, z, _, px, _, d, _ = al(">ddIdddddd", 68)
        ngc, ic, m = al(">14I", 56)[:3]
        yazi(), al(">2I", 8)
        for _ in range(7):
            yazi()
        al(">5I", 20)
        R.append((i, ra, dec, V if V < 90 else B, tur, mt, a, k, pa, z, d, ngc, ic, m))
    return R


GALAKSI = {0, 1, 2, 3, 4, 29}


def galaksiler():
    R = dso_oku()
    g = [r for r in R if r[4] in GALAKSI]
    ra, dec, mag, a, b, pa, z, d = (np.array([r[i] for r in g], float) for i in (1, 2, 3, 6, 7, 8, 9, 10))
    zu = np.where((z > 0) & (z < 8), uzaklik(np.clip(z, 0, 8)), 0)
    # Yakında ölçülmüş uzaklık, uzakta kırmızıya kayma daha güvenilir
    mpc = np.where((d > 0) & ((zu < 60) | (zu == 0)), d / 1000, zu)
    # Küçük Macellan Bulutu katalogda 2,15 Mpc; ölçülen uzaklığı 62,4 kpc (Graczyk ve ark. 2020)
    mpc = np.where((np.abs(mpc - 2.153) < 0.01) & (np.degrees(a) > 4), 0.0624, mpc)
    # Kırmızıya kayması ölçülmemiş (99) adsız galaksilerin hepsine katalogda 36 Mpc dolayı
    # yazılmış; gerçek uzaklık olmadığı için bunlar atılır
    adli = np.array([bool(r[11] or r[12] or r[13]) for r in g])
    iyi = (mpc > 0.01) & (mpc < 4000) & ((z < 8) | adli) & ~((z > 8) & (np.abs(mpc - 36) < 2))
    g = [r for r, k in zip(g, iyi) if k]
    ra, dec, mag, a, b, pa, mpc = (q[iyi] for q in (ra, dec, mag, a, b, pa, mpc))
    # Samanyolu'nun uydularını da içerir. Çap: açısal boy x uzaklık (kpc)
    cap = np.where(a > 0, np.radians(a) * mpc * 1000, 0)
    cap = np.where((cap > 0.3) & (cap < 250), cap, 20 * 10 ** (rng.normal(0, 0.12, len(cap))))
    # Diskin dikmesi: eksen oranından eğim, konum açısından yön
    u0 = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1)
    dogu = np.stack([-np.sin(ra), np.cos(ra), 0 * ra], 1)
    kuzey = np.cross(u0, dogu)
    q = np.where((a > 0) & (b > 0), np.clip(b / np.maximum(a, 1e-9), 0.12, 1), rng.uniform(0.2, 1, len(a)))
    ci = np.sqrt((q ** 2 - 0.0144) / (1 - 0.0144))
    t = np.radians(pa)
    buyuk = np.cos(t)[:, None] * kuzey + np.sin(t)[:, None] * dogu
    n = (np.cross(u0, buyuk) * np.sqrt(1 - ci ** 2)[:, None] + u0 * ci[:, None]) @ M.T
    konum = (u0 @ M.T) * mpc[:, None]
    # Biçim: 0 sarmal, 1 eliptik/merceksi, 2 düzensiz
    def bicim(mt):
        m = mt.strip().upper()
        if m.startswith("E") or m.startswith("S0") or m.startswith("CD") or m.startswith("SA0") or m.startswith("SB0") or m.startswith("SAB0"):
            return 1
        return 2 if m.startswith("I") or m.startswith("DI") or m.startswith("DSPH") else 0
    tip = np.array([bicim(r[5]) for r in g])
    # Görünen parlaklıktan saltık parlaklık
    M_ = np.where(mag < 30, mag - 5 * np.log10(mpc * 1e5), -20.5)
    i = np.argsort(mpc)
    t = np.zeros(len(g), np.dtype([("x", "<f4", 3), ("n", "i1", 3), ("tip", "u1"), ("cap", "<u2"), ("M", "u1"), ("bos", "u1")]))
    t["x"], t["n"], t["tip"] = konum[i], np.round(n[i] * 127), tip[i]
    t["cap"] = np.clip(cap[i] * 200, 1, 65535)
    t["M"] = np.clip((-M_[i] - 8) * 16, 0, 255)
    (C / "galaksi.bin").write_bytes(t.tobytes())
    print("yakın galaksi", len(t))
    ad = {}
    for j, k in enumerate(i):
        r = g[k]
        for on, v in (("M", r[13]), ("NGC", r[11]), ("IC", r[12])):
            if v:
                ad.setdefault(f"{on}{v}", j)
    # Küresel kümeler: Samanyolu'nun çevresindeki gerçek hale
    kume = [r for r in R if r[4] == 7 and 0 < r[10] < 150]
    kk = yon(np.array([r[1] for r in kume]), np.array([r[2] for r in kume])) * np.array([r[10] for r in kume])[:, None]
    (C / "kume.bin").write_bytes(kk.astype("<f4").tobytes())
    print("küresel küme", len(kume))
    return u0, mpc, ad, R, len(t)


# ---------- DESI ----------
def desi(u0, mpc):
    tur = {"BGS_BRIGHT": (0, 430000), "LRG": (1, 260000), "ELG_LOPnotqso": (2, 170000), "QSO": (3, 140000)}
    agac = cKDTree(u0)
    X, K, toplam = [], [], 0
    for ad, (k, n) in tur.items():
        a = np.concatenate([np.load(G / "desi" / f"{ad}_{y}.npy") for y in ("NGC", "SGC")]).astype(float)
        toplam += len(a)
        a = a[rng.permutation(len(a))[: n + 20000]]
        e = np.stack([np.cos(np.radians(a[:, 1])) * np.cos(np.radians(a[:, 0])),
                      np.cos(np.radians(a[:, 1])) * np.sin(np.radians(a[:, 0])), np.sin(np.radians(a[:, 1]))], 1)
        if k == 0:  # yakın galaksi listesinde olanı ikinci kez koyma (10 yay saniyesi)
            s, _ = agac.query(e, distance_upper_bound=np.radians(10 / 3600))
            print("  iki listede de olan", int(np.isfinite(s).sum()))
            a, e = a[~np.isfinite(s)], e[~np.isfinite(s)]
        a, e = a[:n], e[:n]
        X.append((e @ M.T) * uzaklik(a[:, 2])[:, None])
        K.append(np.full(len(a), k))
    X, K = np.concatenate(X), np.concatenate(K)
    i = rng.permutation(len(X))
    X, K = X[i], K[i]
    # Konum 0.25 Mpc adımlarla 16 bit; en uzak kuasar yaklaşık 7000 Mpc
    t = np.zeros(len(X), np.dtype([("x", "<i2", 3), ("k", "<u2")]))
    t["x"], t["k"] = np.round(X * 4), K
    for j, p in enumerate(np.array_split(t, 4)):
        (C / f"desi{j + 1}.bin").write_bytes(p.tobytes())
    print("DESI", toplam, "->", len(t), "en uzak", np.linalg.norm(X, axis=1).max())
    return toplam, len(t)


# ---------- Kozmik mikrodalga arka plan ----------
def arka_plan():
    h = hp.read_map(G / "ilc.fits", field=0)
    W, H = 1536, 768
    b, l = np.meshgrid((0.5 - (np.arange(H) + 0.5) / H) * np.pi, (0.5 - (np.arange(W) + 0.5) / W) * 2 * np.pi, indexing="ij")
    v = hp.get_interp_val(h, np.pi / 2 - b, l)
    print("arka plan mK", v.std())
    Image.fromarray(np.clip(127.5 + v / 0.25 * 127.5, 0, 255).astype(np.uint8)).save(C / "arka-plan.webp", quality=80, method=6)


hip, ny = yildizlar()
u0, mpc, ad, R, ng = galaksiler()
dt, dn = desi(u0, mpc)
arka_plan()
HIP = [32349, 71683, 70890, 87937, 91262, 27989, 24436, 11767, 21421, 65474, 80763, 97649, 37826, 102098, 30438, 113368, 8102, 16537, 104214, 85927]
GAL = ["M31", "M33", "M87", "M81", "M82", "M51", "M101", "M104", "M83", "NGC5128", "NGC253", "NGC4889", "NGC1275", "NGC1365", "IC1101", "NGC3372"]
NEB = {"M42": 1, "M45": 1, "M1": 1, "M13": 1, "NGC3372": 1, "M16": 1, "M57": 1, "M8": 1, "NGC5139": 1, "NGC7293": 1}
neb = {}
for r in R:
    for on, v in (("M", r[13]), ("NGC", r[11])):
        if f"{on}{v}" in NEB and r[10] > 0:
            neb[f"{on}{v}"] = [round(float(q), 5) for q in yon(np.array([r[1]]), np.array([r[2]]))[0] * r[10]]
json.dump({"yildizSayisi": ny, "galaksiSayisi": ng, "desiToplam": dt, "desiSayisi": dn,
           "yildiz": {h: hip[h] for h in HIP if h in hip}, "galaksi": {g: ad[g] for g in GAL if g in ad}, "kume": neb},
          open(C / "adlar.json", "w"), indent=0)
print(json.load(open(C / "adlar.json")))
