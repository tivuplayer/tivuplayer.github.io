#!/usr/bin/env python3
"""Prepara la guida TV per l'app: da file XMLTV enormi a due file piccoli che una TV legge in un istante.

  python3 tools/guida.py CARTELLA_CON_LE_GUIDE CARTELLA_DI_USCITA

  guida.json  {"v":1,"t":secondi,"nomi":{nome:id},"c":{id:[[inizio,durata,titolo,genere,nota],...]}}   inizio e durata in minuti
  trame.json  {id:{inizio:"trama"}}   si scarica solo quando si apre la scheda di un programma

I primi file in elenco hanno la precedenza. Dagli altri si prendono solo i canali della nostra lista: quelli che mancano,
e la continuazione di quelli la cui guida sta per finire (se la prima fonte si ferma, la guida va avanti lo stesso)."""
import glob, gzip, html, json, os, re, sys, time, unicodedata
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ufficiali import simili

def chiave(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]", "", s)

def nome_pulito(s):
    s = re.sub(r"^\s*(IT|ITA|ITALY)\s*[-:|]\s*", "", s, flags=re.I)
    return re.sub(r"\b(F?HD|UHD|SD|HEVC)\b|\.it$", "", s, flags=re.I).strip()

def minuti(t):
    m = re.match(r"(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(?:\d\d)?\s*([+-])?(\d\d)?(\d\d)?", t or "")
    if not m: return None
    a = [int(x) for x in m.groups()[:5]]
    import calendar
    sec = calendar.timegm((a[0], a[1], a[2], a[3], a[4], 0))
    if m[6]: sec -= (1 if m[6] == "+" else -1) * (int(m[7]) * 3600 + int(m[8] or 0) * 60)
    return sec // 60

# generi: n notizie, f film, s serie, c bambini, p sport, d documentari, m musica, i intrattenimento
GENERI = [("c", r"cartoni|kids|bimbi|bambini|ragazzi|animazione|anime"), ("p", r"\bsports?\b|calcio|tennis"),
          ("n", r"notizi|news|informazione|telegiornale|attualit|meteo"), ("f", r"\bfilm\b|cinema|movie"),
          ("s", r"serie|telefilm|series|soap|sit-?\s?com|fiction|poliziesco|crime"), ("d", r"document|scoperta|educat|cultura|storia|natura"),
          ("m", r"music"), ("i", r"intratten|show|reality|variet|lifestyle|entertain|rubrica|talk|magazine|mondo e tend")]
def genere(cat, titolo):
    c = " ".join(cat).lower()
    for g, r in GENERI:
        if re.search(r, c): return g
    t = titolo.lower()
    if re.match(r"(tg|telegiornale|gr)\b|tg\d|.*\b(meteo|traffico|previsioni)\b", t): return "n"
    return ""

def accenti(t):   # le guide scrivono «Mercoledi'» e «Citta'»: si rimette l'accento
    t = re.sub(r"(?<!\w)([eE])'(?=\s)", lambda x: "è" if x[1] == "e" else "È", t)
    return re.sub(r"(?<=\w)([aeiou])'(?=[\s:,.;!?]|$)", lambda x: dict(zip("aeiou", "àèìòù"))[x[1]], t)

EPIS = re.compile(r"\s*[-(–]*\s*(?:S(?:t)?\.?\s?(\d+))?\s*[,-]?\s*Ep\.?\s?(\d+)\)?", re.I)
def titolo_nota(t):
    """«Segreti di famiglia - PrimaTv - S3 Ep42» -> («Segreti di famiglia», «Prima TV · S3 E42»)"""
    note = []
    if re.search(r"\s*-\s*prima\s?(visione )?tv\b", t, re.I):
        t = re.sub(r"\s*-\s*prima\s?(visione )?tv\b", "", t, flags=re.I); note.append("Prima TV")
    m = EPIS.search(t)
    if m:
        note.append(("S%s " % m[1] if m[1] else "") + "E" + m[2]); t = (t[:m.start()] + t[m.end():]).strip()
    m = re.search(r"\s*\(([^()]{3,70}(?:\([^()]*\))?)\)\s*$", t)
    if m: note.append(m[1].strip()); t = t[:m.start()]
    else:
        m = re.match(r"(.{4,}?)\s+-\s+(.{3,70})$", t)
        if m: t = m[1]; note.append(m[2])
    t = accenti(t.strip(" -–·"))
    if t.isupper() and len(t) > 4: t = t[0] + t[1:].lower()
    note = [accenti(n[:1].upper() + n[1:]) for n in note if n]
    return t, " · ".join(note)

