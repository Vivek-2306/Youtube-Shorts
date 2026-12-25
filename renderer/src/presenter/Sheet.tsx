// Character sheet for review: Bit's poses, eyes and mouth shapes, big and side by side.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT, WEIGHT} from '../theme';
import {Sprite, sprite} from './Presenter';
import type {Eyes, Mouth, Pose} from './Presenter';

const CELLS: [string, Pose, Eyes, Mouth, number?][] = [
  ['idle', 'idle', 'open', 'closed'], ['talk: a', 'idle', 'open', 'open'], ['talk: o', 'idle', 'open', 'o'], ['talk: e', 'idle', 'open', 'wide'],
  ['blink', 'idle', 'blink', 'closed'], ['wave', 'wave', 'happy', 'smile', 0], ['wave (swing)', 'wave', 'happy', 'open', 1], ['point at card', 'point', 'side', 'open'],
  ['thumbs up', 'thumbs', 'happy', 'smile'], ['wow (a number)', 'idle', 'wow', 'o'], ['happy', 'idle', 'happy', 'smile'], ['explaining', 'point', 'open', 'wide'],
];

export const PresenterSheet: React.FC = () => (
  <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 30%, #0a2a31, #05171b)', padding: 50, display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignContent: 'flex-start'}}>
    <div style={{width: '100%', fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: 56, color: '#e8fffb'}}>Meet Bit <span style={{color: '#5eead4', fontSize: 34}}>· the channel's presenter</span></div>
    {CELLS.map(([label, pose, eyes, mouth, wave]) => (
      <div key={label} style={{width: 320, height: 400, borderRadius: 24, background: 'rgba(255,255,255,.04)', border: '2px solid rgba(94,234,212,.18)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10}}>
        <Sprite cells={sprite(pose, eyes, mouth, {wave})} px={8} />
        <div style={{fontFamily: FONT, fontWeight: WEIGHT.heavy, fontSize: 26, color: '#87a6ab'}}>{label}</div>
      </div>
    ))}
  </AbsoluteFill>
);
