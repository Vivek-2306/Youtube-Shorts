import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONT, RADIUS, TYPE, WEIGHT, CATEGORY_LABEL, withAlpha} from '../theme';
import {estimateLines, fitFont} from '../layout';
import {springAt, progress} from '../motion';
import {AnimatedTitle, Card, HighlightText, Kicker, KineticTitle} from '../components/Text';
import {Hero3D, pickArt} from '../components/Illustrations';
import {BellIcon, CheckIcon, ThumbIcon} from '../components/Icons';
import {AnimatedCounter} from '../components/Counter';
import {FlowDiagram} from '../components/FlowDiagram';
import {CodeBlock, Terminal} from '../components/CodeBlock';
import {Avatar} from '../components/Chrome';
import {norm} from '../timing';
import {Body, ContentBox, SceneProps, useCueFrames, useHeading, useSpeech} from './common';


// ---------------------------------------------------------------- hook
// Frame each headline word is spoken. Words the narrator never says follow the word before them.
const titleHits = (heading: string, scene: SceneProps['scene'], fps: number) => {
  const spoken = scene.words.map((w) => norm(w.text));
  let from = 0;
  let last = scene.audioOffsetFrames;
  return heading.split(/\s+/).filter(Boolean).map((w) => {
    const k = norm(w);
    const idx = k ? spoken.findIndex((x, i) => i >= from && i < from + 4 && x === k) : -1;
    if (idx >= 0) {
      from = idx + 1;
      last = scene.audioOffsetFrames + Math.round(scene.words[idx].start * fps) - 1;
    } else last += Math.round(fps * 0.12);
    return last;
  });
};

