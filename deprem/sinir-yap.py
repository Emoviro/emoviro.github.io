# Haritada çizilen ince il ve ülke sınırlarını hazırlar: sinir.json
# Kullanım: python3 sinir-yap.py <ne_10m_admin_1_states_provinces.geojson>
# Kaynak: Natural Earth 1:10m (kamu malı). Depremin ilini bulan harita.json ayrı kalır, arşiv ona göre hazırlanmıştır.
import json
import sys
from collections import defaultdict
from pathlib import Path

BURASI = Path(__file__).parent
KUTU = (16, 26, 53, 50)
# Sadeleştirme payı, derece: Türkiye'ye değen çizgiler ve kalanlar
INCE, KABA = 0.0015, 0.015


def halkalar(g):
    cok = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    for parca in cok:
        for h in parca:
            n = []
            for x, y in h:
                q = (round(x, 3), round(y, 3))
                if not n or n[-1] != q:
                    n.append(q)
            if n[0] == n[-1]:
                n.pop()
            if len(n) > 2:
                yield n


def kenarlar(h):
    return [(h[i], h[(i + 1) % len(h)]) for i in range(len(h))]


def birlestir(parcalar):
    """İçte kalan ortak kenarları atar, kalan yönlü kenarları halkalara dizer."""
    var = set()
    for h in parcalar:
        for a, b in kenarlar(h):
            if (b, a) in var:
                var.remove((b, a))
            else:
                var.add((a, b))
    cikis = defaultdict(list)
    for a, b in var:
        cikis[a].append(b)
    sonuc = []
    while cikis:
        bas = next(iter(cikis))
        h, n = [], bas
        while n in cikis:
            h.append(n)
            s = cikis[n].pop()
            if not cikis[n]:
                del cikis[n]
            n = s
        if len(h) > 2:
            sonuc.append(h)
    return sonuc


def sade(p, pay):
    """Douglas-Peucker"""
    kal = {0, len(p) - 1}
    yigin = [(0, len(p) - 1)]
    while yigin:
        i, j = yigin.pop()
        (ax, ay), (bx, by) = p[i], p[j]
        dx, dy = bx - ax, by - ay
        u = dx * dx + dy * dy
        en, enk = pay, None
        for k in range(i + 1, j):
            x, y = p[k][0] - ax, p[k][1] - ay
            o = max(0, min(1, (x * dx + y * dy) / u)) if u else 0
            d = ((x - o * dx) ** 2 + (y - o * dy) ** 2) ** 0.5
            if d > en:
                en, enk = d, k
        if enk:
            kal.add(enk)
            yigin += [(i, enk), (enk, j)]
    return [p[k] for k in sorted(kal)]


def ana(kaynak):
    eski = json.loads((BURASI / "harita.json").read_text())
    iller, ulkeler = [], defaultdict(list)
    for f in json.loads(Path(kaynak).read_text())["features"]:
        if not f["geometry"]:
            continue
        hs = list(halkalar(f["geometry"]))
        if f["properties"]["adm0_a3"] == "TUR":
            iller.append(hs)
            continue
        hs = [h for h in hs if max(x for x, _ in h) > KUTU[0] and min(x for x, _ in h) < KUTU[2]
              and max(y for _, y in h) > KUTU[1] and min(y for _, y in h) < KUTU[3]]
        ulkeler[f["properties"]["adm0_a3"]] += hs

    # harita.json ile aynı sıra: her il, orta noktası en yakın olan eski ille eşlenir.
    def orta(h):
        return sum(x for x, _ in h) / len(h), sum(y for _, y in h) / len(h)

    def kutu(hs):
        return min(x for h in hs for x, _ in h), min(y for h in hs for _, y in h), max(x for h in hs for x, _ in h), max(y for h in hs for _, y in h)
    sirali, kalan = [], list(range(len(iller)))
    for u in eski["il"]:
        k = kutu([list(zip(h[::2], h[1::2])) for h in u["h"]])
        no = min(kalan, key=lambda i: sum(abs(a - b) for a, b in zip(k, kutu(iller[i]))))
        assert sum(abs(a - b) for a, b in zip(k, kutu(iller[no]))) < 0.2, u["ad"]
        kalan.remove(no)
        sirali.append(iller[no])
    assert not kalan

    gruplar = sirali + [birlestir(h) for h in ulkeler.values()]
    komsu = defaultdict(set)
    turkiye = set()
    for i, g in enumerate(gruplar):
        for h in g:
            for a, b in kenarlar(h):
                komsu[a].add(b)
                komsu[b].add(a)
            if i < len(sirali):
                turkiye.update(h)
    dugum = {n for n, k in komsu.items() if len(k) != 2}

    # Ortak kenarlar iki yanda da aynı sadeleşsin diye çizgi düğümden düğüme, hep aynı yönde işlenir.
    def halka(h):
        bas = next((i for i, n in enumerate(h) if n in dugum), None)
        if bas is None:
            bas = h.index(min(h))
        h = h[bas:] + h[:bas] + [h[bas]]
        durak = [i for i, n in enumerate(h) if n in dugum or i in (0, len(h) - 1)]
        cikti = []
        for i, j in zip(durak, durak[1:]):
            p = h[i:j + 1]
            ters = p[-1] < p[0] or (p[-1] == p[0] and p[-2] < p[1])
            p = p[::-1] if ters else p
            if p[0] == p[-1]:
                uzak = max(range(len(p)), key=lambda k: (p[k][0] - p[0][0]) ** 2 + (p[k][1] - p[0][1]) ** 2)
                pay = INCE if turkiye.intersection(p) else KABA
                p = sade(p[:uzak + 1], pay)[:-1] + sade(p[uzak:], pay)
            else:
                p = sade(p, INCE if p[len(p) // 2] in turkiye else KABA)
            cikti += (p[::-1] if ters else p)[:-1]
        return cikti

    def yaz(gs):
        return [[[v for n in h for v in n] for h in map(halka, g) if len(h) > 2] for g in gs]
    n = len(sirali)
    cikti = {"il": yaz(gruplar[:n]), "ulke": [h for g in yaz(gruplar[n:]) for h in g]}
    (BURASI / "sinir.json").write_text(json.dumps(cikti, separators=(",", ":")))
    print("il", sum(len(h) // 2 for g in cikti["il"] for h in g), "ülke", sum(len(h) // 2 for h in cikti["ulke"]))


ana(sys.argv[1])
