#!/bin/bash
# Mette un APK nella sua pubblicazione, solo se e' cambiato. Uso (nei lavori di GitHub):
#   FIRMATA=true|false tools/pubblica-apk.sh PUBBLICAZIONE file.apk "nota per chi legge" "impronta dei sorgenti"
# Con i segreti si pubblica il file appena costruito, firmato con la chiave fissa. Senza, si pubblica quello gia' firmato a mano in
# firmate/. Un APK con la firma fissa non si sostituisce mai con uno dalla firma provvisoria: chi ce l'ha non potrebbe aggiornarlo.
set -e; R=$1; F=$2; A=$4; N=$(basename "$F"); S=firmate/$N
PRIMA=$(gh release view "$R" --json body --jq .body); C=$(gh release view "$R" --json assets --jq '[.assets[].name] | join(" ")')
if [ "$FIRMATA" = true ]; then ORMA="$A firmata true"
elif case "$PRIMA|$C " in *"firmata true"*"$N "*) true;; *) false;; esac; then echo "::warning::$N: mancano i segreti, resta il file di prima"; exit 0
elif [ -f "$S" ]; then
  TIVU_VERA=1 tools/firma.sh controlla "$S"; F=$S; ORMA="$(cat "$S.da") firmata a mano $(git hash-object "$S")"
  [ "$(cat "$S.da")" = "$A" ] || echo "::warning::$N: i sorgenti sono cambiati, il file firmato a mano e' di prima (vedi LEGGIMI.txt)"
else
  ORMA="$A firmata false"; case "$PRIMA" in *"firmata a mano"*) echo "::warning::$N: manca la chiave, resta il file di prima"; exit 0;; esac
fi
case "$PRIMA|$C " in *"<!-- $ORMA -->"*"$N "*) echo "$N invariato"; exit 0;; esac
gh release upload "$R" "$F" --clobber; printf '%s\n\n%s\n' "$3" "<!-- $ORMA -->" > note.txt; gh release edit "$R" --notes-file note.txt; echo "$N pubblicato: $ORMA"
