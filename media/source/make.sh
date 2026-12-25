#!/bin/sh
# Makes the video and its poster again: sh make.sh WORK. WORK is an empty folder outside the repository.
# Needs node 22 or later, ffmpeg with libx264, and Google Chrome. Uses no network.
set -e
here=$(cd "$(dirname "$0")" && pwd)
work=$1
[ -n "$work" ] || { echo "Say where the frames may go: sh make.sh WORK" >&2; exit 1; }
out=${2:-$here/..}
mkdir -p "$work" "$out"
quiet=--disable-warning=MODULE_TYPELESS_PACKAGE_JSON
node $quiet "$here/takes.mjs" "$work/take.json"
node $quiet "$here/sound.mjs" "$work"
node $quiet "$here/render.mjs" "$work" 3
ffmpeg -v error -y -framerate 30 -i "$work/frames/%04d.png" -i "$work/sound.wav" -threads 4 \
    -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
    -c:v libx264 -profile:v high -preset slow -crf 16 -tune animation -refs 4 -level 4.1 -maxrate 6M -bufsize 12M -g 60 -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$out/ops-floor-attract.mp4"
cp "$work/frames/0076.png" "$out/ops-floor-attract.png" # the title has landed, and the sweep of color goes over the floor