def testo(blk, tag):
    m = re.search(r"<%s\b[^>]*>(.*?)</%s>" % (tag, tag), blk, re.S)
    if not m: return ""
    s = re.sub(r"<!\[CDATA\[|\]\]>", "", m[1])
    return re.sub(r"\s+", " ", html.unescape(html.unescape(s))).strip()

def leggi(percorso):
    d = open(percorso, "rb").read()
    if d[:2] == b"\x1f\x8b": d = gzip.decompress(d)
    return d.decode("utf-8", "replace")

def voluti():
    """Nomi e codici dei canali che l'app ha davvero (lista.m3u, altri.m3u e app/canali.js)."""
    r = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); v = set()
    try:
        for m in re.finditer(r"^#EXTINF:([^\n]*),([^\n]*)$", "\n".join(open(os.path.join(r, f), encoding="utf-8").read() for f in ("lista.m3u", "altri.m3u")), re.M):
            v.add(chiave(nome_pulito(m[2]))); i = re.search(r'tvg-id="([^"]*)"', m[1])
            if i and i[1]: v.add(i[1].lower())
        t = open(os.path.join(r, "app", "canali.js"), encoding="utf-8").read(); t = json.loads(t[t.index("{"):t.rindex("}") + 1])
        for k, c in t["nomi"].items():
            v.add(k); v.add(chiave(c.get("m", "")))
            if c.get("e", "-") != "-": v.add(c["e"].lower())
    except (OSError, ValueError) as e: print("::warning::elenco canali non letto:", e); return None
    v.discard(""); return v

