#!/bin/bash
# 25 minuti di trasmissione finta, gia' tutta pronta: passata.js la fa andare in onda e ne pubblica solo l'ultimo tratto.
# Il grigio dell'immagine dice i secondi (da 7 a 247 in 200 s), cosi' si vede dai pixel che punto si sta guardando.
cd "$(dirname "$0")"; [ -f lavoro/passata/pronta ] && exit 0; mkdir -p lavoro/passata/d && cd lavoro/passata || exit 1
ffmpeg -loglevel error -y -f lavfi -i "color=gray:s=320x180:r=10,eq=brightness='mod(t,200)/200*0.8-0.4':eval=frame,format=yuv420p" -f lavfi -i "sine=f=300:r=48000" -t 1500 -filter_complex "[0:v]split=2[a][b];[b]scale=160:90[c]" \
 -map "[a]" -map "[c]" -map 1:a -c:v libx264 -preset ultrafast -tune zerolatency -g 40 -keyint_min 40 -sc_threshold 0 -b:v:0 200k -b:v:1 60k -c:a aac -b:a 48k -f hls -hls_time 4 -hls_list_size 0 -var_stream_map "v:0,agroup:x v:1,agroup:x a:0,agroup:x" -hls_segment_filename "ts%v_%05d.ts" "l%v.m3u8" || exit 1
for i in 0 1 2; do B=(); [ $i = 2 ] && B=(-bsf:a aac_adtstoasc); ffmpeg -loglevel error -y -i l$i.m3u8 -c copy "${B[@]}" -f hls -hls_time 4 -hls_list_size 0 -hls_segment_type fmp4 -hls_fmp4_init_filename i$i.mp4 -hls_segment_filename "m${i}_%05d.m4s" m$i.m3u8 & done
ffmpeg -loglevel error -y -i l2.m3u8 -c copy -f adts a.adts &
(cd d && ffmpeg -loglevel error -y -i ../l0.m3u8 -i ../l2.m3u8 -map 0:v -map 1:a -c copy -tag:v avc1 -tag:a mp4a -bsf:a aac_adtstoasc -f dash -seg_duration 4 -use_template 1 -use_timeline 0 -init_seg_name 'i$RepresentationID$.mp4' -media_seg_name 'c$RepresentationID$-$Number%05d$.m4s' x.mpd) &
if [ -n "$VP9" ]; then   # per i motori d'epoca, che non hanno H.264 (vecchi-capo.js)
  ffmpeg -loglevel error -y -i l0.m3u8 -i l2.m3u8 -map 0:v -map 1:a -vf scale=160:90 -c:v libvpx-vp9 -deadline realtime -cpu-used 8 -row-mt 1 -b:v 60k -g 40 -keyint_min 40 -c:a libopus -b:a 32k -ar 48000 -f hls -hls_time 4 -hls_list_size 0 -hls_segment_type fmp4 -hls_fmp4_init_filename iw.mp4 -hls_segment_filename 'w_%05d.m4s' w.m3u8
  ffmpeg -loglevel error -y -i w.m3u8 -an -c copy -f hls -hls_time 4 -hls_list_size 0 -hls_segment_type fmp4 -hls_fmp4_init_filename iz.mp4 -hls_segment_filename 'z_%05d.m4s' z.m3u8
fi
wait; [ -f d/x.mpd ] && [ -s a.adts ] && [ -f m2.m3u8 ] && touch pronta
