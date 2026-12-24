#!/bin/bash
# Google Play Services si riavvia da solo ogni tanto (aggiornamenti): Tivù deve restare aperta. Serve un emulatore «google_apis» (si puo' diventare root).
# Uso: prove/android-servizi.sh file.apk [nome] [pacchetto/attivita']
Q=${3:-io.github.tivuplayer.telefono/.Telefono}; P=${Q%%/*}; N=${2:-app}; ok=0; ko=0
vero() { if [ "$2" = 1 ]; then ok=$((ok+1)); echo "  ok   $N: $1"; else ko=$((ko+1)); echo "  KO   $N: $1 $3"; fi; }
adb root >/dev/null; sleep 4; adb wait-for-device; adb shell id | grep -q 'uid=0' && ROOT=1; echo "MODO ${ROOT:+root}${ROOT:-senza root: si ferma Play Services}"; adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed
adb shell pm uninstall $P >/dev/null; adb install -r "$1" >/dev/null || exit 2; adb logcat -c; adb logcat -b events -c
conta() { adb shell dumpsys activity providers | grep -E -- "->.*$P" | grep -oE " s[0-9]+/[0-9]+ u[0-9]+/[0-9]+" | sort -u | tr '\n' ' '; }   # s = legami forti: con uno solo di questi si viene chiusi insieme a Play Services
adb shell am force-stop $P; sleep 1; adb shell am start -W -n $Q >/dev/null; t0=$(date +%s); while [ $(( $(date +%s) - t0 )) -lt 32 ]; do echo "NEL TEMPO $N $(( $(date +%s) - t0 )) s: $(conta)"; sleep 2; done
for giro in 1 2 3; do
  adb shell am force-stop $P; sleep 1; adb shell am start -W -n $Q >/dev/null; sleep $((giro * 8)); A=$(adb shell pidof $P); G=$(adb shell pidof com.google.android.gms.persistent)
  L=$(conta); if [ "$ROOT" = 1 ]; then adb shell kill -9 $G; else adb shell am force-stop com.google.android.gms; fi; sleep 6; D=$(adb shell pidof $P); G2=$(adb shell pidof com.google.android.gms.persistent)
  echo "RIAVVIO $N dopo $((giro * 8)) s: Play Services ${G:-assente} -> ${G2:-assente}, legami$L"; [ -n "$G" ] && [ "$G" != "$G2" ] || { vero "la prova vale: Play Services si e' riavviato davvero" 0 "[$G -> $G2, $(adb shell id | cut -c1-40)]"; continue; }
  [ -n "$A" ] && [ "$A" = "$D" ] && r=1 || r=0; vero "Play Services si riavvia dopo $((giro * 8)) s, Tivù resta aperta" $r "[$A -> $D, gms $G, legami$L]"
done
adb logcat -d -b events | grep -E "am_kill|am_proc_died|am_anr" | grep $P | cut -c1-260 | sed 's/^/DIARIO /'
adb shell dumpsys package com.google.android.webview | grep -m1 versionName | sed 's/^/WEBVIEW /'
echo "SERVIZI $N $ok ok $ko ko"; [ $ko = 0 ]