export const HookScene: React.FC<SceneProps> = ({scene, accent, layout, category}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content, orientation} = layout;
  const heading = scene.heading || scene.narration;
  const wide = orientation !== 'portrait';
  const art = pickArt(heading, scene.narration, category);
  const heroSize = wide ? Math.min(content.height * 0.86, content.width * 0.36) : 540 * u;
  const textW = wide ? content.width - heroSize - 70 * u : content.width;
  const textH = wide ? content.height * 0.72 : content.height - heroSize - 170 * u - (scene.text ? 130 * u : 0);
  const size = fitFont(heading, 116 * u, 56 * u, textW, textH, 1.1, 0.58);
  const isQuestion = /\?\s*$/.test(heading);
  const qs = springAt(frame, fps, 0, 'soft');
  const label = category ? CATEGORY_LABEL[category] : '';
  const words = heading.split(/\s+/).filter(Boolean);
  const hits = titleHits(heading, scene, fps);
  const em = new Set((scene.emphasis || []).flatMap((e) => String(e).split(/\s+/)).map(norm));
  // small camera shake each time an emphasised word lands
  const shake = words.reduce((m, w, i) => (em.has(norm(w)) && frame >= hits[i] ? Math.max(m, Math.exp(-(frame - hits[i]) / (fps * 0.1))) : m), 0);
  return (
    <>
      {isQuestion ? (
        <div
          style={{
            position: 'absolute',
            right: -40 * u,
            top: content.top + content.height * 0.05,
            fontFamily: FONT,
            fontWeight: WEIGHT.black,
            fontSize: 760 * u,
            lineHeight: 1,
            color: withAlpha(accent, 0.07),
            transform: `rotate(${interpolate(qs, [0, 1], [-25, 10])}deg) scale(${0.7 + 0.3 * qs})`,
          }}
        >
          ?
        </div>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: content.left,
          top: content.top,
          width: content.width,
          height: content.height,
          display: 'flex',
          flexDirection: wide ? 'row-reverse' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: (wide ? 70 : 50) * u,
          transform: `translate(${Math.sin(frame * 2.3) * 9 * u * shake}px, ${Math.cos(frame * 1.7) * 9 * u * shake}px)`,
        }}
      >
        <Hero3D name={art} size={heroSize} accent={accent} instant icon={scene.icon} />
        <div style={{width: textW, display: 'flex', flexDirection: 'column', gap: 30 * u}}>
          {label ? <Kicker text={label} accent={accent} u={u} delay={-20} /> : null}
          <KineticTitle text={heading} size={size} accent={accent} emphasis={scene.emphasis} hits={hits} />
          {scene.text ? (
            <div style={{opacity: progress(frame, fps * 0.9, fps * 1.3)}}>
              <HighlightText text={scene.text} size={44 * u} accent={accent} emphasis={scene.emphasis} />
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
};

// ---------------------------------------------------------------- text
export const TextScene: React.FC<SceneProps> = ({scene, accent, layout, category}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content, orientation} = layout;
  const h = useHeading(scene, layout, accent);
  const body = scene.text || '';
  const wide = orientation !== 'portrait';
  const art = pickArt(`${scene.heading || ''} ${body}`, scene.narration, category);
  const avail = content.height - h.height - 100 * u;
  const gap = 56 * u;
  const heroWide = Math.min(avail, 400 * u);
  const cardW = body && wide ? content.width - heroWide - gap : content.width;
  const size = fitFont(body, 60 * u, 34 * u, cardW - 100 * u, Math.min(wide ? avail - 100 * u : avail * 0.5, 620 * u), 1.32);
  const cardH = body ? estimateLines(body, size, cardW - 100 * u) * size * 1.32 + 100 * u : 0;
  const hero = !body ? Math.min(avail, 620 * u) : wide ? heroWide : Math.min(avail - cardH - gap, 520 * u);
  const s = springAt(frame, fps, 8, 'snappy');
  return (
    <ContentBox box={content} gap={wide ? 30 * u : gap}>
      {h.el}
      <Body>
        <div style={{display: 'flex', flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap}}>
          {hero > 200 * u ? <Hero3D name={art} size={hero} accent={accent} from={5} icon={scene.icon} /> : null}
          {body ? (
            <Card accent={accent} u={u} active style={{width: cardW, boxSizing: 'border-box', padding: `${48 * u}px`, opacity: s, transform: `translateY(${(1 - s) * 40 * u}px)`}}>
              <HighlightText text={body} size={size} accent={accent} emphasis={scene.emphasis} color={COLORS.text} />
            </Card>
          ) : null}
        </div>
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- bullets
export const BulletsScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const h = useHeading(scene, layout, accent);
  const items = (scene.bullets || []).slice(0, 5);
  const cues = useCueFrames(scene, items);
  const gap = 24 * u;
  const avail = content.height - h.height - 60 * u;
  const per = Math.min(190 * u, (avail - gap * (items.length - 1)) / Math.max(1, items.length));
  const size = Math.min(...items.map((b) => fitFont(b, 56 * u, 30 * u, content.width - 170 * u, per - 60 * u, 1.2)));
  const activeIdx = cues.reduce((acc, c, i) => (frame >= c ? i : acc), -1);
  return (
    <ContentBox box={content} gap={52 * u}>
      {h.el}
      <Body gap={gap}>
        {items.map((b, i) => {
          const s = springAt(frame, fps, cues[i], 'snappy');
          const active = i === activeIdx;
          return (
            <Card
              key={i}
              accent={accent}
              u={u}
              active={active}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 28 * u,
                padding: `${30 * u}px ${32 * u}px`,
                opacity: s * (active || activeIdx < 0 ? 1 : 0.72),
                transform: `perspective(${1400 * u}px) translateX(${(1 - s) * 90 * u}px) rotateY(${(1 - s) * -45}deg)`,
                transformOrigin: 'left center',
              }}
            >
              <div
                style={{
                  width: 76 * u,
                  height: 76 * u,
                  borderRadius: 20 * u,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: active ? accent : withAlpha(accent, 0.18),
                  color: active ? '#0b1020' : accent,
                  fontFamily: FONT,
                  fontWeight: WEIGHT.black,
                  fontSize: 32 * u,
                }}
              >
                {i + 1}
              </div>
              <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.2, color: COLORS.text}}>{b}</div>
            </Card>
          );
        })}
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- stat
export const StatScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const h = useHeading(scene, layout, accent, {max: TYPE.h2, maxLines: 2});
  const value = scene.value || '';
  const vSize = fitFont(value, 280 * u, 110 * u, content.width, 300 * u, 1, 0.62);
  const sp = useSpeech(scene);
  const [valueCue] = useCueFrames(scene, [value + ' ' + (scene.label || '')]);
  const from = Math.max(sp.start + 2, Math.min(valueCue, sp.start + fps));
  const labelIn = springAt(frame, fps, from + Math.round(fps * 0.5), 'snappy');
  const noteIn = springAt(frame, fps, from + Math.round(fps * 1.2), 'snappy');
  const pct = /%\s*$/.test(value) ? Math.min(100, parseFloat(value)) : NaN;
  const bar = progress(frame, from, from + fps * 1.3);
  return (
    <ContentBox box={content} gap={40 * u}>
      {h.el}
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 30 * u}}>
        <AnimatedCounter value={value} size={vSize} accent={accent} from={from} />
        {!Number.isNaN(pct) ? (
          <div style={{width: content.width * 0.8, height: 22 * u, borderRadius: 99, background: withAlpha('#ffffff', 0.1), overflow: 'hidden'}}>
            <div style={{width: `${pct * bar}%`, height: '100%', borderRadius: 99, background: `linear-gradient(90deg, ${withAlpha(accent, 0.6)}, ${accent})`}} />
          </div>
        ) : (
          <div style={{width: content.width * 0.5 * bar, height: 6 * u, borderRadius: 99, background: accent}} />
        )}
        {scene.label ? (
          <div
            style={{
              fontFamily: FONT,
              fontWeight: WEIGHT.bold,
              fontSize: fitFont(scene.label, 56 * u, 34 * u, content.width, 140 * u),
              color: COLORS.text,
              textAlign: 'center',
              opacity: labelIn,
              transform: `translateY(${(1 - labelIn) * 30 * u}px)`,
            }}
          >
            {scene.label}
          </div>
        ) : null}
      </div>
      {scene.note ? (
        <Card accent={accent} u={u} style={{padding: `${28 * u}px ${34 * u}px`, opacity: noteIn, transform: `translateY(${(1 - noteIn) * 30 * u}px)`}}>
          <HighlightText text={scene.note} size={fitFont(scene.note, 40 * u, 28 * u, content.width - 70 * u, 160 * u, 1.32)} accent={accent} emphasis={scene.emphasis} />
        </Card>
      ) : null}
    </ContentBox>
  );
};

