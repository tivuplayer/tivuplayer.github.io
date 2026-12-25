#!/bin/bash
# Tutte le prove dell'app web. Serve ffmpeg, Node e Playwright. Uso: prove/tutte.sh
# La guida e' quella vera del ramo «epg», presa una volta sola; canali e dirette sono finti e stanno tutti in locale.
cd "$(dirname "$0")"; mkdir -p lavoro/epg lavoro/foto
[ -f lavoro/epg/guida.json ] || { git -C .. fetch -q --depth 1 origin epg && git -C .. archive FETCH_HEAD | tar -x -C lavoro/epg; [ -f lavoro/epg/guida.json ] || python3 ../tools/guida.py lavoro/epg lavoro/epg; }
bash passata.sh & P=$!; bash diretta.sh & D=$!; MS=60 node banco.js 8100 & B=$!; trap "kill $D $B 2>/dev/null" EXIT; sleep ${ATTESA:-60}; wait $P || echo 'KO passata.sh'
esito=0; gruppo() { local p=(); for q in "$@"; do timeout 90 node $q > "lavoro/${q// /-}.txt" 2>&1 & p+=($!); done; local i=0; for q in "$@"; do wait ${p[$i]} || esito=1; i=$((i+1)); cat "lavoro/${q// /-}.txt"; grep -q ' 0 ko' "lavoro/${q// /-}.txt" || esito=1; done; }
gruppo "telecomando.js zapping" "telecomando.js elenco" "telecomando.js guida"
ore() { echo $(( ( $1 - 10#$(TZ=Europe/Rome date +%H) + 24 ) % 24 )); }   # quante ore mancano alle $1
for h in 1 21; do AVANTI=$(ore $h) gruppo "telecomando.js guida" "telecomando.js menu" "dita.js tel"; done
gruppo "telecomando.js menu" "telecomando.js audio" "motore.js riserva"
gruppo "motore.js guasto" "motore.js pausa"
gruppo "motore.js lenta" "motore.js torna" "motore.js nativo" "dita.js prima" "dita.js tel"
gruppo "dita.js oriz" "dita.js pc" "app-tv.js ponte"
gruppo "telefono.js piedi" "telefono.js pieno" "telefono.js iphone"
gruppo "telefono.js guasto" "telefono.js piccolo" "telefono.js inverti"
gruppo "sincrono.js senza" "sincrono.js corretto" "sincrono.js tv"
gruppo "sincrono.js mano" "sincrono.js giri" "sincrono.js fonte" "sincrono.js altra"
gruppo "dacapo.js num" "dacapo.js ora" "dacapo.js fmp4"
gruppo "dacapo.js data" "dacapo.js isole" "dacapo.js pubb"
gruppo "dacapo.js corto" "dacapo.js dash" "dacapo.js sinc"
gruppo "dacapo.js niente" "dacapo.js caso" "dacapo.js guida" "dacapo.js altrove"
gruppo "dacapo.js buco" "dacapo.js torna" "dacapo.js tel"
gruppo "dacapo.js storto" "barra.js storto" "barra.js muta" "barra.js vuota"
gruppo "buchi.js voragine" "buchi.js sparito" "buchi.js resto" "buchi.js avanti" "buchi.js scala" "buchi.js alta" "buchi.js bassa" "dacapo.js isolati"
gruppo "barra.js tv" "barra.js dash" "barra.js tasti"
gruppo "barra.js pc" "barra.js corto" "barra.js niente"
gruppo "barra.js tel" "barra.js oriz"
gruppo "altro.js liste" "altro.js migra" "altro.js tempo" "altro.js spenti"
gruppo "altro.js dash" "altro.js sw" "altro.js grande"
gruppo "classica.js" "trasmetti.js" "impostazioni.js"
gruppo "rai.js buono" "rai.js lento" "rai.js tipo"
gruppo "rai.js rifiuta" "rai.js sordo"
gruppo "barre.js tasti" "barre.js clic" "barre.js subito"
gruppo "barre.js senza" "barre.js muto" "barre.js altri"
gruppo "aggiorna.js" "scarica.js" "ritorno.js" "apk-qui.js"
gruppo "lista-mia.js web" "lista-mia.js pacco" "http-pc.js" "http-pc.js no"
gruppo "lista-mia.js samsung" "fondo.js"
gruppo "aggiorna.js tondo" "motore.js velocita"
gruppo "guscio.js" "capo.js posto" "capo.js lento" "capo.js inciampo" "capo.js liste"
gruppo "sintonia.js tutta" "sintonia.js prima" "sintonia.js piano" "sintonia.js rete"
gruppo "sintonia.js invito" "sintonia.js ferma" "sintonia.js pc" "sintonia.js tel"
gruppo "pacco.js locale" "pacco.js samsung" "pacco.js aggiorna" "pacco.js guasta"
gruppo "lentezza.js 4"
[ $esito = 0 ] && echo "TUTTO A POSTO" || echo "QUALCOSA NON VA"; exit $esito
