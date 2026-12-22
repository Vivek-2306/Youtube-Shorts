import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Brand, Scene, ShortProps} from './types';
import {CATEGORY_LABEL, COLORS, MOTION, accentFor, applyTheme} from './theme';
import {useLayout} from './layout';
import {Background} from './components/Background';
import {Header} from './components/Chrome';
import {Captions} from './components/Captions';
import {EnterStyle, SceneFrame, SceneWipe} from './components/SceneFrame';
import {SCENES, outroPress} from './scenes/Scenes';
import {VisualScene, hasVisual} from './visual/VisualScene';
import {STORIES} from './story';
import {AutoStory, autoAccent} from './story/auto/AutoStory';
import {buildTimeline} from './story/auto/timeline';

export type {Scene, ShortProps, Word} from './types';

const ENTERS: EnterStyle[] = ['rise', 'slide', 'zoom'];

// Music: quieter under speech, a little louder between scenes, fades in/out.
const musicVolume = (scenes: Scene[], starts: number[], total: number, fps: number) => {
  const speech = scenes.map((s, i) => {
    const a = starts[i] + s.audioOffsetFrames;
    const end = s.words.length ? s.words[s.words.length - 1].end : (s.durationFrames - s.audioOffsetFrames) / fps;
    return [a, a + Math.round(end * fps)] as const;
  });
  const ramp = Math.round(fps * 0.25);
  return (f: number) => {
    let talk = 0;
    for (const [a, b] of speech) {
      if (f >= a - ramp && f <= b + ramp) {
        const inR = interpolate(f, [a - ramp, a], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        const outR = interpolate(f, [b, b + ramp], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
        talk = Math.max(talk, Math.min(inR, outR));
      }
    }
    const base = 0.16 - 0.1 * talk; // 0.16 between lines, 0.06 under the voice
    const fade = interpolate(f, [0, fps * 0.8, total - fps * 1.5, total], [0, 1, 1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return base * fade;
  };
};

export const Short: React.FC<ShortProps> = ({scenes, channel, brand, category, accent, theme, musicUrl, sfx, story, storyPlan, totalFrames}) => {
  const th = applyTheme(theme); // colours only
  const layout = useLayout();
  const {fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const tale = story && STORIES[story]?.scenes === scenes.length ? STORIES[story] : null;
  const plan = !tale && storyPlan && storyPlan.scenes.length === scenes.length ? storyPlan : null; // written by Claude, checked by the server
  const theAccent = tale?.accent || (plan && autoAccent(plan)) || accent || th?.accent || accentFor(category);
  const theBrand: Brand = {channel: brand?.channel || channel || 'Your Channel', handle: brand?.handle || null, avatarUrl: brand?.avatarUrl || null};

  const starts: number[] = [];
  scenes.reduce((acc, s) => {
    starts.push(acc);
    return acc + s.durationFrames;
  }, 0);
  const lengths = scenes.map((s) => s.durationFrames);
  const total = totalFrames || lengths.reduce((a, b) => a + b, 0);
  const planSounds = React.useMemo(() => (plan ? buildTimeline(plan, scenes, starts, fps).sounds : []), [plan, scenes, fps]);
  const wipeLen = Math.round((MOTION.transition * fps) / 30);

  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg0}}>
      {tale ? <tale.Comp frame={frame} fps={fps} scenes={scenes} starts={starts} total={total} /> : plan ? <AutoStory plan={plan} frame={frame} fps={fps} scenes={scenes} starts={starts} total={total} theme={theme} category={category} sfx={sfx} channel={theBrand.channel} /> : <Background accent={theAccent} sceneStarts={starts} />}
      {(tale ? tale.sounds({scenes, starts, fps}) : planSounds).map((s, k) => sfx?.[s.name] ? (
        <Sequence key={`story${k}`} from={s.frame} durationInFrames={fps} layout="none"><Audio src={sfx[s.name]!} volume={s.volume} /></Sequence>
      ) : null)}
      {musicUrl ? <Audio src={musicUrl} volume={musicVolume(scenes, starts, total, fps)} loop /> : null}

      {scenes.map((scene, i) => {
        const visual = hasVisual(scene);
        const Comp = visual ? VisualScene : SCENES[scene.type] || SCENES.text;
        const isLast = i === scenes.length - 1;
        return (
          <Sequence key={i} from={starts[i]} durationInFrames={scene.durationFrames} name={`${i + 1}. ${scene.type}`}>
            {tale || plan ? null : <SceneFrame
              duration={scene.durationFrames}
              enter={scene.type === 'hook' ? 'zoom' : ENTERS[i % ENTERS.length]}
              push={visual ? 0 : scene.type === 'hook' ? 0.06 : scene.type === 'code' || scene.type === 'terminal' ? 0.012 : 0.025}
              u={layout.u}
              isLast={isLast}
              instant={i === 0}
            >
              <Comp scene={scene} accent={theAccent} layout={layout} brand={theBrand} category={category} index={i} sfx={sfx} />
            </SceneFrame>}
            {scene.audioUrl ? (
              <Sequence from={scene.audioOffsetFrames} layout="none">
                <Audio src={scene.audioUrl} />
              </Sequence>
            ) : null}
            <Captions
              words={scene.words}
              narration={scene.narration}
              emphasis={scene.emphasis}
              accent={theAccent}
              offsetFrames={scene.audioOffsetFrames}
              box={layout.caption}
              u={layout.u}
            />
          </Sequence>
        );
      })}

      {/* transitions between scenes */}
      {(tale || plan ? [] : starts.slice(1)).map((st, i) => (
        <Sequence key={`w${i}`} from={Math.max(0, st - Math.round(wipeLen / 2))} durationInFrames={wipeLen} layout="none">
          <SceneWipe accent={theAccent} length={wipeLen} />
          {sfx?.whoosh ? <Audio src={sfx.whoosh} volume={0.22} /> : null}
        </Sequence>
      ))}
      {!tale && !plan && sfx?.pop && scenes.length && scenes[scenes.length - 1].type === 'outro'
        ? Object.entries(outroPress(scenes[scenes.length - 1], fps)).map(([name, at]) => (
            <Sequence key={`press-${name}`} from={starts[scenes.length - 1] + at + 2} durationInFrames={fps} layout="none">
              <Audio src={sfx.pop!} volume={0.3} />
            </Sequence>
          ))
        : null}

      <Header
        brand={theBrand}
        accent={theAccent}
        layout={layout}
        sceneStarts={starts}
        sceneLengths={lengths}
        categoryLabel={category ? CATEGORY_LABEL[category] : undefined}
      />
    </AbsoluteFill>
  );
};
