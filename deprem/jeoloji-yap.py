"""Yüzey jeolojisi ve yer kabuğu verisini yeniden üretir: python3 deprem/jeoloji-yap.py <ham klasör>   (pyshp, pyproj, pillow, numpy gerekir)

Ham klasörde bulunması gerekenler:
  IGME5000 (BGR, 1:5.000.000; GeoNutzV: kaynak gösterilerek serbest): download.bgr.de/bgr/Geologie/IGME5000/shp/IGME5000.zip, açılmış
  crust1.bnds (CRUST1.0; Laske, Masters, Ma ve Pasyanos, 2013)
Çıktı:
  jeoloji.gz    birim numaraları, u16; önce düşük baytlar, sonra yüksekler. Mercator düzleminde ADIM derecelik gözler
  jeoloji.json  birimler [kayaç grubu, yaş (milyon yıl), ad] ve kabuk katmanlarının derinlikleri
"""
import gzip
import json
import math
import re
import sys
from pathlib import Path

import numpy as np
import pyproj
import shapefile
from PIL import Image, ImageDraw

BURASI = Path(__file__).parent
HAM = Path(sys.argv[1])
ADIM = 0.0125
BATI, GUNEY, DOGU, KUZEY = 22.6, 32.1, 47.7, 45.0

YAS = {
    "Quaternary": "Kuvaterner", "Pleistocene": "Pleyistosen", "Pliocene": "Pliyosen", "Miocene": "Miyosen", "Neogene": "Neojen",
    "Oligocene": "Oligosen", "Eocene": "Eosen", "Palaeocene": "Paleosen", "Palaeogene": "Paleojen", "Cenozoic": "Senozoyik",
    "Cretaceous": "Kretase", "Jurassic": "Jura", "Triassic": "Triyas", "Mesozoic": "Mezozoyik", "Permian": "Permiyen",
    "Carboniferous": "Karbonifer", "Devonian": "Devoniyen", "Silurian": "Silüriyen", "Ordovician": "Ordovisiyen",
    "Cambrian": "Kambriyen", "Palaeozoic": "Paleozoyik", "Precambrian": "Prekambriyen", "Proterozoic": "Proterozoyik",
    "Archaean": "Arkeen", "Archean": "Arkeen", "Paleocene": "Paleosen", "Holocene": "Holosen",
    "Phanerozoic": "Fanerozoyik", "Cadomian": "Kadomiyen", "Variscan": "Varisken", "Alpine": "Alpin", "undifferentiated": "", "Early": "Erken", "Middle": "Orta", "Late": "Geç", "Lower": "Alt", "Upper": "Üst",
}
# İngilizce ad: (grup, Türkçe ad). 1 gevşek tortul, 2 kırıntılı, 3 karbonat, 4 volkanik, 5 granit türü, 6 ofiyolit türü, 7 metamorfik
KAYAC = {
    "clay": (1, "kil"), "sand": (1, "kum"), "gravel": (1, "çakıl"), "silt": (1, "silt"), "mud": (1, "çamur"), "marl": (1, "marn"),
    "coal": (1, "kömür"), "rock salt": (1, "kaya tuzu"), "bauxite": (3, "boksit"), "chert": (2, "çört"), "mudstone": (2, "çamurtaşı"),
    "evaporites": (1, "evaporit"), "gypsum": (1, "jips"),
    "sandstone": (2, "kumtaşı"), "conglomerate": (2, "çakıltaşı"), "siltstone": (2, "silttaşı"), "claystone": (2, "kiltaşı"),
    "marlstone": (2, "marn taşı"), "shale/slate": (2, "şeyl"), "siliclastics, consolidated": (2, "kırıntılı kayaç"),
    "limestone": (3, "kireçtaşı"), "chalk": (3, "tebeşir"), "carbonates": (3, "karbonat"), "dolomite/dolostone": (3, "dolomit"),
    "basalt group": (4, "bazalt"), "basalt": (4, "bazalt"), "andesite group": (4, "andezit"), "andesite": (4, "andezit"),
    "rhyolite": (4, "riyolit"), "rhyolite group": (4, "riyolit"), "rhyodacite": (4, "riyodasit"), "dacite": (4, "dasit"),
    "tuff group": (4, "tüf"), "tuffite group": (4, "tüfit"), "trachyte": (4, "trakit"), "phonolite": (4, "fonolit"),
    "volcano-sediments": (4, "volkanik tortul"), "basalt agglomerate": (4, "bazalt aglomerası"), "tephrite group": (4, "tefrit"),
    "latite": (4, "latit"), "andesite agglomerate": (4, "andezit aglomerası"), "basalt tuffite": (4, "bazalt tüfiti"), "andesite tuffite": (4, "andezit tüfiti"),
    "tholeiitic basalt": (4, "toleyitik bazalt"), "alkali basalt": (4, "alkali bazalt"), "andesite tuff": (4, "andezit tüfü"),
    "rhyolite tuffite": (4, "riyolit tüfiti"), "volcanic alkaline group": (4, "alkali volkanik kayaç"),
    "syenite": (5, "siyenit"), "alkali syenite": (5, "alkali siyenit"), "tonalite": (5, "tonalit"), "plutonic alkaline group": (5, "alkali plütonik kayaç"),
    "granite group": (5, "granit"), "granite": (5, "granit"), "granodiorite": (5, "granodiyorit"), "alkali granite": (5, "alkali granit"),
    "granodiorite-diorite group": (5, "granodiyorit"), "diorite": (5, "diyorit"), "monzodiorite": (5, "monzodiyorit"),
    "plutonic ultramafic group": (6, "ultramafik kayaç"), "volcanic ultramafic group": (6, "ultramafik volkanik kayaç"), "gabbro": (6, "gabro"),
    "gabbro group": (6, "gabro"), "peridotite": (6, "peridotit"), "serpentinite": (6, "serpantinit"),
    "greenschist": (7, "yeşilşist"), "gneiss": (7, "gnays"), "marble": (7, "mermer"), "schist group": (7, "şist"), "mica schist": (7, "mikaşist"),
    "quartzite": (7, "kuvarsit"), "amphibolite": (7, "amfibolit"), "phyllite": (7, "fillit"), "blueschist": (7, "mavişist"),
    "meta-volcanic rock group": (7, "metavolkanik kayaç"), "meta-granite": (7, "metagranit"), "meta-sediment group": (7, "metatortul kayaç"),
    "meta-carbonate": (7, "metakarbonat"), "meta-limestone": (7, "metakireçtaşı"), "meta-gabbro": (7, "metagabro"),
    "meta-conglomerate": (7, "metaçakıltaşı"), "meta-peridotite": (7, "metaperidotit"), "meta-tuff group": (7, "metatüf"), "migmatite/anatexite": (7, "migmatit"),
}
GRUP = {4: "volkanik kayaç", 5: "granit türü kayaç", 6: "ofiyolit", 7: "metamorfik kayaç", 8: "kayaçlar", 1: "tortullar"}