def prepara(files, adesso, nostri=None):
    da, a = adesso // 60 - 4 * 60, adesso // 60 + 60 * 60
    canali, trame, nomi, uff = {}, {}, {}, set()
    for giro, f in enumerate(files):
        propria = os.path.basename(f) == "ufficiali.xml"   # la guida del canale stesso (ufficiali.py) vince sempre; le altre la completano
        try: x = leggi(f)
        except Exception as e: print("::warning::guida illeggibile:", f, e); continue
        ids, nuovi, tr = {}, {}, {}
        for m in re.finditer(r'<channel\b[^>]*\bid="([^"]*)"[^>]*>(.*?)</channel>', x, re.S):
            i = html.unescape(m[1])
            ids[i] = [html.unescape(n) for n in re.findall(r"<display-name[^>]*>(.*?)</display-name>", m[2], re.S)]
        for m in re.finditer(r"<programme\b([^>]*)>(.*?)</programme>", x, re.S):
            c = re.search(r'\bchannel="([^"]*)"', m[1]); s = re.search(r'\bstart="([^"]*)"', m[1]); e = re.search(r'\bstop="([^"]*)"', m[1])
            if not c or not s: continue
            s, e = minuti(s[1]), minuti(e[1]) if e else None
            if s is None: continue
            if e is None or e <= s: e = s + 60
            if e < da or s > a: continue
            t0 = testo(m[2], "title")
            if not t0 or re.search(r"epg non disponibile|no (epg|information)|programmazione non disp|to be announced", t0, re.I): continue
            t, nota = titolo_nota(t0); sub = testo(m[2], "sub-title")
            if sub and sub.lower() not in (t.lower(), nota.lower()): nota = (nota + " · " if nota else "") + sub[:80]
            if not t: t = t0
            i = html.unescape(c[1]).lower()
            nuovi.setdefault(i, {})[s] = [s, e - s, t[:110], genere([html.unescape(k) for k in re.findall(r"<category[^>]*>(.*?)</category>", m[2], re.S)], t0), nota[:110]]
            d = re.sub(r"\s*-?\s*EPG by .*$", "", testo(m[2], "desc"), flags=re.I)
            if len(d) > 12 and not re.match(r"(descrizione|trama|sinossi|informazion[ei])\b.{0,20}\b(non|assente)\b", d, re.I): tr.setdefault(i, {})[s] = d[:600]
        presi = seguiti = 0
        for i0, dn in ids.items():
            i = i0.lower(); pr = nuovi.get(i)
            if not pr: continue
            chiavi = [k for k in {chiave(nome_pulito(n)) for n in dn if "+" not in n} if k]   # «+1» e' un altro canale
            if giro and (not chiavi or nostri is not None and i not in nostri and not any(k in nostri for k in chiavi)): continue
            gia = i if i in canali else next((nomi[k] for k in chiavi if k in nomi), None); pr = [pr[k] for k in sorted(pr)]
            if gia:   # c'e' gia' in una guida precedente: se sta per finire, questa la continua
                ora, qui = adesso // 60, lambda l: sum(1 for p in l if ora - 240 < p[0] < ora + 36 * 60)
                if gia in uff:   # quel che la guida del canale non dice: genere, nota e trama dello stesso programma
                    for p in canali[gia]:
                        q = next((q for q in pr if abs(q[0] - p[0]) <= 30 and simili(q[2], p[2])), None)
                        if not q: continue
                        p += [""] * (5 - len(p)); p[3] = p[3] or q[3]; p[4] = p[4] or re.sub(r"^Puntata del [\d/]+$", "", q[4])
                        d = tr.get(i, {}).get(q[0])
                        if d and len(d) > len(trame.setdefault(gia, {}).get(p[0], "")): trame[gia][p[0]] = d
                        while len(p) > 3 and not p[-1]: p.pop()
                    # la guida del canale comincia piu' tardi di adesso: quel che e' in onda lo dicono le altre
                    primo = canali[gia][0][0]; prima = [list(p) for p in pr if p[0] < primo and p[0] + p[1] > ora - 60] if primo > ora else []
                    if prima and prima[0][0] <= ora:
                        for p, q in zip(prima, prima[1:] + [canali[gia][0]]):
                            p[1] = min(p[1], q[0] - p[0])
                            while len(p) > 3 and not p[-1]: p.pop()
                        canali[gia][:0] = prima; trame.setdefault(gia, {}).update({p[0]: tr[i][p[0]] for p in prima if p[0] in tr.get(i, {})}); print("  in onda adesso, da un'altra guida:", i, prima[0][2])
                elif qui(pr) >= 8 and qui(pr) > 3 * qui(canali[gia]):   # «RaiNews, dalle 6 all'1:30»: se l'altra guida e' piu' precisa vale quella
                    for p in pr:
                        while len(p) > 3 and not p[-1]: p.pop()
                    canali[gia] = pr; trame[gia] = tr.get(i, {}); seguiti += 1; continue
                # «RaiNews, dalle 6 all'1:30» su Rai 3: un blocco enorme dove l'altra guida conosce i programmi veri
                for b in [b for b in canali[gia] if b[1] >= 300 and gia not in uff]:
                    veri = [p for p in pr if p[0] >= b[0] and p[0] + p[1] <= b[0] + b[1] + 60]
                    if len(veri) >= 4:
                        k = canali[gia].index(b); dopo = canali[gia][k + 1:k + 2]; veri = [p for p in veri if not dopo or p[0] < dopo[0][0]]
                        if dopo: veri[-1][1] = min(veri[-1][1], dopo[0][0] - veri[-1][0])
                        for p in veri:
                            while len(p) > 3 and not p[-1]: p.pop()
                        trame.setdefault(gia, {}).update({p[0]: tr[i][p[0]] for p in veri if p[0] in tr.get(i, {})}); canali[gia][k:k + 1] = veri; print("  blocco di", b[1], "minuti sostituito:", i, b[2])
                # un film senza titolo in questa guida lascia un buco di un'ora e mezza: se l'altra lo conosce lo si prende da li'
                k = 0
                while k < len(canali[gia]) - 1:
                    p, q = canali[gia][k], canali[gia][k + 1]; fin = p[0] + p[1]; k += 1
                    if q[0] - fin <= 15: continue
                    lungo = next((x for x in pr if abs(x[0] - p[0]) <= 15 and simili(x[2], p[2]) and x[0] + x[1] > fin + 15), None)
                    if lungo: p[1] = min(lungo[0] + lungo[1], q[0]) - p[0]; fin = p[0] + p[1]
                    veri = [list(x) for x in pr if fin - 5 <= x[0] < q[0] - 5]
                    for x, y in zip(veri, veri[1:] + [q]):
                        x[1] = min(x[1], y[0] - x[0])
                        while len(x) > 3 and not x[-1]: x.pop()
                    if not veri: continue
                    if veri[0][0] < fin: p[1] = veri[0][0] - p[0]
                    canali[gia][k:k] = veri; k += len(veri); trame.setdefault(gia, {}).update({x[0]: tr[i][x[0]] for x in veri if x[0] in tr.get(i, {})}); print("  buco riempito:", i, ", ".join(x[2] for x in veri)[:90])
                u = canali[gia][-1]; fine = u[0] + u[1]
                if fine > adesso // 60 + 8 * 60 and gia not in uff: continue
                pr = [p for p in pr if p[0] >= fine]
                if not pr: continue
            for j in range(len(pr) - 1):   # niente sovrapposizioni: un programma finisce quando comincia il successivo
                pr[j][1] = min(pr[j][1], pr[j + 1][0] - pr[j][0])
            for p in pr:
                while len(p) > 3 and not p[-1]: p.pop()
            if gia:
                canali[gia] += pr; seguiti += 1
                if i in tr: trame.setdefault(gia, {}).update({k: d for k, d in tr[i].items() if k >= fine})
                continue
            canali[i] = pr; presi += 1
            if propria: uff.add(i)
            if i in tr: trame[i] = tr[i]
            for k in chiavi: nomi.setdefault(k, i)
        print(os.path.basename(f), "->", presi, "canali" + (", %d continuati" % seguiti if seguiti else ""))
    # La7 da' ai film la durata senza pubblicita': «Hook» finiva 40 minuti prima del TG e nel frattempo sembrava non esserci niente in onda
    n = 0
    for l in canali.values():
        for p, q in zip(l, l[1:]):
            if 0 < q[0] - p[0] - p[1] <= 60: p[1] = q[0] - p[0]; n += 1
    if n: print("buchi chiusi fra un programma e l'altro:", n)
    ora = adesso // 60; vuoti = sorted(k for k, l in canali.items() if not any(p[0] <= ora < p[0] + p[1] for p in l))
    if vuoti: print("niente in onda adesso su", len(vuoti), "canali:", ", ".join(vuoti[:20]))
    return {"v": 1, "t": adesso, "nomi": nomi, "c": canali}, trame

if __name__ == "__main__":
    cart, usc = sys.argv[1], sys.argv[2]; adesso = int(sys.argv[3]) if len(sys.argv) > 3 else int(time.time())
    ordine = [l.strip() for l in open(os.path.join(cart, "ordine.txt"))] if os.path.exists(os.path.join(cart, "ordine.txt")) else []
    files = [os.path.join(cart, f) for f in ordine if os.path.exists(os.path.join(cart, f))]
    files += [f for f in sorted(glob.glob(os.path.join(cart, "*xml*"))) if f not in files]
    files.sort(key=lambda f: os.path.basename(f) != "ufficiali.xml")
    g, tr = prepara(files, adesso, voluti())
    if not g["c"]: sys.exit("::error::guida vuota")
    os.makedirs(usc, exist_ok=True)
    for nome, d in (("guida.json", g), ("trame.json", tr)):
        s = json.dumps(d, ensure_ascii=False, separators=(",", ":")); open(os.path.join(usc, nome), "w", encoding="utf-8").write(s)
        print(nome, len(s.encode()) // 1024, "KB,", len(gzip.compress(s.encode())) // 1024, "KB compresso")
    print(len(g["c"]), "canali,", sum(map(len, g["c"].values())), "programmi")
