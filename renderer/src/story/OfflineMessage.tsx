// "Where does your message go when the phone is off?" - direction for the store-and-forward story.
// Scene numbers match the narration in samples/offline-message.json; every move is cued by a spoken phrase.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT} from '../theme';
import {ThumbIcon} from '../components/Icons';
import {ASHA, BigPhone, Bubble, CORAL, GREEN, HAND, INK, Key, Letter, MINT, PAPER, Person, Pill, Postmaster, Pt, RAVI, SUN, Stamp, StoryProps, StorySound, Ticks, during, makeCue, mix, pop, ramp, travel} from './kit';
import {Label, Page, Sketch, camera} from './stage';
import {A, AshaRoom, Defs, P, PostOffice, R, RaviRoom, SPOT, Sky, slot} from './world';

const TEXT = 'See you at 8!';

/** All cue frames in one place, so picture and sound can't drift apart. */
export const cues = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>, missing?: string[]) => {
  const c = makeCue(p.scenes, p.starts, p.fps, missing);
  return {
    off: c(0, 'switched'), send: c(0, 'send'), where: c(0, 'where'),
    meet: c(1), texts: c(1, 'texts'), but: c(1, 'battery', -16), died: c(1, 'died'),
    idea: c(2), straight: c(2, 'straight'),
    noAnswer: c(3, 'nobody answers'), retry: c(3, 'tries again'), low: c(3, 'battery runs'), lost: c(3, 'lost'),
    server: c(4), builds: c(4, 'server'), post: c(4, 'post office'),
    lock: c(5), locks: c(5, 'locks'), key: c(5, 'key'), carry: c(5, 'carry'), read: c(5, "can't read"),
    take: c(6), tick1: c(6, 'one grey'), notYet: c(6, 'delivered'),
    online: c(7), no: c(7, 'waits', -24), waits: c(7, 'waits'), thirty: c(7, 'thirty'),
    more: c(8), lineUp: c(8, 'line'),
    plug: c(9, 'plugs'), connects: c(9, 'connects'), back: c(9, 'back'),
    sends: c(10), oldest: c(10, 'oldest'),
    missed: c(11), keeps: c(11, 'keeps'), got: c(11, 'got'),
    del: c(12, 'deleted'), tick2: c(12, 'two'),
    whatIf: c(13), again: c(13, 'sends it again'), id: c(13, 'ID'), once: c(13, 'only once'),
    recap: c(14), r1: c(14, 'Lock'), r2: c(14, 'store'), r3: c(14, 'deliver'), r4: c(14, 'delete'), name: c(14, 'Engineers'),
    outro: c(15), like: c(15, 'like'), next: c(15, 'Next'), group: c(15, 'thousand'),
  };
};
type C = ReturnType<typeof cues>;

export const sounds = (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>): StorySound[] => {
  const c = cues(p);
  const s = (frame: number, name: StorySound['name'], volume = 0.2): StorySound => ({frame: Math.round(frame), name, volume});
  return [
    s(c.off, 'buzz', 0.1), s(c.send, 'whoosh', 0.25), s(c.where, 'buzz', 0.16), s(c.meet, 'whoosh', 0.2), s(c.texts + 12, 'pop'), s(c.died, 'buzz', 0.12), s(c.idea, 'whoosh', 0.2),
    s(c.straight, 'tick'), s(c.noAnswer, 'buzz', 0.16), ...[0, 1, 2, 3].map((k) => s(c.retry + k * 14, 'tick', 0.12)), s(c.lost, 'buzz', 0.25),
    s(c.builds, 'pop', 0.3), s(c.post, 'whoosh', 0.18), s(c.locks + 6, 'pop'), s(c.key, 'chime', 0.12), s(c.carry, 'whoosh', 0.2),
    s(c.tick1, 'pop', 0.25), s(c.waits, 'whoosh', 0.12), s(c.waits + 24, 'pop'), s(c.lineUp, 'pop'), s(c.lineUp + 14, 'pop'), s(c.plug + 14, 'pop'), s(c.connects, 'chime', 0.2),
    ...[0, 1, 2].map((k) => s(c.sends + 6 + k * 15, 'whoosh', 0.14)), ...[0, 1, 2].map((k) => s(c.sends + 76 + k * 6, 'pop', 0.16)),
    s(c.got, 'whoosh', 0.2), s(c.del, 'pop', 0.2), s(c.tick2, 'chime', 0.25), s(c.whatIf, 'whoosh', 0.2), s(c.again, 'tick'), s(c.once, 'chime', 0.2),
    ...[c.r1, c.r2, c.r3, c.r4].map((f) => s(f, 'pop', 0.18)), s(c.name, 'chime', 0.2), s(c.outro, 'whoosh', 0.18), s(c.like + 3, 'pop', 0.3), s(c.group, 'pop', 0.18),
  ].filter((x) => x.frame >= 0 && x.frame < 1e8);
};

