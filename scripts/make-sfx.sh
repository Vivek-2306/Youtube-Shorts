#!/usr/bin/env bash
# Builds the short sound effects the videos use, from pure maths with ffmpeg (no downloads, no licences).
# Output: data/sfx/{whoosh,pop,tick,chime,buzz}.mp3. Re-run any time; existing files are overwritten.
# Needs ffmpeg with libmp3lame (brew install ffmpeg / apt install ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=data/sfx
mkdir -p "$OUT"

mk() { # name, duration, expression (or a lavfi source with -s), extra filters
  local name=$1 d=$2 src=$3 af=${4:-anull}
  ffmpeg -loglevel error -y -f lavfi -i "$src" -t "$d" \
    -af "$af,aformat=sample_rates=44100:channel_layouts=mono" -c:a libmp3lame -q:a 4 "$OUT/$name.mp3"
  echo "  $OUT/$name.mp3"
}

echo "Building sound effects:"
# scene change: a soft air sweep (pink noise through a band that rises, faded in and out)
mk whoosh 0.5 "anoisesrc=d=0.5:c=pink:a=0.6" \
  "highpass=f=300,lowpass=f=5000,afade=t=in:d=0.22:curve=qsin,afade=t=out:st=0.22:d=0.28:curve=qsin,volume=4"
# something added (push, enqueue, store): a short bubbly pop with a falling pitch
mk pop 0.16 "aevalsrc=0.8*sin(2*PI*(380*t+9*(1-exp(-t*45))))*exp(-t*28):s=44100:d=0.16"
# a step / comparison: a tiny wooden tick
mk tick 0.07 "aevalsrc=0.7*sin(2*PI*1650*t)*exp(-t*90)+0.25*sin(2*PI*3300*t)*exp(-t*140):s=44100:d=0.07"
# found / success: two bell partials (A5 + E6), gently decaying
mk chime 0.9 "aevalsrc=0.45*sin(2*PI*880*t)*exp(-t*4.5)+0.28*sin(2*PI*1318.5*t)*exp(-t*5.5)+0.12*sin(2*PI*2637*t)*exp(-t*9):s=44100:d=0.9" \
  "afade=t=in:d=0.004"
# miss / reject / fail: a short low buzz, softened
mk buzz 0.26 "aevalsrc=0.35*(sin(2*PI*150*t)+0.5*sin(2*PI*157*t)+0.3*sin(2*PI*300*t))*exp(-t*7):s=44100:d=0.26" \
  "lowpass=f=1800,afade=t=in:d=0.01,afade=t=out:st=0.18:d=0.08"
echo "Done."
