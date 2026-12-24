#!/bin/bash
# dirette finte per le prove: HLS H.264 a due qualita', una fuori sincrono, e un DASH di 40 secondi
cd "$(dirname "$0")"; mkdir -p lavoro/live lavoro/dash lavoro/livesinc
[ -f lavoro/dash/d.mpd ] || (cd lavoro/dash && ffmpeg -loglevel error -f lavfi -i "testsrc2=s=640x360:r=25,format=yuv420p" -f lavfi -i sine=440 -t 40 -c:v libx264 -preset ultrafast -g 50 -b:v 600k -c:a aac -f dash -seg_duration 2 -use_template 1 -use_timeline 1 d.mpd)
# una diretta a tracce separate, come la Rai: ogni 4 s un lampo bianco e un fischio, col fischio 1,75 s in anticipo (quanto misurato su Rai 2, fonti.json)
(cd lavoro/livesinc && exec ffmpeg -loglevel error -re -f lavfi -i "color=black:s=640x360:r=25,drawbox=t=fill:color=white:enable='lt(mod(t,4),0.2)',format=yuv420p" -f lavfi -i "aevalsrc='if(lt(mod(t+1.75,4),0.2),0.8*sin(2*PI*880*t),0)':s=48000" -map 0:v -map 1:a -c:v libx264 -preset ultrafast -g 25 -b:v 500k -c:a aac \
 -f hls -hls_time 6 -hls_list_size 10 -hls_flags delete_segments+independent_segments -var_stream_map "v:0,agroup:x a:0,agroup:x,default:yes" -master_pl_name master.m3u8 "s%v.m3u8") &
cd lavoro/live; exec ffmpeg -loglevel error -re -f lavfi -i "testsrc2=s=1280x720:r=25,format=yuv420p" -f lavfi -i sine=330 \
 -filter_complex "[0:v]split=2[a][b];[b]scale=640:360[c]" -map "[a]" -map 1:a -map "[c]" -map 1:a -c:v libx264 -preset ultrafast -tune zerolatency -g 50 -b:v:0 2500k -b:v:1 600k -c:a aac -b:a 96k \
 -f hls -hls_time 2 -hls_list_size 90 -hls_flags delete_segments+independent_segments -var_stream_map "v:0,a:0 v:1,a:1" -master_pl_name master.m3u8 "v%v.m3u8"
