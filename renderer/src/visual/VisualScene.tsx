// Host for a "visual" scene: heading on top, the animated visual in the middle, a step caption below.
// The visual's steps are timed from the narration (word timestamps), so what you see matches what you hear.
import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ContentBox, SceneProps, useHeading} from '../scenes/common';
import {speechEnd} from '../timing';
import {springAt} from '../motion';
import {withAlpha} from '../theme';
import {SIMS, STEP_TAGS} from './sims';
import {VISUALS} from './registry';
import {beatPins, stepTimes, Pin} from './timeline';
import {StepCaption, VisualProps, ease, lerp} from './parts';
import {stepSounds} from './sfx';
import {ToonScene} from './toon/ToonScene';
import {AnimeScene} from './anime/AnimeScene';

export const hasVisual = (scene: SceneProps['scene']) => !!(scene.visual && VISUALS[scene.visual.component] && SIMS[scene.visual.component]);

export const VisualScene: React.FC<SceneProps> = ({scene, accent, layout, sfx}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content, orientation} = layout;
  const v = scene.visual!;
  const def = VISUALS[v.component];
  const steps = useMemo(() => SIMS[v.component](v.props), [v]);
  const fullScreen = v.component === 'toon.scene' || v.component === 'anime.scene';
  // word times counted from the start of the scene (for lip sync)
  const spoken = useMemo(() => scene.words.map((w) => ({...w, start: w.start + scene.audioOffsetFrames / fps, end: w.end + scene.audioOffsetFrames / fps})), [scene.words, scene.audioOffsetFrames, fps]);

  // ---- timing: beats ("start"/"step"/"end" on a phrase) + per-step `on` phrases -> start frames
  const times = useMemo(() => {
    const n = steps.length;
    const pins: Pin[] = beatPins(v.beats || [], steps, STEP_TAGS[v.component]);
    steps.forEach((s, k) => s.on && pins.push({step: k, on: s.on}));
    const end = speechEnd(scene.words, (scene.durationFrames - scene.audioOffsetFrames) / fps);
    const at = stepTimes(n, scene.words, pins, end).map((t) => scene.audioOffsetFrames + Math.round(t * fps));
    if (fullScreen && at.length) at[0] = 0; // someone is already moving on the first frame
    return at;
  }, [steps, v.beats, scene.words, scene.durationFrames, scene.audioOffsetFrames, fps]);

  const sounds = useMemo(() => {
    const tagOf = STEP_TAGS[v.component] || (() => '');
    return stepSounds(steps.map((s) => tagOf(s)), times, fps, scene.durationFrames);
  }, [steps, times, fps, scene.durationFrames, v.component]);

  let i = -1;
  for (let k = 0; k < times.length; k++) if (frame >= times[k]) i = k;
  const p = i < 0 ? 0 : Math.min(1, (frame - times[i]) / Math.max(1, def.transition * fps));
  const stepEnd = i < 0 ? times[0] : i + 1 < times.length ? times[i + 1] : scene.durationFrames;
  const q = i < 0 ? 0 : Math.min(1, (frame - times[i]) / Math.max(1, stepEnd - times[i]));

  // ---- layout: heading, stage, caption
  const h = useHeading(scene, layout, accent, {max: 64, maxLines: 2});
  const gap = 28 * u;
  const capH = 96 * u;
  const stage = {left: content.left, top: content.top + (h.el ? h.height + gap : 0), width: content.width, height: content.height - (h.el ? h.height + gap : 0) - capH - gap};
  const enter = springAt(frame, fps, 3, 'soft');
  const uV = orientation === 'portrait' ? u * 1.3 : u; // phones: bigger labels, pointers and nodes
  const vp: VisualProps = {props: v.props, steps, i, p, q, W: stage.width, H: stage.height, u: uV, accent, portrait: orientation === 'portrait', enter, frame, fps};

  // ---- camera: gentle push, or focus on the active part of the visual
  let scale = 1 + 0.025 * interpolate(frame, [0, scene.durationFrames], [0, 1]);
  let tx = 0, ty = 0;
  if (v.camera === 'focus' && def.focus) {
    const f = def.focus(vp);
    const prevF = i > 0 ? def.focus({...vp, i: i - 1}) : null;
    const k = ease(p);
    const fx = f ? (prevF ? lerp(prevF.x, f.x, k) : f.x) : stage.width / 2;
    const fy = f ? (prevF ? lerp(prevF.y, f.y, k) : f.y) : stage.height / 2;
    const z = f ? 1.12 : 1;
    scale *= z;
    tx = (stage.width / 2 - fx) * (z - 1) / z * 1.0;
    ty = (stage.height / 2 - fy) * (z - 1) / z * 1.0;
  } else if (v.camera === 'static') scale = 1;

  // results land with a quick camera punch and a flash of the accent colour (same steps that play the chime)
  const punch = sounds.reduce((m, x) => {
    const d = frame - x.frame;
    return x.name !== 'chime' || d < 0 ? m : Math.max(m, Math.min(1, d / 3) * Math.exp(-Math.max(0, d - 3) / (0.22 * fps)));
  }, 0);
  if (v.camera !== 'static') scale *= 1 + 0.045 * punch;

  const effects = sounds.filter((s) => sfx?.[s.name]).map((s, k) => (
    <Sequence key={`sfx${k}`} from={s.frame} durationInFrames={fps} layout="none">
      <Audio src={sfx![s.name]!} volume={s.volume} />
    </Sequence>
  ));
  if (fullScreen) {
    return (
      <>
        {v.component === 'anime.scene'
          ? <AnimeScene props={v.props} steps={steps} times={times} words={spoken} frame={frame} duration={scene.durationFrames} accent={accent} u={u} />
          : <ToonScene props={v.props} steps={steps} times={times} frame={frame} duration={scene.durationFrames} accent={accent} u={u} />}
        {h.el ? <ContentBox box={{...content, height: h.height + 10 * u}}><div style={{filter: `drop-shadow(0 ${3 * u}px ${8 * u}px rgba(0,0,0,0.8))`}}>{h.el}</div></ContentBox> : null}
        {effects}
      </>
    );
  }

  const Comp = def.Comp;
  return (
    <>
      {punch > 0.01 ? <AbsoluteFill style={{background: `radial-gradient(circle at 50% 42%, ${withAlpha(accent, 0.3 * punch)} 0%, transparent 60%)`}} /> : null}
      {h.el ? (
        <ContentBox box={{...content, height: h.height + 10 * u}}>
          {h.el}
        </ContentBox>
      ) : null}
      <div style={{position: 'absolute', left: stage.left, top: stage.top, width: stage.width, height: stage.height, transform: `scale(${scale}) translate(${tx}px, ${ty}px)`, transformOrigin: '50% 50%'}}>
        <Comp {...vp} />
      </div>
      <StepCaption
        text={i >= 0 ? steps[i].caption : ''}
        prevText={i > 0 ? steps[i - 1].caption : ''}
        p={i >= 0 ? Math.min(1, (frame - times[i]) / (0.4 * fps)) : 1}
        box={{left: content.left, top: stage.top + stage.height + gap, width: content.width, height: capH}}
        u={uV}
        accent={accent}
        enter={enter}
      />
      {effects}
    </>
  );
};
