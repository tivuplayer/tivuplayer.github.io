#!/bin/bash
# Cosa dicono oggi i palinsesti pubblici dei canali? Una sola lettura per pagina, per confrontarli con la nostra guida.
O=$(TZ=Europe/Rome date +%d-%m-%Y); I=$(TZ=Europe/Rome date +%Y-%m-%d); U="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"
leggi() { echo "=== $1 $2"; curl -sSL -m 25 -A "$U" -o "/tmp/p-$1" -w "%{http_code} %{size_download} %{content_type}\n" "$2"; }
leggi la7robots https://www.la7.it/robots.txt; head -30 /tmp/p-la7robots
grep -A60 'User-Agent: \*' /tmp/p-la7robots | grep -i 'guida\|core/\|Crawl' | tail -5
leggi la7 https://www.la7.it/guida-tv-rivedi/la7
python3 - /tmp/p-la7 <<'P'
import re,sys,html,json
s=open(sys.argv[1],encoding='utf-8',errors='replace').read(); t=re.sub(r'<(script|style)\b.*?</\1>',' ',s,flags=re.S); t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' | ',t))); t=re.sub(r'(\| )+','| ',t)
print('TESTO',len(t)); i=t.find('Sognatori'); print(t[max(0,i-700):i+1800] if i>=0 else t[:2500]); print('HOOK',[s[max(0,m.start()-250):m.end()+250] for m in re.finditer('hook|casa howard',s,re.I)][:3])
P
leggi raiplay "https://www.raiplay.it/palinsesto/app/rai-3/$O.json"; head -c 700 /tmp/p-raiplay; echo
