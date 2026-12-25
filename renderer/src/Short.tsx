import React from 'react';
import {AbsoluteFill, Audio, Freeze, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Brand, Scene, ShortProps} from './types';
import {CATEGORY_LABEL, COLORS, MOTION, accentFor, applyTheme} from './theme';
import type {SceneProps} from './scenes/common';
import {LayoutContext, useLayout, withTitleBand} from './layout';
import {TitleBand} from './components/TitleBand';
import {Background} from './components/Background';
import {Header} from './components/Chrome';
import {Captions} from './components/Captions';
import {EnterStyle, SceneFrame, SceneWipe} from './components/SceneFrame';
import {SCENES} from './scenes/Scenes';
import {VisualScene, hasVisual} from './visual/VisualScene';
import {STORIES} from './story';
import {AutoStory, autoAccent} from './story/auto/AutoStory';
import {LOOP_FRAMES, buildTimeline} from './story/auto/timeline';
import {LightLeak, seedOf} from './components/LightLeak';
import {classicLook, lookFor} from './looks';
import {CameraWorld, cameraAt} from './looks/Camera';
import {Presenter, captionBoxWith} from './presenter/Presenter';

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

export const Short: React.FC<ShortProps> = ({scenes, channel, brand, category, accent, theme, musicUrl, sfx, story, storyPlan, totalFrames, look: lookId, presenter, screenTitle}) => {
  const th = applyTheme(theme); // colours only
  const baseLayout = useLayout();
  const {fps, width: W, height: H} = useVideoConfig();
  const frame = useCurrentFrame();
  const tale = story && STORIES[story]?.scenes === scenes.length ? STORIES[story] : null;
  const plan = !tale && storyPlan && storyPlan.scenes.length === scenes.length ? storyPlan : null; // written by Claude, checked by the server
  const look = tale || plan ? classicLook : lookFor(lookId);
  const title = !tale && !plan && screenTitle ? screenTitle : '';   // V4: title band for the whole video (slides)
  const layout = title ? withTitleBand(baseLayout) : baseLayout;
  if (look.colors) Object.assign(COLORS, look.colors);
  const theAccent = tale?.accent || (plan && autoAccent(plan)) || look.accent || accent || th?.accent || accentFor(category);
  const pan = look.camera === 'pan' && scenes.length > 1;
  const World = look.camera === 'map' && look.World && scenes.length > 2 ? look.World : null;   // the look draws every scene itself
  const compFor = (s: Scene): React.FC<SceneProps> => (hasVisual(s) ? VisualScene : look.scenes[s.type] || SCENES[s.type] || SCENES.text);
  const theBrand: Brand = {channel: brand?.channel || channel || 'Your Channel', handle: brand?.handle || null, avatarUrl: brand?.avatarUrl || null};

  const starts: number[] = [];
  scenes.reduce((acc, s) => {
    starts.push(acc);
    return acc + s.durationFrames;
  }, 0);
  const lengths = scenes.map((s) => s.durationFrames);
  const bit = presenter === 'bit' && !tale && !plan && layout.orientation === 'portrait';   // the on-screen host
  const total = totalFrames || lengths.reduce((a, b) => a + b, 0);
  const planSounds = React.useMemo(() => (plan ? buildTimeline(plan, scenes, starts, fps).sounds : []), [plan, scenes, fps]);
  const wipeLen = Math.round((MOTION.transition * fps) / 30);
  const leakSeed = React.useMemo(() => seedOf(scenes.map((s) => s.narration).join(' ')), [scenes]);
  const cam = pan ? cameraAt(frame, starts, W, H, fps) : undefined;
  const bgProps = {accent: theAccent, sceneStarts: starts, scenes, channel: theBrand.channel, category};
  const sceneEl = (i: number, patch?: Partial<Scene>) => React.createElement(compFor(scenes[i]), {scene: patch ? {...scenes[i], ...patch} : scenes[i], accent: theAccent, layout, brand: theBrand, category, index: i, sfx});

  return (
    <LayoutContext.Provider value={layout}>
    <AbsoluteFill style={{backgroundColor: COLORS.bg0}}>
      {tale ? <tale.Comp frame={frame} fps={fps} scenes={scenes} starts={starts} total={total} /> : plan ? <AutoStory plan={plan} frame={frame} fps={fps} scenes={scenes} starts={starts} total={total} theme={theme} category={category} sfx={sfx} channel={theBrand.channel} /> : <look.Background {...bgProps} cam={cam} />}
      {(tale ? tale.sounds({scenes, starts, fps}) : planSounds).map((s, k) => sfx?.[s.name] ? (
        <Sequence key={`story${k}`} from={s.frame} durationInFrames={2 * fps} layout="none"><Audio src={sfx[s.name]!} volume={s.volume} /></Sequence>
      ) : null)}
      {musicUrl ? <Audio src={musicUrl} volume={musicVolume(scenes, starts, total, fps)} loop /> : null}

      {pan ? <CameraWorld starts={starts} lengths={lengths} accent={theAccent} u={layout.u} look={look} render={sceneEl} /> : null}
      {World ? <World scenes={scenes} starts={starts} lengths={lengths} accent={theAccent} layout={layout} sfx={sfx} renderScene={sceneEl} /> : null}
      {scenes.map((scene, i) => {
        const visual = hasVisual(scene);
        const isLast = i === scenes.length - 1;
        return (
          <Sequence key={i} from={starts[i]} durationInFrames={scene.durationFrames} name={`${i + 1}. ${scene.type}`}>
            {tale || plan || pan || World ? null : <SceneFrame
              duration={scene.durationFrames}
              enter={scene.type === 'hook' ? 'zoom' : ENTERS[i % ENTERS.length]}
              push={visual ? 0 : scene.type === 'hook' ? 0.06 : scene.type === 'code' || scene.type === 'terminal' ? 0.012 : 0.025}
              u={layout.u}
              isLast={isLast}
              instant={i === 0}
            >
              {sceneEl(i)}
            </SceneFrame>}
            {scene.audioUrl ? (
              <Sequence from={scene.audioOffsetFrames} layout="none">
                <Audio src={scene.audioUrl} />
              </Sequence>
            ) : null}
            <AbsoluteFill style={{opacity: isLast ? interpolate(frame, [total - LOOP_FRAMES, total - 6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1}}>
            <Captions
              words={scene.words}
              narration={scene.narration}
              emphasis={scene.emphasis}
              accent={theAccent}
              offsetFrames={scene.audioOffsetFrames}
              box={bit ? captionBoxWith(layout) : layout.caption}
              u={layout.u}
              variant={look.caption}
            />
            </AbsoluteFill>
          </Sequence>
        );
      })}

      {look.Overlay ? <look.Overlay {...bgProps} cam={cam} frame={frame} total={total} /> : null}

      {/* transitions between scenes */}
      {(tale || plan ? [] : starts.slice(1)).map((st, i) => (
        <Sequence key={`w${i}`} from={Math.max(0, st - Math.round(wipeLen / 2))} durationInFrames={wipeLen} layout="none">
          {pan || World ? null : <SceneWipe accent={theAccent} length={wipeLen} />}
          {i % 2 ? (sfx?.swish ? <Audio src={sfx.swish} volume={0.16} /> : null) : sfx?.whoosh ? <Audio src={sfx.whoosh} volume={0.22} /> : null}
        </Sequence>
      ))}
      {/* light leaks on the two cuts that matter most: out of the hook, and into the closing scenes */}
      {[starts[1], starts[scenes.length - 2]].filter((st, k, a) => st > 0 && a.indexOf(st) === k).map((st, k) => (
        <Sequence key={`leak${k}`} from={Math.max(0, st - 8)} durationInFrames={26} layout="none">
          <LightLeak length={26} seed={leakSeed + k * 3} strength={k ? 0.6 : 0.8} />
        </Sequence>
      ))}

      {/* slides: the first frame fades back in at the end, so the replay is seamless (stories do this in AutoStory) */}
      {!tale && !plan && scenes.length > 1 ? (
        <Sequence from={total - LOOP_FRAMES} durationInFrames={LOOP_FRAMES} layout="none">
          <AbsoluteFill style={{opacity: interpolate(frame, [total - LOOP_FRAMES, total - 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
            <look.Background {...bgProps} cam={pan ? {x: 0, y: 0, z: 1} : undefined} />
            <Freeze frame={0}>
              {World ? <World scenes={scenes} starts={starts} lengths={lengths} accent={theAccent} layout={layout} renderScene={sceneEl} /> : pan ? <AbsoluteFill>{sceneEl(0)}</AbsoluteFill> : <SceneFrame duration={scenes[0].durationFrames} enter="zoom" push={0.06} u={layout.u} isLast={false} instant>
                {sceneEl(0)}
              </SceneFrame>}
            </Freeze>
          </AbsoluteFill>
        </Sequence>
      ) : null}

      {/* the presenter (slides videos only): over the loop overlay, so it is the same on the first and last frame */}
      {bit ? <Presenter scenes={scenes} starts={starts} total={total} layout={layout} /> : null}

      {title && layout.title ? <TitleBand text={title} box={layout.title} u={layout.u} accent={theAccent} /> : null}

      <Header
        brand={theBrand}
        accent={theAccent}
        layout={layout}
        sceneStarts={starts}
        sceneLengths={lengths}
        categoryLabel={category ? CATEGORY_LABEL[category] : undefined}
      />
    </AbsoluteFill>
    </LayoutContext.Provider>
  );
};
