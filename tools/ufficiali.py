#!/usr/bin/env python3
"""Guide prese dai canali stessi: le guide generali a volte restano indietro (La7, 24/12/2026: «Casa Howard» 17:20, in onda «Hook» 17:10).

  python3 tools/ufficiali.py USCITA.xml           scrive una guida XMLTV con oggi e domani
  python3 tools/ufficiali.py --confronta guida.json   dice dove la guida dell'app non torna

Poche letture di pagine pubbliche, una per canale e per giorno. Se una non risponde si va avanti con le guide generali."""
import datetime, difflib, html, json, os, re, sys, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
from zoneinfo import ZoneInfo
ROMA = ZoneInfo("Europe/Rome"); UTC = datetime.timezone.utc
RAI = {"Rai 1": "rai-1", "Rai 2": "rai-2", "Rai 3": "rai-3", "Rai 4": "rai-4", "Rai 5": "rai-5", "Rai Movie": "rai-movie", "Rai Premium": "rai-premium", "Rai Gulp": "rai-gulp",
       "Rai Yoyo": "rai-yoyo", "Rai Storia": "rai-storia", "Rai Scuola": "rai-scuola", "Rai News 24": "rai-news-24", "Rai Sport": "rai-sport"}
LA7 = {"La7": "la7", "La7 Cinema": "la7-cinema"}

def leggi(u):
    r = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) TivuPlayerGuida", "Accept-Language": "it"})
    with urllib.request.urlopen(r, timeout=25) as f: return f.read().decode("utf-8", "replace")

MINUSCOLE = set("a ad al allo alla ai agli alle e ed o di del dello della dei degli delle da dal dallo dalla dai dagli dalle in nel nello nella nei negli nelle con su sul sullo sulla sui per tra fra il lo la i gli le un uno una che non si the of and".split())
def bello(t):
    """La7 scrive i film tutti in maiuscolo: «HOOK - CAPITAN UNCINO» -> «Hook: Capitan Uncino»"""
    t = re.sub(r"\s+", " ", html.unescape(t)).strip(); t = re.sub(r"\s+ST\.?\s?\d+$", "", t)
    if not (t.isupper() and len(t) > 4): return t
    out = []
    for i, p in enumerate(re.sub(r"\bE'(?=\s|$)", "È", t).split(" ")):
        q = p.lower(); capo = i == 0 or out[-1][-1:] in "-:.!?"
        if "'" in q[:-1]: a, b = q.split("'", 1); q = (a.capitalize() if capo else a) + "'" + b.capitalize()
        elif capo or q not in MINUSCOLE and q != "è": q = q[:1].upper() + q[1:]
        out.append(q)
    return " ".join(out).replace(" - ", ": ", 1)

PUNTATA = re.compile(r"\s*-?\s*Puntata( d(e(l( [\d/]*)?)?)?)? ?$")
def pulito(nome, t):
    """«Delitti in Paradiso S10E4 - Mistero in onda» -> titolo e nota; via «Puntata del 24/12/2026»"""
    if len(t) == 40 and not PUNTATA.search(t): t = t.rsplit(" ", 1)[0].rstrip(" -:,(") + "…"   # la Rai taglia i nomi a 40 lettere
    t = PUNTATA.sub("", t).strip(" -"); m = re.match(r"(.{2,}?)\s*-?\s*S(\d+)\s?E(\d+)\b\s*-?\s*(.*)$", t)
    if t == "Telegiornale": t = {"Rai 1": "TG1", "Rai 2": "TG2", "Rai 3": "TG3"}.get(nome, t)
    return (m[1], ("S%s E%s · %s" % (m[2], m[3], m[4])).strip(" ·")) if m else (t, "")

def rai(nome, slug, giorno):
    ev = []
    for e in json.loads(leggi("https://www.raiplay.it/palinsesto/app/%s/%s.json" % (slug, giorno.strftime("%d-%m-%Y")))).get("events") or []:
        try: s = datetime.datetime.strptime(e["date"] + " " + e["hour"], "%d/%m/%Y %H:%M").replace(tzinfo=ROMA); d = [int(x) for x in e["duration"].split(":")]
        except (KeyError, ValueError): continue
        ev.append((s, s + datetime.timedelta(hours=d[0], minutes=d[1], seconds=d[2]) if sum(d) else None, *pulito(nome, bello(e.get("name") or "")), (e.get("description") or "").strip(), ""))
    return ev

def la7(nome, slug, giorno):
    s = leggi("https://www.la7.it/guida-tv-rivedi/" + slug) if giorno == OGGI else ""; ev = []
    def cerca(x):
        if isinstance(x, list): [cerca(y) for y in x]
        elif isinstance(x, dict):
            if x.get("@type") == "BroadcastEvent" and x.get("startDate") and x.get("name"):
                t = [datetime.datetime.fromisoformat(x[k].replace("Z", "+00:00")) if x.get(k) else None for k in ("startDate", "endDate")]; n = html.unescape(x["name"])
                ev.append((t[0], t[1], bello(n), "", html.unescape(x.get("description") or ""), "film" if n.isupper() and t[1] and (t[1] - t[0]).seconds >= 85 * 60 else ""))
            else: [cerca(y) for y in x.values()]
    for b in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', s, re.S):
        try: cerca(json.loads(b))
        except ValueError: pass
    if "-v" in sys.argv and s: print("   collegamenti", sorted(set(re.findall(r'href="(/guida-tv-rivedi[^"]*)"', s)))[:20])
    return ev