// ---------------------------------------------------------------- compare
export const CompareScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const h = useHeading(scene, layout, accent, {maxLines: 2});
  const left = scene.left || {title: 'Before', points: []};
  const right = scene.right || {title: 'After', points: []};
  const lp = left.points.slice(0, 4);
  const rp = right.points.slice(0, 4);
  const cues = useCueFrames(scene, [left.title, ...lp, right.title, ...rp]);
  const lc = cues.slice(0, lp.length + 1);
  const rc = cues.slice(lp.length + 1);
  const gap = 36 * u;
  const colW = (content.width - gap) / 2;
  const rows = Math.max(lp.length, rp.length, 1);
  const avail = content.height - h.height - 260 * u;
  const per = Math.min(170 * u, avail / rows);
  const size = Math.min(...[...lp, ...rp].map((p) => fitFont(p, 42 * u, 26 * u, colW - 100 * u, per - 36 * u, 1.2)), 42 * u);
  const titleSize = Math.min(fitFont(left.title, 46 * u, 28 * u, colW - 60 * u, 64 * u), fitFont(right.title, 46 * u, 28 * u, colW - 60 * u, 64 * u));

  const Column = ({side, color, points, cs}: {side: {title: string}; color: string; points: string[]; cs: number[]}) => {
    const ts = springAt(frame, fps, cs[0], 'snappy');
    return (
      <div style={{width: colW, display: 'flex', flexDirection: 'column', gap: 18 * u}}>
        <div
          style={{
            padding: `${22 * u}px ${24 * u}px`,
            borderRadius: RADIUS.md * u,
            background: withAlpha(color, 0.16),
            border: `${2.5 * u}px solid ${withAlpha(color, 0.7)}`,
            color,
            fontFamily: FONT,
            fontWeight: WEIGHT.black,
            fontSize: titleSize,
            textAlign: 'center',
            opacity: ts,
            transform: `translateY(${(1 - ts) * -30 * u}px)`,
          }}
        >
          {side.title}
        </div>
        {points.map((p, i) => {
          const s = springAt(frame, fps, cs[i + 1] ?? cs[0], 'snappy');
          return (
            <Card key={i} accent={color} u={u} style={{padding: `${18 * u}px ${20 * u}px`, display: 'flex', gap: 16 * u, alignItems: 'flex-start', minHeight: per - 18 * u, boxSizing: 'border-box', opacity: s, transform: `perspective(${1200 * u}px) rotateX(${(1 - s) * -70}deg)`, transformOrigin: 'center top'}}>
              <div style={{width: 14 * u, height: 14 * u, borderRadius: 99, background: color, marginTop: size * 0.42, flexShrink: 0}} />
              <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: size, lineHeight: 1.2, color: COLORS.text}}>{p}</div>
            </Card>
          );
        })}
      </div>
    );
  };
  const vs = springAt(frame, fps, Math.min(lc[0], rc[0] ?? lc[0]) + 6, 'bouncy');
  return (
    <ContentBox box={content} gap={48 * u}>
      {h.el}
      <Body>
      <div style={{position: 'relative', display: 'flex', gap, alignItems: 'flex-start'}}>
        <Column side={left} color={COLORS.accent2} points={lp} cs={lc} />
        <Column side={right} color={accent} points={rp} cs={rc} />
        <div
          style={{
            position: 'absolute',
            left: content.width / 2 - 44 * u,
            top: 8 * u,
            width: 88 * u,
            height: 88 * u,
            borderRadius: 99,
            background: COLORS.bg0,
            border: `${3 * u}px solid ${withAlpha('#ffffff', 0.25)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: FONT,
            fontWeight: WEIGHT.black,
            fontSize: 32 * u,
            color: COLORS.text,
            transform: `scale(${vs})`,
          }}
        >
          VS
        </div>
      </div>
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- steps
export const StepsScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const h = useHeading(scene, layout, accent);
  const steps = (scene.steps || []).slice(0, 5);
  const cues = useCueFrames(scene, steps);
  const gap = 34 * u;
  const avail = content.height - h.height - 60 * u;
  const per = Math.min(170 * u, (avail - gap * (steps.length - 1)) / Math.max(1, steps.length));
  const dot = Math.min(84 * u, per * 0.8);
  const size = Math.min(...steps.map((t) => fitFont(t, 48 * u, 28 * u, content.width - dot - 90 * u, per - 30 * u, 1.2)));
  const activeIdx = cues.reduce((acc, c, i) => (frame >= c ? i : acc), -1);
  return (
    <ContentBox box={content} gap={52 * u}>
      {h.el}
      <Body>
      <div style={{position: 'relative', display: 'flex', flexDirection: 'column', gap}}>
        {/* connector line */}
        <div
          style={{
            position: 'absolute',
            left: dot / 2 - 3 * u,
            top: per / 2,
            width: 6 * u,
            height: (per + gap) * Math.max(0, steps.length - 1),
            background: withAlpha('#ffffff', 0.1),
            borderRadius: 99,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: dot / 2 - 3 * u,
            top: per / 2,
            width: 6 * u,
            height:
              (per + gap) *
              (activeIdx <= 0 ? 0 : activeIdx - 1 + progress(frame, cues[activeIdx] - 6, cues[activeIdx] + 6)),
            background: accent,
            borderRadius: 99,
          }}
        />
        {steps.map((t, i) => {
          const s = springAt(frame, fps, cues[i], 'snappy');
          const active = i === activeIdx;
          const done = i < activeIdx;
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 30 * u, height: per}}>
              <div
                style={{
                  width: dot,
                  height: dot,
                  flexShrink: 0,
                  borderRadius: 99,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: active ? accent : done ? withAlpha(accent, 0.35) : COLORS.bg1,
                  border: `${3 * u}px solid ${s > 0.05 ? accent : withAlpha('#ffffff', 0.2)}`,
                  boxShadow: active ? `0 0 ${40 * u}px ${withAlpha(accent, 0.6)}` : undefined,
                  color: active ? '#0b1020' : COLORS.text,
                  fontFamily: FONT,
                  fontWeight: WEIGHT.black,
                  fontSize: dot * 0.42,
                  transform: `scale(${0.7 + 0.3 * s})`,
                  position: 'relative',
                }}
              >
                {i + 1}
              </div>
              <div
                style={{
                  fontFamily: FONT,
                  fontWeight: active ? WEIGHT.heavy : WEIGHT.bold,
                  fontSize: size,
                  lineHeight: 1.2,
                  color: active ? COLORS.text : COLORS.textMuted,
                  opacity: s,
                  transform: `translateX(${(1 - s) * 60 * u}px)`,
                }}
              >
                {t}
              </div>
            </div>
          );
        })}
      </div>
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- flow
export const FlowScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content, orientation} = layout;
  const h = useHeading(scene, layout, accent, {maxLines: 2});
  const nodes = (scene.nodes || []).slice(0, 6);
  const valid = (scene.edges || []).filter(
    (e) => Array.isArray(e) && e.length === 2 && e[0] !== e[1] && e[0] >= 0 && e[1] >= 0 && e[0] < nodes.length && e[1] < nodes.length,
  ) as [number, number][];
  const edges: [number, number][] = valid.length ? valid : nodes.slice(1).map((_, i) => [i, i + 1]);
  const cues = useCueFrames(scene, nodes);
  return (
    <ContentBox box={content} gap={40 * u}>
      {h.el}
      <FlowDiagram
        nodes={nodes}
        edges={edges}
        cues={cues}
        accent={accent}
        u={u}
        width={content.width}
        height={content.height - h.height - 40 * u}
        horizontal={orientation === 'landscape'}
      />
    </ContentBox>
  );
};

// ---------------------------------------------------------------- code
export const CodeScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const h = useHeading(scene, layout, accent, {maxLines: 2});
  const sp = useSpeech(scene);
  return (
    <ContentBox box={content} gap={44 * u}>
      {h.el}
      <Body>
      <CodeBlock
        code={scene.code || ''}
        lang={scene.lang}
        focus={scene.focus}
        accent={accent}
        u={u}
        width={content.width}
        maxHeight={content.height - h.height - 44 * u}
        typeFrom={sp.start + 4}
        typeTo={sp.start + Math.max(sp.fps, Math.round((sp.end - sp.start) * 0.6))}
      />
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- terminal
export const TerminalScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const {u, content} = layout;
  const h = useHeading(scene, layout, accent, {maxLines: 2});
  const sp = useSpeech(scene);
  const cmd = scene.command || '';
  const typeLen = Math.min(Math.round((sp.end - sp.start) * 0.4), cmd.length * 2 + 6);
  return (
    <ContentBox box={content} gap={44 * u}>
      {h.el}
      <Body>
      <Terminal
        command={cmd}
        output={scene.output}
        accent={accent}
        u={u}
        width={content.width}
        typeFrom={sp.start + 4}
        typeTo={sp.start + 4 + typeLen}
        outputTo={sp.start + Math.round((sp.end - sp.start) * 0.85)}
      />
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- takeaway
export const TakeawayScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const h = useHeading({...scene, heading: scene.heading || 'Key takeaways'}, layout, accent, {maxLines: 2});
  const points = (scene.points || scene.bullets || []).slice(0, 3);
  const cues = useCueFrames(scene, points);
  const nudgeAt = (cues[cues.length - 1] ?? 0) + Math.round(fps * 0.7);
  const nudge = springAt(frame, fps, nudgeAt, 'bouncy');
  const wiggle = Math.sin(Math.max(0, frame - nudgeAt) / 2.5) * 14 * Math.exp(-Math.max(0, frame - nudgeAt) / (fps * 0.5));
  const wide = layout.orientation !== 'portrait'; // no room under the cards: the like prompt moves next to the heading
  const avail = content.height - h.height - (wide ? 200 : 230) * u;
  const per = Math.min(230 * u, avail / Math.max(1, points.length) - 26 * u);
  const size = Math.min(...points.map((p) => fitFont(p, 54 * u, 30 * u, content.width - 160 * u, per - 60 * u, 1.25)));
  return (
    <ContentBox box={content} gap={(wide ? 24 : 44) * u}>
      <Kicker text="Remember" accent={accent} u={u} />
      {h.el}
      <Body gap={26 * u}>
        {points.map((p, i) => {
          const s = springAt(frame, fps, cues[i], 'snappy');
          const draw = progress(frame, cues[i] + 4, cues[i] + 4 + fps * 0.4);
          return (
            <Card key={i} accent={accent} u={u} active={s > 0.5} style={{display: 'flex', alignItems: 'center', gap: 28 * u, padding: `${34 * u}px ${34 * u}px`, opacity: s, transform: `perspective(${1400 * u}px) rotateX(${(1 - s) * -80}deg)`, transformOrigin: 'center top'}}>
              <div style={{width: 66 * u, height: 66 * u, borderRadius: 99, flexShrink: 0, background: withAlpha(accent, 0.2), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <CheckIcon size={42 * u} color={accent} draw={draw} strokeWidth={3} />
              </div>
              <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: size, lineHeight: 1.25, color: COLORS.text}}>{p}</div>
            </Card>
          );
        })}
        <div style={{...(wide ? {position: 'absolute' as const, right: 0, top: 0} : {alignSelf: 'center', marginTop: 10 * u}), display: 'flex', alignItems: 'center', gap: 18 * u, height: 70 * u, fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 38 * u, color: COLORS.text, opacity: Math.min(1, nudge), transform: `scale(${nudge})`}}>
          <span style={{display: 'inline-flex', transform: `rotate(${-wiggle}deg)`}}>
            <ThumbIcon size={56 * u} color={accent} filled />
          </span>
          Did it click? Leave a like
        </div>
      </Body>
    </ContentBox>
  );
};

// ---------------------------------------------------------------- loop ending
// The closing line, big and calm. No buttons: the last frames fade into the hook (Short.tsx), so the replay is seamless.
const closingLine = (scene: SceneProps['scene']) => {
  const h = String(scene.heading || '').trim();
  if (h && !/follow|subscribe|like/i.test(h)) return h;
  const last = String(scene.narration || '').split(/(?<=[.!?])\s+/).filter(Boolean).pop() || '';
  return last.split(/\s+/).slice(0, 9).join(' ').replace(/[.!?]+$/, '');
};
export const LoopOutroScene: React.FC<SceneProps> = ({scene, accent, layout}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const line = closingLine(scene);
  const bar = springAt(frame, fps, 10, 'snappy');
  return (
    <ContentBox box={content} justify="center" gap={40 * u}>
      <AnimatedTitle text={line} size={fitFont(line, 96 * u, 60 * u, content.width, 420 * u, 1.08)} accent={accent} emphasis={scene.emphasis} align="center" weight={WEIGHT.black} delay={4} />
      <div style={{alignSelf: 'center', width: 260 * u * bar, height: 10 * u, borderRadius: 99, background: accent, opacity: 0.9}} />
    </ContentBox>
  );
};

// ---------------------------------------------------------------- outro
// Frames into the outro when each button is pressed (Short.tsx plays a pop on both). Like is pressed as the voice says it.
export const outroPress = (scene: SceneProps['scene'], fps: number) => {
  const w = scene.words.find((x) => /^likes?$/.test(norm(x.text)));
  const like = Math.round(Math.max(0.9 * fps, w ? scene.audioOffsetFrames + w.start * fps - 3 : 0));
  return {like, subscribe: like + Math.round(0.8 * fps)};
};

export const OutroScene: React.FC<SceneProps> = ({scene, accent, layout, brand}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, content} = layout;
  const av = springAt(frame, fps, 2, 'bouncy');
  const nameIn = springAt(frame, fps, 8, 'snappy');
  const btnIn = springAt(frame, fps, 14, 'bouncy');
  const {like: likeAt, subscribe: pressAt} = outroPress(scene, fps);
  const likePress = interpolate(frame, [likeAt, likeAt + 4, likeAt + 10], [1, 0.88, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const liked = frame >= likeAt + 4;
  const burst = progress(frame, likeAt + 4, likeAt + 4 + fps * 0.6);
  const press = interpolate(frame, [pressAt, pressAt + 4, pressAt + 10], [1, 0.9, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const subscribed = frame >= pressAt + 4;
  const bell = subscribed ? Math.sin((frame - pressAt) / 2) * 18 * Math.max(0, 1 - (frame - pressAt) / (fps * 1.2)) : 0;
  const teaserIn = springAt(frame, fps, Math.round(fps * 0.9), 'snappy');
  const pulse = 1 + 0.04 * Math.sin((frame / fps) * Math.PI * 1.5);
  const nameSize = fitFont(brand.channel, 76 * u, 44 * u, content.width, 100 * u, 1.1);
  const compact = content.height < 900 * u; // square / landscape
  const avatarSize = compact ? Math.min(150 * u, content.height * 0.22) : 220 * u;
  return (
    <ContentBox box={content} justify="center" gap={(compact ? 20 : 34) * u}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: (compact ? 14 : 26) * u}}>
        <div style={{transform: `scale(${av * pulse})`}}>
          <Avatar brand={brand} size={avatarSize} accent={accent} ring={(compact ? 10 : 14) * u} />
        </div>
        <div style={{textAlign: 'center', opacity: nameIn, transform: `translateY(${(1 - nameIn) * 30 * u}px)`}}>
          <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: nameSize, color: COLORS.text, letterSpacing: -0.02 * nameSize}}>{brand.channel}</div>
          {brand.handle ? <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 34 * u, color: COLORS.textDim, marginTop: 6 * u}}>{brand.handle}</div> : null}
        </div>
        {scene.heading ? (
          <AnimatedTitle text={scene.heading} size={fitFont(scene.heading, 54 * u, 36 * u, content.width, 140 * u)} accent={accent} emphasis={scene.emphasis} align="center" weight={WEIGHT.bold} color={COLORS.textMuted} delay={10} />
        ) : null}
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26 * u}}>
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            gap: 16 * u,
            padding: `${24 * u}px ${44 * u}px`,
            borderRadius: RADIUS.pill,
            background: liked ? accent : '#272727',
            color: liked ? '#0b1020' : '#ffffff',
            fontFamily: FONT,
            fontWeight: WEIGHT.heavy,
            fontSize: 40 * u,
            transform: `scale(${btnIn * likePress})`,
          }}
        >
          {liked && burst < 1
            ? Array.from({length: 10}, (_, k) => {
                const ang = (k / 10) * Math.PI * 2;
                const d = (70 + 110 * burst) * u;
                return <span key={k} style={{position: 'absolute', left: '50%', top: '50%', width: 16 * u, height: 16 * u, marginLeft: -8 * u, marginTop: -8 * u, borderRadius: 99, background: k % 2 ? accent : COLORS.accent2, opacity: 1 - burst, transform: `translate(${Math.cos(ang) * d * 1.5}px, ${Math.sin(ang) * d}px) scale(${1 - 0.6 * burst})`}} />;
              })
            : null}
          <span style={{display: 'inline-flex', transform: `rotate(${liked ? -18 * (1 - burst) : 0}deg)`}}>
            <ThumbIcon size={44 * u} color={liked ? '#0b1020' : '#ffffff'} filled={liked} />
          </span>
          {liked ? 'Liked' : 'Like'}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18 * u,
            padding: `${24 * u}px ${48 * u}px`,
            borderRadius: RADIUS.pill,
            background: subscribed ? '#272727' : '#ff0033',
            color: '#ffffff',
            fontFamily: FONT,
            fontWeight: WEIGHT.heavy,
            fontSize: 40 * u,
            transform: `scale(${btnIn * press})`,
            boxShadow: subscribed ? undefined : `0 ${12 * u}px ${40 * u}px rgba(255,0,51,0.35)`,
          }}
        >
          {subscribed ? (
            <>
              <span style={{display: 'inline-flex', transform: `rotate(${bell}deg)`}}>
                <BellIcon size={40 * u} color="#ffffff" />
              </span>
              Subscribed
            </>
          ) : (
            'Subscribe'
          )}
        </div>
        </div>
      </div>
      {scene.teaser && !(compact && layout.orientation === 'square') ? (
        <Card accent={accent} u={u} active style={{alignSelf: 'center', width: Math.min(content.width, 900 * u), boxSizing: 'border-box', padding: `${24 * u}px ${30 * u}px`, opacity: teaserIn, transform: `translateY(${(1 - teaserIn) * 40 * u}px)`}}>
          <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 26 * u, letterSpacing: 3 * u, color: accent, textTransform: 'uppercase', marginBottom: 8 * u}}>Up next</div>
          <div style={{fontFamily: FONT, fontWeight: WEIGHT.bold, fontSize: fitFont(scene.teaser, 42 * u, 28 * u, content.width - 60 * u, 110 * u), color: COLORS.text, lineHeight: 1.25}}>{scene.teaser}</div>
        </Card>
      ) : null}
    </ContentBox>
  );
};

export const SCENES = {
  hook: HookScene,
  text: TextScene,
  bullets: BulletsScene,
  stat: StatScene,
  compare: CompareScene,
  steps: StepsScene,
  flow: FlowScene,
  code: CodeScene,
  terminal: TerminalScene,
  takeaway: TakeawayScene,
  outro: LoopOutroScene, // OutroScene (like + subscribe buttons) is kept for reference; videos now loop instead
} as const;
