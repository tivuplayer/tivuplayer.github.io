#!/bin/bash
# Prepara le app per LG (webOS, .ipk) e Samsung (Tizen, .wgt) nella cartella dist/. Serve Node.
# LG: il pacchetto e' pronto per la prova in modalita' sviluppatore e per il LG Content Store.
# Samsung: il .wgt va firmato col certificato Samsung di chi pubblica (Tizen Studio: tizen package -t wgt -s PROFILO).
set -eu
cd "$(dirname "$0")/.."; V=$(grep -oE 'versione: "[0-9.]+"' app/base.js | grep -oE '[0-9.]+')
rm -rf dist; mkdir -p dist
metti() { mkdir -p "$1/lib"; cp -r index.html app lista.m3u fonti.json icon.svg icon-192.png manifest.webmanifest "$1/"; cp lib/*.js "$1/lib/"; }
metti dist/lg; cp tv/icona-80.png tv/icona-130.png tv/avvio-1920x1080.png dist/lg/; sed "s/\"version\": \"[^\"]*\"/\"version\": \"$V\"/" tv/lg/appinfo.json > dist/lg/appinfo.json
metti dist/samsung; cp tv/icona-512x423.png dist/samsung/; sed "s/ version=\"3[0-9.]*\" viewmodes/ version=\"$V\" viewmodes/" tv/samsung/config.xml > dist/samsung/config.xml
npx -y -p @webos-tools/cli@3.2.6 ares-package --no-minify dist/lg -o dist
(cd dist/samsung && zip -qr "../Tivu-samsung-$V-da-firmare.wgt" .)
ls -la dist/*.ipk dist/*.wgt
