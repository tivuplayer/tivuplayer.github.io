#!/bin/bash
# Cosa dicono oggi i palinsesti pubblici dei canali? Una sola lettura per pagina, per confrontarli con la nostra guida.
O=$(TZ=Europe/Rome date +%d-%m-%Y); I=$(TZ=Europe/Rome date +%Y-%m-%d); U="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"
leggi() { echo "=== $1 $2"; curl -sSL -m 25 -A "$U" -o "/tmp/p-$1" -w "%{http_code} %{size_download} %{content_type}\n" "$2"; }
leggi la7robots https://www.la7.it/robots.txt; head -30 /tmp/p-la7robots
leggi la7 https://www.la7.it/
python3 - /tmp/p-la7 <<'P'
import re,sys
s=open(sys.argv[1],encoding='utf-8',errors='replace').read(); print(sorted({h for h in re.findall(r'href="([^"]+)"',s) if re.search('guida|palins|dirett|programmi|live',h,re.I)})[:40]); print('HOOK',[s[max(0,m.start()-200):m.end()+150] for m in re.finditer('hook|casa howard',s,re.I)][:4])
P
leggi raiplay "https://www.raiplay.it/palinsesto/app/rai-3/$O.json"; head -c 700 /tmp/p-raiplay; echo
