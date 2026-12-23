#!/usr/bin/env bash
# Builds the short sound effects the videos use, from pure maths with ffmpeg (no downloads, no licences).
# Output: data/sfx/*.mp3 (whoosh, pop, tick, chime, buzz, swish, riser, impact, ding, wrong, typing, click, glitch, stamp, sparkle). Re-run any time; existing files are overwritten.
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
# ---- more sounds, so videos don't all sound alike (the renderer picks them by what happens on screen)
# a fast, tight swish (quick cuts)
mk swish 0.28 "anoisesrc=d=0.28:c=white:a=0.5" \
  "bandpass=f=2600:width_type=o:w=1.6,afade=t=in:d=0.1:curve=qsin,afade=t=out:st=0.1:d=0.18:curve=qsin,volume=2.5"
# tension before a reveal: noise and a tone that both climb for 1.2 s
mk riser 1.2 "aevalsrc=0.6*sin(2*PI*(220*t+260*t*t))*t/1.2:s=44100:d=1.2" \
  "afade=t=in:d=0.3,afade=t=out:st=1.12:d=0.08"
# a heavy hit: sub-bass thump with a short noise crack (crash, shock, big number)
mk impact 0.7 "aevalsrc=0.6*sin(2*PI*(55*t+40*(1-exp(-t*18))/18))*exp(-t*6)+0.3*(random(0)*2-1)*exp(-t*40):s=44100:d=0.7" \
  "lowpass=f=4000,afade=t=in:d=0.002"
# correct answer: one bright bell
mk ding 0.8 "aevalsrc=0.5*sin(2*PI*1568*t)*exp(-t*6)+0.2*sin(2*PI*3136*t)*exp(-t*10):s=44100:d=0.8" "afade=t=in:d=0.003"
# wrong answer: two falling tones
mk wrong 0.45 "aevalsrc=0.35*sin(2*PI*(if(lt(t\,0.18)\,392\,311))*t)*(if(lt(t\,0.18)\,1\,exp(-(t-0.18)*7))):s=44100:d=0.45" \
  "lowpass=f=2500,afade=t=in:d=0.005,afade=t=out:st=0.4:d=0.05"
# typing: uneven key clicks for 1.1 s
mk typing 1.1 "aevalsrc=0.6*sin(2*PI*2200*t)*exp(-mod(t+0.013*sin(t*37)\,0.085)*160)*gt(mod(t*11.7\,1)\,0.12):s=44100:d=1.1" \
  "highpass=f=700,afade=t=out:st=1.0:d=0.1"
# a UI click (button, cursor)
mk click 0.05 "aevalsrc=0.8*sin(2*PI*2900*t)*exp(-t*220):s=44100:d=0.05"
# glitch: a stuttering digital burst (bug, error on screen)
mk glitch 0.4 "aevalsrc=0.4*(2*gt(sin(2*PI*(180+600*floor(mod(t*40\,4)))*t)\,0)-1)*gt(mod(t*23\,1)\,0.35)*exp(-t*3):s=44100:d=0.4" \
  "lowpass=f=5000,afade=t=out:st=0.33:d=0.07"
# a stamp landing (verdict): low thud plus a paper slap
mk stamp 0.35 "aevalsrc=0.8*sin(2*PI*(90*t+30*(1-exp(-t*30))/30))*exp(-t*14)+0.35*(random(0)*2-1)*exp(-t*60):s=44100:d=0.35" \
  "lowpass=f=3500"
# a sparkle (an "aha" moment)
mk sparkle 0.9 "aevalsrc=0.18*(sin(2*PI*2093*t)*exp(-t*5)+sin(2*PI*2637*t)*exp(-(t-0.08)*5)*gt(t\,0.08)+sin(2*PI*3136*t)*exp(-(t-0.16)*5)*gt(t\,0.16)+sin(2*PI*4186*t)*exp(-(t-0.24)*6)*gt(t\,0.24)):s=44100:d=0.9" \
  "afade=t=in:d=0.003"
echo "Done."
