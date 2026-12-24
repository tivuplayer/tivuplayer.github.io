#!/bin/bash
# dirette finte per le prove: HLS H.264 a due qualita', e un DASH di 40 secondi
cd "$(dirname "$0")"; mkdir -p lavoro/live lavoro/dash
[ -f lavoro/dash/d.mpd ] || (cd lavoro/dash && ffmpeg -loglevel error -f lavfi -i "testsrc2=s=640x360:r=25,format=yuv420p" -f lavfi -i sine=440 -t 40 -c:v libx264 -preset ultrafast -g 50 -b:v 600k -c:a aac -f dash -seg_duration 2 -use_template 1 -use_timeline 1 d.mpd)
cd lavoro/live; exec ffmpeg -loglevel error -re -f lavfi -i "testsrc2=s=1280x720:r=25,format=yuv420p" -f lavfi -i sine=330 \
 -filter_complex "[0:v]split=2[a][b];[b]scale=640:360[c]" -map "[a]" -map 1:a -map "[c]" -map 1:a -c:v libx264 -preset ultrafast -tune zerolatency -g 50 -b:v:0 2500k -b:v:1 600k -c:a aac -b:a 96k \
 -f hls -hls_time 2 -hls_list_size 90 -hls_flags delete_segments+independent_segments -var_stream_map "v:0,a:0 v:1,a:1" -master_pl_name master.m3u8 "v%v.m3u8"
