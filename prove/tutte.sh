#!/bin/bash
# Tutte le prove dell'app web. Serve ffmpeg, Node e Playwright. Uso: prove/tutte.sh
# La guida e' quella vera del ramo «epg», presa una volta sola; canali e dirette sono finti e stanno tutti in locale.
cd "$(dirname "$0")"; mkdir -p lavoro/epg lavoro/foto
[ -f lavoro/epg/guida.json ] || { git -C .. fetch -q --depth 1 origin epg && git -C .. archive FETCH_HEAD | tar -x -C lavoro/epg; [ -f lavoro/epg/guida.json ] || python3 ../tools/guida.py lavoro/epg lavoro/epg; }
bash diretta.sh & D=$!; MS=60 node banco.js 8100 & B=$!; trap "kill $D $B 2>/dev/null" EXIT; sleep ${ATTESA:-60}
esito=0; gruppo() { local p=(); for q in "$@"; do timeout 90 node $q > "lavoro/${q// /-}.txt" 2>&1 & p+=($!); done; local i=0; for q in "$@"; do wait ${p[$i]} || esito=1; i=$((i+1)); cat "lavoro/${q// /-}.txt"; grep -q ' 0 ko' "lavoro/${q// /-}.txt" || esito=1; done; }
gruppo "telecomando.js zapping" "telecomando.js elenco" "telecomando.js guida"
gruppo "telecomando.js menu" "telecomando.js audio" "motore.js riserva"
gruppo "motore.js guasto" "motore.js pausa"
gruppo "motore.js lenta" "motore.js torna" "motore.js nativo" "dita.js prima" "dita.js tel"
gruppo "dita.js oriz" "dita.js pc" "app-tv.js ponte"
gruppo "telefono.js piedi" "telefono.js pieno" "telefono.js iphone"
gruppo "telefono.js guasto" "telefono.js piccolo" "telefono.js inverti"
gruppo "sincrono.js senza" "sincrono.js corretto" "sincrono.js tv"
gruppo "sincrono.js mano" "sincrono.js giri"
gruppo "altro.js liste" "altro.js migra" "altro.js tempo" "altro.js spenti"
gruppo "altro.js dash" "altro.js sw" "altro.js grande"
gruppo "classica.js" "trasmetti.js" "impostazioni.js"
gruppo "rai.js buono" "rai.js lento" "rai.js tipo"
gruppo "rai.js rifiuta" "rai.js sordo"
gruppo "barre.js tasti" "barre.js clic" "barre.js subito"
gruppo "barre.js senza" "barre.js muto" "barre.js altri"
gruppo "aggiorna.js" "scarica.js" "ritorno.js"
gruppo "aggiorna.js tondo" "motore.js velocita"
gruppo "sintonia.js tutta" "sintonia.js prima" "sintonia.js piano" "sintonia.js rete"
gruppo "sintonia.js invito" "sintonia.js ferma" "sintonia.js pc" "sintonia.js tel"
gruppo "pacco.js locale" "pacco.js samsung" "pacco.js aggiorna" "pacco.js guasta"
gruppo "lentezza.js 4"
[ $esito = 0 ] && echo "TUTTO A POSTO" || echo "QUALCOSA NON VA"; exit $esito
