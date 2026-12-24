#!/bin/bash
# Un APK nuovo si installa sopra il vecchio e i dati restano, se la firma e' la stessa; se e' un'altra Android lo rifiuta.
# Che l'app ritrovi preferiti e impostazioni lo guarda android-ritrova.js, da dentro: qui l'archivio del browser, riaperto, si comprime.
# Uso: prove/android-aggiorna.sh vecchia.apk nuova.apk altra-firma.apk   (emulatore «google_apis»: si puo' diventare root)
P=io.github.tivuplayer.telefono; ok=0; ko=0; vero() { if [ "$2" = 1 ]; then ok=$((ok+1)); echo "  ok   aggiorna: $1"; else ko=$((ko+1)); echo "  KO   aggiorna: $1 [$3]"; fi; }
adb root >/dev/null; sleep 4; adb wait-for-device; adb shell settings put global hide_error_dialogs 1; adb shell pm uninstall $P >/dev/null
num() { adb shell dumpsys package $P | grep -oE "versionCode=[0-9]+" | head -1 | cut -d= -f2; }
apri() { adb shell am start -W -n $P/.Telefono >/dev/null; sleep "$1"; }
# tutto cio' che l'app ha salvato, con l'impronta di ogni file; le cache Android le svuota da solo e non contano
dati() { adb shell "cd /data/data/$P && find . -type f ! -path '*ache*' -exec md5sum {} +" | tr -d '\r' | sort -k2; }
chiavi() { adb shell "cat /data/data/$P/app_webview/*/Local\ Storage/leveldb/*" 2>/dev/null | grep -a -o "tivu\.v3\.[a-zA-Z]*" | sort -u | wc -l; }
adb install "$1" >/dev/null || exit 2; A=$(num); apri 20; adb shell am force-stop $P; sleep 3; D=$(dati); K=$(chiavi); echo "file salvati $(echo "$D" | wc -l), voci di Tivù $K"; vero "la vecchia ha salvato qualcosa" "$([ "$K" -gt 0 ] && echo 1)" "$K"
O=$(adb install -r "$3" 2>&1); vero "un'altra firma viene rifiutata" "$(echo "$O" | grep -q "INSTALL_FAILED_UPDATE_INCOMPATIBLE" && echo 1)" "$O"; vero "e la vecchia resta" "$([ "$(num)" = "$A" ] && echo 1)" "$(num)"
O=$(adb install -r "$2" 2>&1); vero "la nuova si installa sopra" "$(echo "$O" | grep -q Success && echo 1)" "$O"; N=$(num); vero "e' davvero piu' recente" "$([ "$N" -gt "$A" ] && echo 1)" "$A -> $N"
D2=$(dati); vero "i dati sono identici, file per file" "$([ -n "$D" ] && [ "$D" = "$D2" ] && echo 1)" "$(diff <(echo "$D") <(echo "$D2") | head -8 | tr '\n' '·')"
apri 12; vero "si apre" "$([ -n "$(adb shell pidof $P)" ] && echo 1)"; echo "AGGIORNA $A -> $N: $ok ok $ko ko"; [ $ko = 0 ]