def yas_adi(ad):
    if not ad or ad == "undifferentiated":
        return ""
    uc = []
    for a in re.sub(r" I+\b", "", ad).split(" - "):
        uc.append(" ".join(YAS[s] for s in a.split()))
    return "-".join(dict.fromkeys(u.strip() for u in uc if u.strip()))


def birim(k):
    """Haritadaki bir alanın kaydından [grup, yaş, ad]"""
    adlar = [k[a] for a in ("Portr_Petr", "Portr_Pe_1", "Portr_Pe_2", "Portr_Pe_3") if k[a] and k[a] != "undifferentiated"]
    kaya = [KAYAC[a] for a in adlar]
    if k["Portr_IceO"]:
        grup = 6
    elif k["Portr_IGNE"]:
        grup = 5 if "plutonite" in k["Portr_IGNE"] else 4
    elif k["Portr_META"]:
        grup = 7
    else:
        # Haritanın kayacını ayırmadığı Neojen ve daha genç alanlar gevşek tortul gibi çizilir
        grup = kaya[0][0] if kaya else 1 if yas_adi(k["AgeName"]) and k["AgeOldest"] < 24 else 8
    metin = []
    if grup == 6 and k["Portr_IceO"]:
        metin.append("ofiyolit")
    for _, ad in kaya:
        if ad not in metin and len(metin) < 3:
            metin.append(ad)
    if not metin and "flysch" in k["genElement"]:
        metin.append("filiş")
    kayac = ", ".join(metin) or GRUP.get(grup, "")
    yasi = yas_adi(k["AgeName"])
    orta = (min(k["AgeOldest"], 1000) + max(k["AgeNewest"], 0)) / 2 if yasi else 0
    return grup, round(orta), f"{yasi} yaşlı {kayac}" if yasi else kayac if metin else ""