const ROOM_A = {x: A.x + 420, y: A.y + 330, z: 1.14};
const ROOM_R = {x: R.x + 400, y: R.y + 330, z: 1.14};
const OFFICE = {x: P.x + 500, y: P.y + 360, z: 0.92};
const WIDE = {x: 950, y: 1610, z: 0.53};

const SketchPhone: React.FC<{x: number; y?: number; k: number; name: string; off?: boolean}> = ({x, y = 300, k, name, off}) => (
  <g transform={`translate(${x} ${y})`}>
    <Sketch k={k} d="M-54 -96q0 -14 14 -14h82q14 0 14 14l-2 192q0 14 -14 14h-80q-14 0 -14 -14z" />
    {off ? <Sketch k={k} c="#b9aecb" d="M-32 -80L34 -10M-34 -40L34 40M-34 10L22 80" w={5} /> : <Sketch k={k} c="#2f8f76" d="M-30 -70h50M-30 -44h34" />}
    <text y={156} textAnchor="middle" fontFamily={HAND} fontSize={50} fill={INK} opacity={k}>{name}</text>
  </g>
);
const Hook: React.FC<{f: number; c: C}> = ({f, c}) => {
  if (f > c.meet + 14) return null;
  const out = ramp(f, c.meet - 6, 18);
  const m = travel(f, [{at: 0, x: 270, y: 1090}, {at: c.send, d: 22, x: 640, y: 960, arc: 190}, {at: c.send + 22, d: 16, x: 515, y: 1010, arc: 130}]);
  const vanish = ramp(f, c.send + 40, 10);
  const q = pop(f, c.where - 6, 14);
  return (
    <AbsoluteFill style={{opacity: 1 - out, transform: `scale(${1 + out * 0.35})`}}>
      <AbsoluteFill style={{background: 'rgba(22,13,44,.55)'}} />
      <div style={{position: 'absolute', left: 70, top: 232, width: 890, fontFamily: FONT, fontWeight: 900, textAlign: 'center', color: '#fff', textShadow: '0 6px 30px rgba(10,5,25,.8)'}}>
        <div style={{fontSize: 58, color: SUN}}>His phone is OFF.</div>
        <div style={{fontSize: 92, lineHeight: 1.04, letterSpacing: -2, marginTop: 6}}>Where does your message go?</div>
      </div>
      <div style={{position: 'absolute', left: 74, top: 556, transform: `rotate(-4deg) translateY(${Math.sin(f / 20) * 7}px)`}}>
        <BigPhone w={388} on={1} name="Ravi" status="last seen 6:05">
          <Bubble text="Movie tonight?" mine={false} size={36} time="" />
          <Bubble text="8 o’clock?" mine={false} size={36} time="" />
          <Bubble text={TEXT} style={{whiteSpace: 'nowrap', opacity: ramp(f, c.send - 14, 8), transform: `scale(${pop(f, c.send - 14, 12)})`, transformOrigin: 'right bottom'}} ticks={f > c.send + 22 ? 1 : 0} size={34} tickScale={1 + 0.7 * during(f, c.send + 22, c.send + 30, 6)} />
        </BigPhone>
      </div>
      <div style={{position: 'absolute', left: 570, top: 556, transform: `rotate(${4 + 4 * Math.sin(f * 1.6) * (during(f, c.send + 20, c.send + 32, 4) + 0.6 * during(f, c.off, c.off + 12, 4))}deg) translateY(${Math.sin(f / 20 + 2) * 7}px)`}}>
        <BigPhone w={388} on={0} dead={1} name="Ravi" />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {f >= c.send ? <Letter x={m.x} y={m.y} s={1.9 * (1 - vanish)} lock={0} tilt={(f - c.send) * 6 * ramp(f, c.send + 20, 8)} /> : null}
        {vanish > 0 && vanish < 1 ? Array.from({length: 10}, (_, k) => <circle key={k} cx={515 + Math.cos(k * 0.628) * 130 * vanish} cy={1010 + Math.sin(k * 0.628) * 130 * vanish} r={11 * (1 - vanish)} fill={MINT} />) : null}
        <text x={515} y={1110} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={350 * q} fill={SUN} stroke={INK} strokeWidth={16} paintOrder="stroke" transform={`rotate(${Math.sin(f / 9) * 5} 515 1000)`}>{q > 0 ? '?' : ''}</text>
      </svg>
    </AbsoluteFill>
  );
};

