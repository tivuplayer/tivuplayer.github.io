#!/bin/bash
# Google Play Services si riavvia da solo ogni tanto (aggiornamenti): Tivù deve restare aperta. Serve un emulatore «google_apis» (si puo' diventare root).
# Uso: prove/android-servizi.sh file.apk [nome]
P=io.github.tivuplayer.telefono; N=${2:-app}; ok=0; ko=0
vero() { if [ "$2" = 1 ]; then ok=$((ok+1)); echo "  ok   $N: $1"; else ko=$((ko+1)); echo "  KO   $N: $1 $3"; fi; }
adb root >/dev/null; sleep 4; adb wait-for-device; adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed
adb shell pm uninstall $P >/dev/null; adb install -r "$1" >/dev/null || exit 2; adb logcat -c; adb logcat -b events -c
legami() { adb shell dumpsys activity processes $P | grep -A12 -E "conProviders|Published Prov|Connected Prov" | grep -iE "font|gms" | cut -c1-220; adb shell dumpsys activity providers | grep -iE -A25 "FontsProvider" | grep -E "$P|FontsProvider" | sort -u | cut -c1-220 | head -8; }
for giro in 1 2 3; do
  adb shell am force-stop $P; sleep 1; adb shell am start -W -n $P/.Telefono >/dev/null; sleep $((giro * 8)); A=$(adb shell pidof $P); G=$(adb shell pidof com.google.android.gms.persistent)
  echo "LEGAMI $N giro $giro (dopo $((giro * 8)) s)"; legami | sed 's/^/LEGAMI   /'
  adb shell kill -9 $G; sleep 6; D=$(adb shell pidof $P); [ -n "$A" ] && [ "$A" = "$D" ] && r=1 || r=0; vero "Play Services si riavvia dopo $((giro * 8)) s, Tivù resta aperta" $r "[$A -> $D, gms $G]"
done
adb logcat -d -b events | grep -E "am_kill|am_proc_died|am_anr" | grep $P | cut -c1-260 | sed 's/^/DIARIO /'
adb logcat -d | grep "RESOLVER" | cut -c34-1500 | sort | uniq -c | sort -rn | head -${RIGHE:-0}
echo "SERVIZI $N $ok ok $ko ko"; [ $ko = 0 ]
