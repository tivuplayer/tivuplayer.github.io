# prove della preparazione della guida: accenti, precedenza, canali estranei, continuazione, orari
import importlib.util, os, sys, tempfile, time
r = os.path.dirname(os.path.abspath(__file__)); s = importlib.util.spec_from_file_location("guida", os.path.join(r, "..", "tools", "guida.py")); G = importlib.util.module_from_spec(s); s.loader.exec_module(G)
ora = int(time.time()) // 3600 * 3600; o = lambda h: time.strftime("%Y%m%d%H%M%S +0100", time.gmtime(ora + h * 3600 + 3600)); m = lambda h: (ora + h * 3600) // 60
prog = lambda c, a, b, t, d="": '<programme start="%s" stop="%s" channel="%s"><title>%s</title><desc>%s</desc></programme>' % (o(a), o(b), c, t, d)
can = lambda i, *n: '<channel id="%s">%s</channel>' % (i, "".join("<display-name>%s</display-name>" % x for x in n))
d = tempfile.mkdtemp(); a, b = os.path.join(d, "a.xml"), os.path.join(d, "b.xml")
open(a, "w").write("<tv>" + can("Rai1.it", "Rai 1 HD") + can("Rai2.it", "Rai 2") + prog("Rai1.it", -1, 1, "La citta' &amp; il mare - S2 Ep3", "Una trama lunga abbastanza") + prog("Rai1.it", 0, 20, "Secondo") + prog("Rai2.it", -1, 2, "Finisce presto") + can("Rai3.it", "Rai 3") + prog("Rai3.it", -1, 20, "RaiNews", "Descrizione evento non disponibile.") + "</tv>")
open(b, "w").write("<tv>" + can("R1", "Rai 1") + can("R2", "Rai 2") + can("HG", "HGTV Home &amp; Garden", "HGTV") + can("SK", "Sky Cinema Uno") + can("R3", "Rai 3") + can("D1", "HGTV +1") + prog("R1", -1, 5, "NO") + prog("R2", 1, 3, "NO accavallato") + prog("R2", 2, 6, "Continua") + prog("HG", 0, 2, "Case") + prog("SK", 0, 2, "NO estraneo") + prog("D1", 0, 2, "NO piu' uno") + "".join(prog("R3", h, h + 1, "Ora %d" % h) for h in range(-1, 12)) + "</tv>")
g, t = G.prepara([a, b, os.path.join(d, "manca.xml")], ora, G.voluti()); c = g["c"]; ko = 0
def vero(n, x, v=None):
    global ko
    if not x: ko += 1; print("  KO guida", n, v)
vero("orario e titolo", c["rai1.it"][0][:3] == [m(-1), 60, "La città & il mare"] and "S2 E3" in c["rai1.it"][0][4], c["rai1.it"]); vero("precedenza alla prima", len(c["rai1.it"]) == 2); vero("continuazione", [p[2] for p in c["rai2.it"]] == ["Finisce presto", "Continua"], c["rai2.it"])
vero("canale che mancava", g["nomi"].get("hgtv") == "hg", g["nomi"]); vero("niente estranei ne' +1", set(c) == {"rai1.it", "rai2.it", "rai3.it", "hg"}, list(c)); vero("guida piu' precisa", len(c["rai3.it"]) == 13, c["rai3.it"]); vero("trama finta", not t.get("rai3.it"), t.get("rai3.it")); vero("trama", t["rai1.it"][m(-1)].startswith("Una trama")); print("guida", "tutto a posto" if not ko else str(ko) + " ko"); sys.exit(1 if ko else 0)