/** Card at the bottom of the picture: what one phone shows right now. */
const PhoneCard: React.FC<{k: number; name: string; children: React.ReactNode; side: 'left' | 'right'}> = ({k, name, children, side}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: side === 'left' ? 60 : undefined, right: side === 'right' ? 110 : undefined, bottom: 592, width: 640, opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - k) * 90}px)`, background: '#e3f1e8', borderRadius: 34, border: '9px solid #17111f', overflow: 'hidden', boxShadow: '0 24px 60px rgba(10,5,25,.55)'}}>
      <div style={{background: '#1f6f5c', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 31, padding: '11px 26px'}}>{name}</div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 11, padding: '17px 22px 19px'}}>{children}</div>
    </div>
  );

export const OfflineMessage: React.FC<StoryProps> = (p) => {
  const {frame: f} = p;
  const c = React.useMemo(() => cues(p), [p.scenes, p.starts.join(), p.fps]);

  const cam = camera(f, [
    {at: 0, ...WIDE}, {at: c.meet - 8, ...ROOM_A}, {at: c.but - 6, ...ROOM_R, d: 26}, {at: c.server - 4, ...WIDE, d: 1},
    {at: c.post - 8, ...OFFICE, d: 34}, {at: c.lock - 6, ...ROOM_A}, {at: c.key - 14, ...ROOM_R, d: 26}, {at: c.carry - 12, ...WIDE, d: 26}, {at: c.read - 20, ...OFFICE, d: 26},
    {at: c.waits - 4, x: P.x + 540, y: P.y + 350, z: 0.97}, {at: c.plug - 26, ...ROOM_R}, {at: c.back - 6, ...WIDE, d: 28},
    {at: c.sends + 60, ...ROOM_R, d: 22}, {at: c.missed - 4, ...OFFICE}, {at: c.recap - 6, ...WIDE, d: 1}, {at: c.outro, x: 950, y: 1250, z: 0.6, d: 60},
  ]);

  // ---- state of the world
  const power = f < c.plug + 14 ? 0 : ramp(f, c.plug + 14, 14);
  const plug = ramp(f, c.plug, 14);
  const lockK = pop(f, c.locks + 4, 14);
  const rise = f < c.server ? 0 : pop(f, c.builds - 4, 20);
  const sentAt = (k: number) => c.sends + 6 + k * 15;
  const shown = (k: number) => c.sends + 76 + k * 6; // on Ravi's screen
  const copies = 1 - ramp(f, c.del, 12); // server copies, until the reply is in
  const row = during(f, c.waits, c.plug - 26, 12) + during(f, c.missed, c.del + 16, 12);
  const received = [0, 1, 2].filter((k) => f >= shown(k)).length;
  const recapOn = f >= c.recap - 6;
  const afterDeal = f >= c.del;

  // letter 1: typed in Asha's room, locked, flown to the counter, filed
  const s0 = slot(0, 0);
  const one: Key[] = [{at: 0, x: A.x + 600, y: A.y + 300}, {at: c.carry - 4, d: 44, x: SPOT.counter.x, y: SPOT.counter.y, arc: 260}, {at: c.waits, d: 26, ...s0, arc: 90}];
  const L1 = travel(f, one);
  const late = [1, 2].map((k) => {
    const at = c.more + 6 + (k - 1) * 16;
    return travel(f, [{at: 0, x: P.x - 160, y: P.y + 430}, {at, d: 24, x: SPOT.counter.x - 10, y: SPOT.counter.y, arc: 40}, {at: Math.max(at + 26, c.lineUp + (k - 1) * 14), d: 22, ...slot(0, k), arc: 80}]);
  });
  const filed = [f >= c.lock ? L1 : null, f >= c.more ? late[0] : null, f >= c.more + 14 ? late[1] : null];

  const ashaMood = f >= c.tick2 ? 'happy' : f > c.no && f < c.sends ? 'worried' : f >= c.texts ? 'happy' : 'calm';
  const raviMood = power > 0 ? 'happy' : f >= c.died - 8 ? 'worried' : 'calm';
  const ack = travel(f, [{at: 0, ...SPOT.raviPhone}, {at: c.got, d: 40, x: SPOT.counter.x, y: SPOT.counter.y, arc: 160}]);

  const T = `translate(515 770) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`;
  const online = f >= c.connects;

  // ---- notebook pages
  const page1 = f < c.idea - 4 || f > c.server + 20 ? 0 : ramp(f, c.idea - 4, 18) * (1 - ramp(f, c.server, 16));
  const page2 = f < c.whatIf - 4 || f > c.recap + 20 ? 0 : ramp(f, c.whatIf - 4, 18) * (1 - ramp(f, c.recap, 16));
  const tries = Math.floor(1 + 46 * ramp(f, c.retry, Math.max(20, c.low - c.retry), (x) => x * x));
  const batt = mix(80, 4, ramp(f, c.retry, Math.max(30, c.lost - c.retry), (x) => x));

  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{filter: cam.whip > 0.25 ? `blur(${cam.whip * 3.5}px)` : undefined}}>
        <Defs />
        <g transform={T}>
          <Sky f={f} cx={cam.x} cy={cam.y} />
          {/* wires between homes and server */}
          {rise > 0.6 ? [SPOT.ashaPhone, SPOT.raviPhone].map((q, i) => {
            const on = i === 0 || online;
            return <path key={i} d={`M${i ? P.x + 1010 : P.x - 10} ${P.y + 420}Q${i ? 1720 : 180} ${P.y + 560} ${q.x + (i ? 60 : -60)} ${A.y - 130}`} fill="none" stroke={on ? MINT : '#8b7fb0'} strokeWidth={9} strokeDasharray="20 18" strokeDashoffset={on ? -f * 2.2 : 0} opacity={on ? 0.85 : 0.45} />;
          }) : null}
          <AshaRoom f={f}>
            <g transform="translate(470 598)">
              <Person look={ASHA} f={f} mood={ashaMood} hand={{x: 78, y: -262 + Math.sin(f / 16) * 3}} gaze={0.8} />
              <g transform={`translate(88 ${-292 + Math.sin(f / 16) * 3}) rotate(10)`}>
                <rect x={-24} y={-44} width={48} height={86} rx={9} fill="#17111f" /><rect x={-19} y={-37} width={38} height={72} rx={5} fill="#dff5ea" />
              </g>
            </g>
          </AshaRoom>
          <RaviRoom f={f} power={power} plug={plug} phoneGlow={power * (0.5 + 0.5 * Math.sin(f / 8)) + during(f, c.key, c.carry - 8)}>
            <g transform="translate(320 598)">
              <Person look={RAVI} f={f + 40} mood={raviMood} hand={plug > 0 && plug < 1 ? {x: 250, y: -150} : power > 0 ? {x: 92, y: -300} : {x: 74, y: -120}} gaze={0.9} />
            </g>
          </RaviRoom>
          <PostOffice f={f} k={rise} row={row}>
            <g transform="translate(180 612)">
              <Postmaster f={f} hand={{x: 88, y: -96}} eyes={f >= c.read - 4 && f < c.take ? 'shrug' : afterDeal ? 'happy' : 'open'} />
            </g>
            <rect x={40} y={612} width={300} height={148} rx={14} fill="#8a5b3d" /><rect x={22} y={584} width={336} height={30} rx={12} fill="#d9a066" />
          </PostOffice>

          {/* other people's mail */}
          {rise > 0.95 ? [[1, 0], [1, 1], [2, 0]].map(([r, k]) => <Letter key={`${r}${k}`} {...slot(r, k)} s={0.92} color="#b9a7ea" o={0.9 - 0.4 * row} />) : null}

          {/* Ravi's letters (gone from the world while the story is told on paper) */}
          {f >= c.lock - 2 && !recapOn ? filed.map((q, k) => {
            if (!q) return null;
            const id = `#${k + 1}`;
            const inSlot = f >= sentAt(k);
            const fly = travel(f, [{at: 0, ...slot(0, k)}, {at: sentAt(k), d: 30, ...SPOT.raviPhone, arc: 220}]);
            const typed = k ? 1 : pop(f, c.lock, 12);
            const big = !k && f < c.carry ? 1.5 : 1;
            return (
              <g key={k}>
                <Letter x={q.x} y={q.y} s={0.95 * typed * mix(big, f > c.carry - 4 && f < c.read - 10 ? 1.5 : 1, k ? 1 : ramp(f, c.carry - 4, 16))} lock={k ? 1 : lockK} id={f >= c.waits || k ? id : undefined} ghost={inSlot && copies < 1.1} o={inSlot ? copies : 1} />
                {inSlot && f < sentAt(k) + 30 ? <Letter x={fly.x} y={fly.y} s={1.7} id={id} tilt={-8} /> : null}
              </g>
            );
          }) : null}

          {/* the key only Ravi's phone has */}
          {f >= c.key - 4 && f < c.carry ? (
            <g transform={`translate(${SPOT.raviPhone.x} ${SPOT.raviPhone.y - 165 + Math.sin(f / 10) * 8}) scale(${1.5 * pop(f, c.key - 4)}) rotate(-35)`}>
              <circle r={26} fill="none" stroke={SUN} strokeWidth={14} /><path d="M26 0h72M74 0v24M94 0v20" stroke={SUN} strokeWidth={14} strokeLinecap="round" />
            </g>
          ) : null}
          {/* "I'm back" ping and the "got it" reply */}
          {f >= c.connects && f < c.sends + 6 ? [0, 9, 18].map((d) => { const t = ((f - c.connects + d) % 27) / 27; return <circle key={d} cx={SPOT.raviPhone.x} cy={SPOT.raviPhone.y - 40} r={60 + t * 230} fill="none" stroke={MINT} strokeWidth={10} opacity={1 - t} />; }) : null}
          {f >= c.got && f < c.del + 8 ? (
            <g transform={`translate(${ack.x} ${ack.y})`} opacity={1 - ramp(f, c.del, 8)}>
              <rect x={-92} y={-38} width={184} height={76} rx={38} fill={GREEN} stroke="#fff" strokeWidth={5} />
              <text y={14} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={40} fill={INK}>Got it!</text>
            </g>
          ) : null}
          {/* deleted copies burst */}
          {f >= c.del && f < c.del + 22 ? [0, 1, 2].flatMap((k) => Array.from({length: 7}, (_, j) => {
            const t = ramp(f, c.del + k * 3, 18);
            const q = slot(0, k);
            return <rect key={`${k}${j}`} x={q.x + Math.cos(j * 0.9) * 80 * t} y={q.y + Math.sin(j * 0.9) * 70 * t} width={13} height={13} rx={3} fill={MINT} opacity={1 - t} />;
          })) : null}
        </g>
      </svg>

      {/* soft shade behind header and captions */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(20,12,42,.72) 0%, transparent 15%, transparent 62%, rgba(20,12,42,.62) 76%, rgba(20,12,42,.85) 100%)'}} />

      {/* ---- labels over the world ---- */}
      <Label k={during(f, c.texts + 6, c.but - 6)} y={1165}><Bubble text={TEXT} ticks={0} size={56} /></Label>
      <Label k={during(f, c.died - 4, c.idea - 4)} y={1165}><Pill k={1} size={46} color={CORAL}>Battery: 0%. Phone is off.</Pill></Label>
      <Label k={during(f, c.server + 10, c.post - 10)} y={712}><Pill k={1} size={50}>Better idea: a server in the middle</Pill></Label>
      <Label k={during(f, c.post + 14, c.lock - 8)} y={1165}><Pill k={1} size={46} color={SUN}>Like a post office that never closes</Pill></Label>
      <Label k={during(f, c.locks + 6, c.key - 16)} y={1165}><Pill k={1} size={50}>1. Lock the message</Pill></Label>
      <Label k={during(f, c.key, c.carry - 12)} y={1165}><Pill k={1} size={48} color={SUN}>Only Ravi's phone has the key</Pill></Label>
      <Label k={during(f, c.read - 4, c.take - 4)} y={1165}><Pill k={1} size={46} color={CORAL}>Server sees: 🔒 not your words</Pill></Label>
      <Label k={during(f, c.take + 6, c.online - 6)} y={228}><Pill k={1} size={44}>One tick = sent</Pill></Label>
      <Label k={during(f, c.online + 4, c.waits - 2)} y={1165}><Pill k={1} size={50} color={f >= c.no ? CORAL : SUN}>{f >= c.no ? '● Ravi is offline' : 'Is Ravi online?'}</Pill></Label>
      <Label k={during(f, c.waits + 8, c.more - 4)} y={1165}>
        <Pill k={1} size={50} color={SUN}>{f < c.thirty - 26 ? '2. Store it in his queue' : `Waiting: day ${Math.round(mix(1, 30, ramp(f, c.thirty - 22, 34, (x) => x)))} of 30`}</Pill>
      </Label>
      <Label k={during(f, c.more + 4, c.plug - 26)} y={1165}><Pill k={1} size={50} color={SUN}>In order: #1, #2, #3</Pill></Label>
      <Label k={during(f, c.connects, c.back - 8, 7)} y={1165}><Bubble text="I'm back online!" mine={false} time="" size={56} /></Label>
      <Label k={during(f, c.back + 8, c.sends - 2)} y={712}><Bubble text="I'm back online!" mine={false} time="" size={56} /></Label>
      <Label k={during(f, c.sends, c.sends + 56)} y={712}><Pill k={1} size={46}>3. Deliver, oldest first</Pill></Label>
      <Label k={during(f, c.missed + 2, c.del - 4)} y={228}><Pill k={1} size={44} color={CORAL}>The step most people miss</Pill></Label>
      <Label k={during(f, c.keeps, c.got - 2)} y={1165}><Pill k={1} size={48}>Sent, but copies are kept</Pill></Label>
      <Label k={during(f, c.del, c.whatIf - 6)} y={228}><Pill k={1} size={44} color={GREEN}>4. Got it? Now delete the copy</Pill></Label>

      {/* ---- what the phones show ---- */}
      <PhoneCard k={during(f, c.take + 4, c.online - 6)} name="Asha's phone" side="left">
        <Bubble text={TEXT} size={45} ticks={f >= c.tick1 ? 1 : 0} tickScale={1 + 0.6 * during(f, c.tick1, c.tick1 + 14, 8)} />
      </PhoneCard>
      <PhoneCard k={during(f, c.sends + 68, c.missed + 4)} name="Ravi's phone" side="right">
        {[TEXT, 'Bring the tickets', 'Hello??'].map((t, k) => <div key={t} style={{display: 'flex', flexDirection: 'column', opacity: k < received ? 1 : 0.12, transform: `scale(${k < received ? pop(f, shown(k), 9) : 1})`, transformOrigin: 'left center'}}><Bubble mine={false} text={t} size={38} time={`7:${12 + k * 9}`} /></div>)}
      </PhoneCard>
      <PhoneCard k={during(f, c.tick2 - 12, c.whatIf - 6)} name="Asha's phone" side="left">
        <Bubble text={TEXT} size={45} ticks={f >= c.tick2 ? 2 : 1} tickScale={1 + 0.6 * during(f, c.tick2, c.tick2 + 14, 8)} />
      </PhoneCard>

      {/* ---- page 1: the obvious idea ---- */}
      <Page k={page1} title="Idea 1: phone to phone">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          <g transform="translate(0 40)">
            <SketchPhone x={230} k={ramp(f, c.idea + 6, 18)} name="Asha" />
            <SketchPhone x={740} k={ramp(f, c.idea + 14, 18)} name="Ravi (off)" off />
            <Sketch k={ramp(f, c.straight, 22)} c="#2f8f76" w={9} d="M310 290Q480 190 650 280M650 280l-34 -30M650 280l-42 14" />
            <Sketch k={ramp(f, c.noAnswer, 9)} c="#e0483e" w={15} d="M672 208L810 392" />
            <Sketch k={ramp(f, c.noAnswer + 7, 9)} c="#e0483e" w={15} d="M810 208L672 392" />
            {f >= c.retry ? [0, 1, 2].map((k) => { const t = ((f - c.retry) / 16 + k / 3) % 1; return <circle key={k} cx={mix(310, 650, t)} cy={330 + k * 26 - Math.sin(t * 3.14) * 40} r={11} fill="#2f8f76" opacity={f < c.lost ? 1 - t * t : 0} />; }) : null}
          </g>
        </svg>
        <div style={{position: 'absolute', left: 116, top: 590, width: 780, opacity: ramp(f, c.retry - 4, 8), fontFamily: HAND, fontSize: 74, color: INK, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span>Try <span style={{color: '#e0483e', fontSize: 104}}>{tries}</span>… no answer</span>
        </div>
        <div style={{position: 'absolute', left: 116, top: 730, display: 'flex', alignItems: 'center', gap: 26, opacity: ramp(f, c.retry + 12, 10), fontFamily: HAND, fontSize: 62, color: INK}}>
          <svg width={210} height={92}><rect x={5} y={5} width={178} height={82} rx={14} fill="none" stroke={INK} strokeWidth={7} /><rect x={190} y={30} width={14} height={32} rx={4} fill={INK} /><rect x={16} y={16} width={156 * batt / 100} height={60} rx={6} fill={batt < 25 ? '#e0483e' : '#2f8f76'} /></svg>
          Asha's battery: {Math.round(batt)}%
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 868, display: 'flex', justifyContent: 'center'}}><Stamp k={ramp(f, c.lost, 9)} text="MESSAGE LOST" color="#e0483e" size={82} /></div>
      </Page>

      {/* ---- page 2: what if the reply is lost ---- */}
      <Page k={page2} title="What if “got it” is lost?">
        <svg width={930} height={1040} style={{position: 'absolute', inset: 0}}>
          <g transform="translate(0 40)">
            <g transform="translate(220 300)">
              <Sketch k={ramp(f, c.whatIf + 4, 16)} d="M-76 -110h152v66h-152zM-76 -34h152v66h-152zM-76 42h152v66h-152z" />
              <Sketch k={ramp(f, c.whatIf + 10, 16)} c="#2f8f76" d="M-54 -76h12M-54 0h12M-54 76h12M-14 -76h66M-14 0h66M-14 76h66" />
              <text y={166} textAnchor="middle" fontFamily={HAND} fontSize={50} fill={INK}>Server</text>
            </g>
            <SketchPhone x={740} k={ramp(f, c.whatIf + 8, 16)} name="Ravi" />
            <Sketch k={ramp(f, c.whatIf + 20, 18)} c="#2f8f76" w={8} d="M650 380Q560 420 490 392" />
            <text x={560} y={468} textAnchor="middle" fontFamily={HAND} fontSize={46} fill="#2f8f76" opacity={ramp(f, c.whatIf + 20, 10)}>got it</text>
            <Sketch k={ramp(f, c.whatIf + 36, 8)} c="#e0483e" w={13} d="M448 350L512 430M512 350L448 430" />
            {f >= c.again - 6 ? <>
              <Sketch k={ramp(f, c.again - 6, 18)} c="#4b3f9e" w={9} d="M320 240Q480 130 650 230M650 230l-36 -28M650 230l-42 16" />
              <Letter {...travel(f, [{at: 0, x: 320, y: 200}, {at: c.again - 2, d: 26, x: 630, y: 190, arc: 70}])} s={1.15} id="#1" />
            </> : null}
          </g>
        </svg>
        <div style={{position: 'absolute', left: 116, top: 640, fontFamily: HAND, fontSize: 66, lineHeight: 1.3, color: INK, opacity: ramp(f, c.id - 4, 10)}}>Ravi's phone checks the ID:</div>
        <div style={{position: 'absolute', left: 116, top: 750, display: 'flex', gap: 24, opacity: ramp(f, c.id + 4, 10)}}>
          {['#1', '#2', '#3'].map((t, k) => <div key={t} style={{fontFamily: HAND, fontSize: 64, color: INK, border: `6px solid ${k ? '#b9aecb' : '#2f8f76'}`, borderRadius: 16, padding: '4px 26px', background: k ? undefined : 'rgba(94,234,212,.35)', transform: `scale(${k ? 1 : 1 + 0.18 * during(f, c.once - 20, c.once - 8, 8)})`}}>{t} ✓</div>)}
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 880, display: 'flex', justifyContent: 'center'}}><Stamp k={ramp(f, c.once - 4, 9)} text="SHOWN ONCE" color="#1f8a5b" size={76} /></div>
      </Page>

      {/* ---- recap ---- */}
      {f >= c.recap && f < c.outro + 14 ? (
        <AbsoluteFill style={{opacity: 1 - ramp(f, c.outro, 14)}}>
          <AbsoluteFill style={{background: 'rgba(22,13,44,.5)', opacity: ramp(f, c.recap, 14)}} />
          <div style={{position: 'absolute', left: 90, top: 300, width: 850, display: 'flex', flexDirection: 'column', gap: 26}}>
            {([['Lock it', 'only the receiver has the key', c.r1, MINT], ['Store it', 'in the receiver’s queue', c.r2, SUN], ['Deliver it', 'when the phone is back, in order', c.r3, '#b9a7ea'], ['Delete it', 'only after “got it”', c.r4, CORAL]] as const).map(([t, d, at, col], k) => (
              <div key={t} style={{display: 'flex', alignItems: 'center', gap: 30, background: 'rgba(28,18,48,.94)', border: `5px solid ${col}`, borderRadius: 30, padding: '22px 34px', opacity: Math.min(1, ramp(f, at, 10) * 1.4), transform: `translateX(${(1 - pop(f, at, 14)) * 120}px)`}}>
                <div style={{width: 82, height: 82, borderRadius: 99, background: col, color: INK, fontFamily: FONT, fontWeight: 900, fontSize: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>{k + 1}</div>
                <div style={{fontFamily: FONT, color: '#fff'}}><div style={{fontWeight: 900, fontSize: 52}}>{t}</div><div style={{fontWeight: 600, fontSize: 35, color: '#d8cff0'}}>{d}</div></div>
              </div>
            ))}
          </div>
          <div style={{position: 'absolute', left: 70, width: 890, top: 1070, textAlign: 'center', opacity: ramp(f, c.name, 10), transform: `scale(${0.7 + 0.3 * pop(f, c.name, 14)})`, fontFamily: FONT, fontWeight: 900, fontSize: 84, color: SUN, letterSpacing: -1, textShadow: '0 8px 30px rgba(10,5,25,.9)'}}>Store and forward</div>
        </AbsoluteFill>
      ) : null}

      {/* ---- outro: like, then the next question ---- */}
      {f >= c.outro ? (() => {
        const nx = ramp(f, c.next + 4, 14);
        const liked = f >= c.like + 3;
        return (
          <AbsoluteFill>
            <AbsoluteFill style={{background: `rgba(22,13,44,${0.62 + 0.26 * nx})`, opacity: ramp(f, c.outro, 14)}} />
            <div style={{position: 'absolute', left: 70, width: 890, top: 430, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 54, opacity: (1 - nx) * ramp(f, c.outro + 6, 12)}}>
              <div style={{background: '#c8f7dc', borderRadius: 50, padding: '44px 70px', transform: `scale(${1 + 0.05 * Math.sin(f / 10)})`}}><Ticks n={1} size={190} color="#4f6b64" /></div>
              <div style={{display: 'flex', alignItems: 'center', gap: 24, padding: '30px 64px', borderRadius: 999, background: liked ? MINT : '#fff', color: INK, fontFamily: FONT, fontWeight: 900, fontSize: 62, transform: `scale(${1 - 0.12 * during(f, c.like - 2, c.like + 3, 3)})`}}><ThumbIcon size={74} color={INK} filled={liked} />{liked ? 'Liked!' : 'Like'}</div>
            </div>
            {nx > 0 ? (
              <div style={{position: 'absolute', left: 70, width: 890, top: 300, opacity: nx, transform: `translateY(${(1 - nx) * 80}px)`, textAlign: 'center', fontFamily: FONT, color: '#fff'}}>
                <Pill k={1} size={40} color={SUN}>NEXT QUESTION</Pill>
                <div style={{fontWeight: 900, fontSize: 78, lineHeight: 1.08, marginTop: 34, letterSpacing: -1}}>1 message, 1,000 people. How?</div>
                <svg width={890} height={560}>
                  <Letter x={445} y={70} s={1.5} lock={1} />
                  {Array.from({length: 60}, (_, i) => {
                    const at = c.group - 22 + i * 0.6;
                    const k = ramp(f, at, 12);
                    const x = 60 + (i % 12) * 70, y = 260 + Math.floor(i / 12) * 62;
                    return k > 0 ? <g key={i} opacity={k}><path d={`M445 108L${mix(445, x, k)} ${mix(108, y - 26, k)}`} stroke={MINT} strokeWidth={2} opacity={0.28} /><circle cx={x} cy={y - 8} r={11} fill={i % 3 ? SUN : MINT} /><path d={`M${x - 18} ${y + 22}q18 -34 36 0z`} fill={i % 3 ? SUN : MINT} /></g> : null;
                  })}
                </svg>
              </div>
            ) : null}
          </AbsoluteFill>
        );
      })() : null}

      <Hook f={f} c={c} />
    </AbsoluteFill>
  );
};

export type {Pt};
