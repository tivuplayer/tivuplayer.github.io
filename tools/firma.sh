#!/bin/bash
# La firma delle app Android. Uso, dai lavori di GitHub:
#   KS=... KP=... tools/firma.sh prepara      dai segreti TIVU_KS_B64 e TIVU_KS_PASS prepara la chiave per gradle, dopo averla controllata
#   tools/firma.sh prepara                    senza segreti: una chiave usa e getta, fatta allo stesso modo
#   tools/firma.sh controlla file.apk         l'APK e' firmato, e se c'e' la chiave vera con quella e non con un'altra
# L'impronta qui sotto e' pubblica (si legge in ogni APK): serve a non distribuire mai un file firmato con la chiave sbagliata,
# che chi ha gia' l'app non potrebbe installarci sopra. La chiave invece non va MAI messa nel repository.
IMPRONTA=46B390557BBEF233364EB26C75F2731DAE0BF7B594D73DC18CDADD1D04DD6AA5
D=${RUNNER_TEMP:-/tmp}; errore() { echo "::error::Firma: $1"; exit 1; }
case "$1" in
prepara)
  # incollando capita di aggiungere spazi o righe vuote: nella chiave e nella password non ce ne sono mai
  KS=$(printf %s "$KS" | tr -d '[:space:]'); KP=$(printf %s "$KP" | tr -d '[:space:]'); F="$D/tivu.jks"; umask 077; rm -f "$F"
  if [ -z "$KS$KP" ]; then
    echo "nessuna chiave nei segreti: firma provvisoria"; KP=provvisoria
    keytool -genkeypair -storetype PKCS12 -keystore "$F" -alias tivu -keyalg RSA -keysize 2048 -validity 3650 -dname CN=Provvisoria -storepass $KP -keypass $KP >/dev/null 2>&1 || errore "keytool non va"
  else
    [ -n "$KS" ] || errore "manca il segreto TIVU_KS_B64"; [ -n "$KP" ] || errore "manca il segreto TIVU_KS_PASS"
    [ ${#KP} -lt 200 ] || errore "i due segreti sono scambiati: in TIVU_KS_PASS va il testo corto, in TIVU_KS_B64 quello lungo"
    [ ${#KS} -gt 200 ] || errore "in TIVU_KS_B64 va il testo lungo, quello corto e' la password"
    echo "::add-mask::$KP"
    printf %s "$KS" | base64 -d > "$F" 2>/dev/null || errore "TIVU_KS_B64 non e' stato copiato per intero"
    export KP; I=$(keytool -list -v -keystore "$F" -alias tivu -storepass:env KP 2>/dev/null | sed -n 's/^.*SHA256: *//p' | head -1 | tr -d ': ')
    [ -n "$I" ] || errore "la chiave non si apre: TIVU_KS_PASS sbagliata o TIVU_KS_B64 copiato a meta'"
    [ "$I" = "$IMPRONTA" ] || errore "e' un'altra chiave, non quella di Tivù"
    echo "chiave di Tivù: controllata"; echo "TIVU_VERA=1" >> "$GITHUB_ENV"
  fi
  { echo "TIVU_KS_FILE=$F"; echo "TIVU_KS_PASS=$KP"; } >> "$GITHUB_ENV";;
controlla)
  A=$(ls -d "${ANDROID_HOME:-/usr/local/lib/android/sdk}"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1); A=${A:-apksigner}; O=$("$A" verify --print-certs "$2" 2>&1) || { echo "$O" | head -5; errore "$2 non e' firmato"; }
  I=$(echo "$O" | sed -n 's/^.*certificate SHA-256 digest: *//p' | head -1 | tr a-f A-F); echo "firma di $2: $I"
  if [ "$TIVU_VERA" = 1 ]; then [ "$I" = "$IMPRONTA" ] || errore "$2 non ha la firma di Tivù"; echo "e' la firma di Tivù"; fi;;
*) echo "uso: $0 prepara | controlla file.apk"; exit 2;;
esac
