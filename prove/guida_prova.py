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
vero("canale che mancava", g["nomi"].get("hgtv") == "hg", g["nomi"]); vero("niente estranei ne' +1", set(c) == {"rai1.it", "rai2.it", "rai3.it", "hg"}, list(c)); vero("guida piu' precisa", len(c["rai3.it"]) == 13, c["rai3.it"]); vero("trama finta", not t.get("rai3.it"), t.get("rai3.it")); vero("trama", t["rai1.it"][m(-1)].startswith("Una trama")); 
# la guida del canale stesso vince anche se le altre hanno orari diversi, e prende da loro genere e trama; dove finisce continuano le altre
u, v = os.path.join(d, "ufficiali.xml"), os.path.join(d, "v.xml")
open(u, "w").write("<tv>" + can("la7", "La7") + prog("la7", -1, 1, "Hook: Capitan Uncino") + prog("la7", 1, 2, "TG La7") + "</tv>")
open(v, "w").write("<tv>" + can("LA7.HD.it", "La 7") + can("Rai3.it", "Rai 3") + prog("LA7.HD.it", 0, 1, "Casa Howard") + prog("LA7.HD.it", 1, 2, "Tg La7 ore 20", "Le notizie della sera, con il direttore") + prog("LA7.HD.it", 2, 4, "Film della notte") + prog("Rai3.it", -3, -2, "Geo") + prog("Rai3.it", -2, 14, "RaiNews") + "".join(prog("Rai3.it", h, h + 1, "Domani") for h in range(14, 20)) + "</tv>")
g, t = G.prepara([u, v, b], ora, G.voluti()); c = g["c"]; l = c["la7"]
vero("vince il canale", [p[2] for p in l] == ["Hook: Capitan Uncino", "TG La7", "Film della notte"], l); vero("un canale solo", "la7.hd.it" not in c, list(c)); vero("trama dalle altre", "direttore" in t.get("la7", {}).get(m(1), ""), t.get("la7"))
l = c["rai3.it"]; vero("blocco enorme sostituito", not any(p[2] == "RaiNews" for p in l) and [p[2] for p in l[:3]] == ["Geo", "Ora -1", "Ora 0"] and l[-1][2] == "Domani", l); vero("senza accavallarsi", all(x[0] + x[1] <= y[0] for x, y in zip(l, l[1:])), l)
# i film di La7 hanno la durata senza pubblicita': il buco prima del programma dopo si chiude; un buco lungo resta (il canale non trasmette)
open(u, "w").write("<tv>" + can("la7", "La7") + prog("la7", -1, 0.4, "Hook: Capitan Uncino") + prog("la7", 1, 2, "TG La7") + prog("la7", 5, 6, "Film") + "</tv>")
l = G.prepara([u], ora, G.voluti())[0]["c"]["la7"]; vero("niente buchi corti", l[0][0] + l[0][1] == l[1][0] and l[1][1] == 60, l)
# dopo mezzanotte la guida del canale comincia dal programma dopo: quello in onda, cominciato ieri sera, lo dicono le altre
open(u, "w").write("<tv>" + can("la7", "La7") + prog("la7", 1, 2, "La Nottatanza") + prog("la7", 2, 3, "Che tempo fa") + "</tv>")
open(v, "w").write("<tv>" + can("LA7.HD.it", "La 7") + prog("LA7.HD.it", -3, -2, "Vecchio") + prog("LA7.HD.it", -1, 1.5, "Film della sera", "Una trama abbastanza lunga") + prog("LA7.HD.it", 1.5, 2, "Altro") + "</tv>")
g, t = G.prepara([u, v], ora, G.voluti()); l = g["c"]["la7"]; vero("in onda dopo mezzanotte", [p[2] for p in l] == ["Film della sera", "La Nottatanza", "Che tempo fa"] and l[0][0] == m(-1) and l[0][1] == 120 and m(-1) in t["la7"], [l, t])
# un film senza titolo lascia un buco: lo riempie l'altra guida; se l'altra dice che il programma dura di piu', si allunga
open(u, "w").write("<tv>" + can("Rai2.it", "Rai 2") + prog("Rai2.it", -1, 1, "Cartoni") + prog("Rai2.it", 1, 3, "") + prog("Rai2.it", 3, 4, "Gumball") + prog("Rai2.it", 6, 7, "Notte") + "</tv>")
open(v, "w").write("<tv>" + can("R2", "Rai 2") + prog("R2", 1, 3.5, "Film ritrovato", "Una trama abbastanza lunga") + prog("R2", 3, 6, "Gumball") + "</tv>")
g, t = G.prepara([u, v], ora, G.voluti()); l = g["c"]["rai2.it"]
vero("buco riempito", [p[2] for p in l] == ["Cartoni", "Film ritrovato", "Gumball", "Notte"] and all(x[0] + x[1] == y[0] for x, y in zip(l, l[1:])) and m(1) in t["rai2.it"], l)
import ufficiali as U
vero("di notte si legge anche ieri", U.giorni(0) == (-1, 0, 1) and U.giorni(5) == (-1, 0, 1) and U.giorni(6) == (0, 1) and U.giorni(23) == (0, 1))
vero("titoli", U.bello("SERENDIPITY - QUANDO L'AMORE E' MAGIA") == "Serendipity: Quando l'Amore è Magia" and U.pulito("Rai 4", "Fire Country S3E4 - Mantenere la calma") == ("Fire Country", "S3 E4 · Mantenere la calma") and U.pulito("Rai 1", "Storie italiane - Puntata del 24/12/2026") == ("Storie italiane", "")); print("guida", "tutto a posto" if not ko else str(ko) + " ko"); sys.exit(1 if ko else 0)
