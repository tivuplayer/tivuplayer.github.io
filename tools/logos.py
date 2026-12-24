# Copia i loghi dei canali di lista.m3u e altri.m3u nel ramo «epg», pronti per l'app:
#  - margini trasparenti tolti (il logo riempie il riquadro), lato massimo 192 px, formato WebP (file piccoli)
#  - per l'app nuova, una tessera 16:9 uguale per tutti (cartella tessere/, elenco tessere.json)
#  - per ogni logo si decide il fondo: i loghi chiari su sfondo trasparente (es. il «5» bianco di Canale 5) vanno su fondo scuro
# Uso: python3 tools/logos.py lista.m3u,altri.m3u out/   ->  out/logos/<nome>.webp  e  out/logos.json {url: [file, fondo_scuro]}
import io, json, re, sys, os, urllib.request, concurrent.futures as cf
from PIL import Image, ImageChops

src, out = sys.argv[1], sys.argv[2]
for d in ("logos", "tessere"): os.makedirs(os.path.join(out, d), exist_ok=True)
urls = sorted(set(re.findall(r'tvg-logo="(https?://[^"]+)"', "\n".join(open(f, encoding="utf-8").read() for f in src.split(",")))))

def name_of(u):
    n = re.sub(r"^https?://", "", u, flags=re.I)
    n = re.sub(r"[?#].*$", "", n)
    return re.sub(r"[^A-Za-z0-9.]+", "_", n)[-120:]

def lum(p):
    return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255

def prepare(data):
    im = Image.open(io.BytesIO(data)); im.load(); im = im.convert("RGBA")
    a = im.getchannel("A")
    transparent = a.getextrema()[0] < 128
    if transparent:
        box = a.point(lambda v: 255 if v >= 24 else 0).getbbox()
        if box:
            pad = max(2, int(max(box[2] - box[0], box[3] - box[1]) * 0.04))
            box = (max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad))
            im = im.crop(box)
    im.thumbnail((192, 192), Image.LANCZOS)
    small = im.copy(); small.thumbnail((64, 64))
    px = list(small.getdata()); solid = [p for p in px if p[3] >= 128]
    transp = 1 - len(solid) / max(1, len(px))
    light = sum(1 for p in solid if lum(p) > 0.82) / max(1, len(solid))
    dark_bg = 1 if (transparent and transp > 0.15 and light > 0.5) else 0
    buf = io.BytesIO(); im.save(buf, "WEBP", quality=86, method=6)
    return buf.getvalue(), dark_bg, tessera(im, transparent)

def tessera(im, trasparente, W=256, H=144):
    """Riquadro 16:9 uguale per tutti i canali: il fondo lo sceglie il logo (scuro sotto i loghi chiari, chiaro sotto
    quelli scuri, il suo stesso colore se il logo ha gia' un fondo), cosi' non si vede mai una scatola nella scatola."""
    im = im.convert("RGBA")
    bordo = [im.getpixel((x, y)) for x in range(im.width) for y in (0, im.height - 1)] + [im.getpixel((x, y)) for y in range(im.height) for x in (0, im.width - 1)]
    pieni = [p for p in bordo if p[3] >= 200]
    if len(pieni) > len(bordo) * 0.9:   # logo con il suo fondo: se il bordo e' di un colore solo, lo si continua
        med = tuple(sorted(p[i] for p in pieni)[len(pieni) // 2] for i in range(3))
        uguali = sum(1 for p in pieni if max(abs(p[i] - med[i]) for i in range(3)) < 26) / len(pieni)
        fondo = med if uguali > 0.6 else (30, 26, 23); margine = 0.1 if uguali > 0.6 else 0.0
        if uguali > 0.6:   # via il margine del file, altrimenti il marchio resta piccolo in mezzo
            diverso = ImageChops.difference(im.convert("RGB"), Image.new("RGB", im.size, med)).convert("L").point(lambda v: 255 if v > 24 else 0).getbbox()
            if diverso and diverso[2] - diverso[0] > 12 and diverso[3] - diverso[1] > 8: im = im.crop(diverso)
    else:
        solidi = [p for p in im.resize((48, max(1, int(48 * im.height / im.width)))).getdata() if p[3] >= 128] or [(255, 255, 255, 255)]
        l = [lum(p) for p in solidi]; chiari = sum(1 for v in l if v > 0.75) / len(l); scuri = sum(1 for v in l if v < 0.3) / len(l)
        fondo = (30, 26, 23) if (chiari > 0.25 and chiari >= scuri) or (chiari > 0.1 and scuri < 0.06) else (246, 243, 238); margine = 0.12
    t = Image.new("RGBA", (W, H), fondo + (255,)); mw, mh = int(W * (1 - margine)), int(H * (1 - 2 * margine)); k = min(mw / im.width, mh / im.height)
    r = im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS); t.paste(r, ((W - r.width) // 2, (H - r.height) // 2), r)
    b = io.BytesIO(); t.convert("RGB").save(b, "WEBP", quality=84, method=6); return b.getvalue()

def get(u):
    try:
        req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (TivuPlayer logos)"})
        data = urllib.request.urlopen(req, timeout=20).read()
        if len(data) > 3_000_000: return u, None, "troppo grande"
        return u, prepare(data), None
    except Exception as e:
        return u, None, str(e)[:80]

res, tess, tot = {}, {}, 0
with cf.ThreadPoolExecutor(8) as ex:
    for u, got, err in ex.map(get, urls):
        if not got: print("no ", u, err); continue
        webp, dark, tes = got; n = name_of(u) + ".webp"
        open(os.path.join(out, "tessere", n), "wb").write(tes); tess[u] = n
        open(os.path.join(out, "logos", n), "wb").write(webp); tot += len(webp)
        res[u] = [n, dark]
json.dump(res, open(os.path.join(out, "logos.json"), "w"), separators=(",", ":"))
json.dump(tess, open(os.path.join(out, "tessere.json"), "w"), separators=(",", ":"))
print(len(res), "loghi su", len(urls), "·", tot // 1024, "KB in tutto ·", sum(v[1] for v in res.values()), "su fondo scuro")