def merkator(lat):
    return -math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def yuzey():
    y0, y1 = merkator(KUZEY), merkator(GUNEY)
    w, h = round((DOGU - BATI) / ADIM), round((y1 - y0) / ADIM)
    r = shapefile.Reader(str(HAM / "europe/data/IGME5000_europeEPSG3034shp_geology_poly_v01"))
    coz = pyproj.Transformer.from_crs(3034, 4326, always_xy=True)
    ters = pyproj.Transformer.from_crs(4326, 3034, always_xy=True)
    kose = [ters.transform(a, b) for a in np.linspace(BATI, DOGU, 9) for b in (GUNEY, KUZEY)]
    kutu = [min(k[0] for k in kose), min(k[1] for k in kose), max(k[0] for k in kose), max(k[1] for k in kose)]
    birimler, sira = [[0, 0, ""]], {}
    t = Image.new("I;16", (w, h))
    ciz = ImageDraw.Draw(t)
    for q in r.iterShapeRecords(bbox=kutu):
        k = {a: ("" if v is None else v) for a, v in q.record.as_dict().items()}
        if k["Portr_MARI"]:
            b = (1, 5, "deniz tabanı tortulları")   # harita burada tortulun altındaki kabuğu gösterir
        else:
            b = birim(k)
        no = sira.setdefault(b, len(birimler))
        if no == len(birimler):
            birimler.append(list(b))
        p = np.array(q.shape.points)
        lon, lat = coz.transform(p[:, 0], p[:, 1])
        x = (np.array(lon) - BATI) / ADIM
        y = (-np.degrees(np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))) - y0) / ADIM
        uc = list(q.shape.parts) + [len(p)]
        # Dış halka saat yönündedir; delikler kendi alanlarıyla ayrıca dolar, bu yüzden atlanır
        for a, b2 in zip(uc, uc[1:]):
            s = p[a:b2]
            if np.sum(s[:-1, 0] * s[1:, 1] - s[1:, 0] * s[:-1, 1]) < 0:
                sekiller.append((abs(np.sum(s[:-1, 0] * s[1:, 1] - s[1:, 0] * s[:-1, 1])), no, list(zip(x[a:b2], y[a:b2]))))
    # Büyükten küçüğe: içteki küçük alan dıştakinin üstüne gelir
    for _, no, n in sorted(sekiller, key=lambda s: -s[0]):
        ciz.polygon(n, fill=no)
    v = np.asarray(t).astype(np.uint16)
    veri = np.concatenate([(v & 255).astype(np.uint8).ravel(), (v >> 8).astype(np.uint8).ravel()])
    (BURASI / "jeoloji.gz").write_bytes(gzip.compress(veri.tobytes(), 9, mtime=0))
    return {"x0": BATI, "y0": y0, "adim": ADIM, "w": w, "h": h, "birimler": birimler}


def kabuk():
    """CRUST1.0'dan bir derecelik gözlerin [tortul, üst, orta, alt] kabuk tabanları; yüzeyden ya da deniz düzeyinden km"""
    b = np.loadtxt(HAM / "crust1.bnds").reshape(180, 360, 9)
    lat = range(int(KUZEY) + 1, int(GUNEY) - 2, -1)      # gözün güney kenarı
    lon = range(int(BATI) - 1, int(DOGU) + 2)            # gözün batı kenarı
    d = [[[round(float(g[0] - g[i]), 1) for i in (5, 6, 7, 8)] for g in (b[89 - a, o + 180] for o in lon)] for a in lat]
    return {"lat": lat[0] + 0.5, "lon": lon[0] + 0.5, "w": len(lon), "h": len(lat), "taban": d}


sekiller = []
veri = {"yuzey": yuzey(), "kabuk": kabuk()}
(BURASI / "jeoloji.json").write_text(json.dumps(veri, ensure_ascii=False, separators=(",", ":")))
print(len(veri["yuzey"]["birimler"]), "birim")
