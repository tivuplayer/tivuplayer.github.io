#!/bin/bash
# Prepara le app per LG (webOS, .ipk) e Samsung (Tizen, .wgt) nella cartella dist/. Serve Node.
# LG: il pacchetto si installa in modalita' sviluppatore, ed e' quello che si manda al LG Content Store.
# Samsung: il .wgt va firmato col certificato di chi lo installa o lo pubblica (lo fa da solo Apps2Samsung, oppure Tizen Studio:
# tizen package -t wgt -s PROFILO).
set -eu
cd "$(dirname "$0")/.."; rm -rf dist; mkdir -p dist
node tools/pacchetto.js lg dist/lg; node tools/pacchetto.js samsung dist/samsung
npx -y -p @webos-tools/cli@3.2.6 ares-package --no-minify dist/lg -o dist; mv dist/*.ipk dist/Tivu-LG.ipk
(cd dist/samsung && zip -qr ../Tivu-Samsung.wgt .)
ls -la dist/Tivu-*