OGGI = datetime.datetime.now(ROMA).date()
def giorni(ora): return (-1, 0, 1) if ora < 6 else (0, 1)   # di notte e' ancora in onda un programma di ieri, che sta nella pagina di ieri
def tutte():
    lav = [(f, n, s, OGGI + datetime.timedelta(days=g)) for f, l in ((rai, RAI), (la7, LA7)) for n, s in l.items() for g in giorni(datetime.datetime.now(ROMA).hour)]; ris = {}
    def uno(x):
        try: return x, x[0](*x[1:])
        except Exception as e: return x, str(e)[:120]
    with ThreadPoolExecutor(4) as ex:
        for x, r in ex.map(uno, lav):
            if isinstance(r, str): print("::warning::guida ufficiale non letta:", x[1], x[3], r)
            elif len(r) >= 5: ris.setdefault(x[1], {}).update({e[0]: e for e in r if e[2]})
    return {n: [v[k] for k in sorted(v)] for n, v in ris.items() if v}

def nudo(s): return re.sub(r"[^a-z0-9 ]", "", "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c)))
def simili(a, b):
    a, b = nudo(a), nudo(b); pa, pb = set(w for w in a.split() if len(w) > 3), set(w for w in b.split() if len(w) > 3)
    return a in b or b in a or len(pa & pb) >= max(1, min(len(pa), len(pb)) // 2) or difflib.SequenceMatcher(None, a, b).ratio() > .6

if __name__ == "__main__":
    g = tutte(); ora = datetime.datetime.now(UTC)
    if sys.argv[1] == "--confronta":
        d = json.load(open(sys.argv[2])); T = lambda x: x.astimezone(ROMA).strftime("%H:%M")
        for n, l in g.items():
            i = d["nomi"].get(nudo(n).replace(" ", "")); nostri = d["c"].get(i) or []; giuste = tot = 0; male = []
            for s, f, t, *_ in l:
                if not ora - datetime.timedelta(hours=8) < s < ora + datetime.timedelta(hours=12) or f and (f - s).seconds < 600: continue
                tot += 1; m = s.timestamp() / 60; q = [p for p in nostri if abs(p[0] - m) <= 25 and (simili(p[2], t) or len(p) > 4 and simili(p[4], t))]; dentro = [p for p in nostri if p[0] <= m + 3 < p[0] + p[1]]
                if q: k = min(q, key=lambda p: abs(p[0] - m)); diff = round(k[0] - m); giuste += abs(diff) <= 3; diff and abs(diff) > 3 and male.append("%s %s (%+d min)" % (T(s), t[:40], diff))
                else: male.append("%s %s <> %s" % (T(s), t[:40], dentro[0][2][:40] if dentro else "niente"))
            print("CONFRONTO %-12s ufficiali %3d (fino a %s), uguali %d su %d%s" % (n, len(l), l[-1][0].astimezone(ROMA).strftime("%d/%m %H:%M"), giuste, tot, "" if nostri else "  SENZA GUIDA"))
            for x in male[:14]: print("     ", x)
        sys.exit()
    try: t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "canali.js"), encoding="utf-8").read(); noti = json.loads(t[t.index("{"):t.rindex("}") + 1])["nomi"]
    except (OSError, ValueError): noti = {}
    cod = {n: noti.get(nudo(n).replace(" ", ""), {}).get("e") or nudo(n).replace(" ", "") + ".it" for n in g}   # lo stesso codice che usa l'app
    e = html.escape; f = lambda x: x.astimezone(UTC).strftime("%Y%m%d%H%M%S +0000"); o = ['<?xml version="1.0" encoding="UTF-8"?>', "<tv>"]
    for n in g: o.append('<channel id="%s"><display-name>%s</display-name></channel>' % (cod[n], e(n)))
    for n, l in g.items():
        for i, (s, z, t, sub, desc, cat) in enumerate(l):
            z = min([x for x in (z, l[i + 1][0] if i + 1 < len(l) else None) if x and x > s] or [s + datetime.timedelta(hours=1)])
            o.append('<programme start="%s" stop="%s" channel="%s"><title>%s</title>%s%s%s</programme>' % (f(s), f(z), cod[n], e(t), "<sub-title>%s</sub-title>" % e(sub) if sub else "", "<desc>%s</desc>" % e(desc) if desc else "", "<category>%s</category>" % cat if cat else ""))
    open(sys.argv[1], "w", encoding="utf-8").write("\n".join(o + ["</tv>"])); print(", ".join("%s %d" % (n, len(l)) for n, l in g.items()))
