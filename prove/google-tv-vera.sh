#!/bin/bash
# L'APK da distribuire (quello ridotto e firmato), col sito vero e i canali veri, su un televisore Android finto.
cd "$(dirname "$0")"; F=lavoro/foto; mkdir -p $F; P=io.github.tivuplayer.tv; ko=0
adb wait-for-device; adb install -r ../android/app/build/outputs/apk/release/app-release.apk || exit 1; adb shell input keyevent KEYCODE_WAKEUP
tasto() { adb shell input keyevent "$@"; }; conta() { adb logcat -d -s Tivu:V | grep -c "$1"; }; vero() { if [ "$2" = 0 ]; then echo "  ok  $1"; else echo "  KO  $1"; ko=1; fi; }
aspetta() { for i in $(seq 1 ${3:-40}); do [ "$(conta "$1")" -ge "$2" ] && return 0; sleep 0.5; done; return 1; }
foto() { adb exec-out screencap -p > "$F/vera-$1.png"; ffmpeg -loglevel error -y -i "$F/vera-$1.png" -vf scale=800:-2 -q:v 7 /tmp/s.jpg && echo "FOTO vera-$1 $(base64 -w0 /tmp/s.jpg)"; }
adb logcat -c; adb shell am start -W -n $P/.Tv | grep -E "TotalTime|Status"; aspetta "apri " 1 80; vero "si apre sul sito vero" $?; sleep 12; tasto KEYCODE_BACK; sleep 1
for n in 7 9 45; do for c in $(echo $n | grep -o .); do tasto KEYCODE_$c; done; sleep 12; done; aspetta "in onda" 1 10; vero "almeno un canale vero trasmette" $?; foto canale; tasto KEYCODE_DPAD_RIGHT; sleep 4; foto guida; aspetta "video piccolo" 1 6; vero "guida col video piccolo" $?; tasto KEYCODE_BACK
adb logcat -d | grep -A12 "FATAL EXCEPTION" && ko=1; [ $ko = 0 ] || adb logcat -d -b events | grep -E "am_kill|am_proc_died|am_anr|wm_finish_activity" | grep $P | cut -c1-260; adb logcat -d -s Tivu:V | grep -E "in onda|errore ERR|apri|pagina" | cut -c1-200 | tail -20; [ $ko = 0 ] && echo "APK VERO: TUTTO A POSTO" || echo "APK VERO: QUALCOSA NON VA"; exit $ko
