#!/bin/bash
# Prova dell'app per Google TV su un televisore Android finto: si usa solo il telecomando, come sul divano.
# Le prove guardano il diario dell'app («in onda dopo … ms») e lasciano le schermate in prove/lavoro/foto.
cd "$(dirname "$0")"; F=lavoro/foto; mkdir -p $F; P=io.github.tivuplayer.tv; ko=0
adb wait-for-device; adb install -r ../android/app/build/outputs/apk/debug/app-debug.apk || exit 1
adb shell settings put global window_animation_scale 0; adb shell input keyevent KEYCODE_WAKEUP
foto() { adb exec-out screencap -p > "$F/gtv-$1.png"; }; tasto() { adb shell input keyevent "$@"; }
conta() { adb logcat -d -s Tivu:V | grep -c "$1"; }
aspetta() { for i in $(seq 1 ${3:-40}); do [ "$(conta "$1")" -ge "$2" ] && return 0; sleep 0.5; done; return 1; }
vero() { if [ "$2" = 0 ]; then echo "  ok  $1"; else echo "  KO  $1"; ko=1; fi; }
adb reverse tcp:8100 tcp:8100; adb logcat -c; adb shell am start -W -n $P/.Tv --es sito "http://localhost:8100/" | grep -E "TotalTime|Status"
aspetta "in onda" 1 120; vero "si accende e trasmette" $?; sleep 2; foto 1-acceso
sleep 4; tasto KEYCODE_BACK; sleep 1; tasto KEYCODE_DPAD_UP; aspetta "in onda" 2; vero "freccia su: canale dopo" $?; tasto KEYCODE_CHANNEL_UP; aspetta "in onda" 3; vero "CH+: canale dopo" $?; sleep 1; foto 2-canale
tasto KEYCODE_5; sleep 3; aspetta "in onda" 4; vero "tasto 5" $?
tasto KEYCODE_DPAD_RIGHT; sleep 3; foto 3-guida; tasto KEYCODE_BACK; sleep 1; tasto KEYCODE_DPAD_LEFT; sleep 2; foto 4-elenco; tasto KEYCODE_DPAD_DOWN; tasto KEYCODE_DPAD_CENTER; aspetta "in onda" 5; vero "elenco e OK" $?
sleep 6; g=$(conta "video piccolo"); tasto KEYCODE_DPAD_CENTER; sleep 3; foto 5-comandi; tasto KEYCODE_DPAD_RIGHT; sleep 1; tasto KEYCODE_DPAD_CENTER; aspetta "video piccolo" $((g+1)); vero "OK, comandi, Guida TV" $?; sleep 1; g=$(conta "video intero"); tasto KEYCODE_BACK; aspetta "video intero" $((g+1)); vero "Indietro: video di nuovo intero" $?
n=$(conta "in onda"); tasto KEYCODE_HOME; sleep 3; adb shell am start -n $P/.Tv >/dev/null; aspetta "in onda" $((n+1)); vero "si esce e si rientra: riparte" $?; sleep 1; foto 6-rientro
adb logcat -d | grep -A12 "FATAL EXCEPTION" && ko=1; adb logcat -d -s Tivu:V | grep -v "vivo\|attesa" | tail -60 > lavoro/gtv-diario.txt; grep "in onda" lavoro/gtv-diario.txt | tail -8; grep -iE "pagina: .*error" lavoro/gtv-diario.txt | head -5
adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|TOTAL:" | head -1; adb shell dumpsys package $P | grep versionName
# NEL_DIARIO=1: schermate piccole anche nel diario del lavoro (utile dove i file non si possono scaricare)
[ -n "${NEL_DIARIO:-}" ] && for f in $F/gtv-*.png; do ffmpeg -loglevel error -y -i "$f" -vf scale=800:-2 -q:v 7 /tmp/s.jpg && echo "FOTO $(basename "$f" .png) $(base64 -w0 /tmp/s.jpg)"; done
[ $ko = 0 ] && echo "GOOGLE TV: TUTTO A POSTO" || { echo "GOOGLE TV: QUALCOSA NON VA"; tail -40 lavoro/gtv-diario.txt; }; exit $ko
