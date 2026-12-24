#!/bin/bash
# Cosa dicono oggi i palinsesti pubblici dei canali? Una sola lettura per pagina, per confrontarli con la nostra guida.
O=$(TZ=Europe/Rome date +%d-%m-%Y); I=$(TZ=Europe/Rome date +%Y-%m-%d); U="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"
leggi() { echo "=== $1 $2"; curl -sSL -m 25 -A "$U" -o "/tmp/p-$1" -w "%{http_code} %{size_download} %{content_type}\n" "$2"; }
leggi la7robots https://www.la7.it/robots.txt; head -30 /tmp/p-la7robots
leggi la7 https://www.la7.it/guidatv; leggi la7d "https://www.la7.it/guidatv/dopodomani"
for f in la7 la7d; do python3 - "/tmp/p-$f" <<'P'
import re,sys,html
s=open(sys.argv[1],encoding='utf-8',errors='replace').read(); t=re.sub(r'<(script|style)\b.*?</\1>',' ',s,flags=re.S); t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' | ',t))); t=re.sub(r'(\| )+','| ',t)
i=t.find('16:'); print('TESTO',len(t),t[:200]); print('ORE',re.findall(r'(\d\d:\d\d[^|]*\|[^|]*\|[^|]*)',t)[:40]); print('HOOK',[t[max(0,m.start()-120):m.end()+60] for m in re.finditer('hook|howard',t,re.I)][:4])
P
done
leggi raiplay "https://www.raiplay.it/palinsesto/app/rai-3/$O.json"; head -c 700 /tmp/p-raiplay; echo
