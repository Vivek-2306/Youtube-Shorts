// V4: the on-screen title. It stays at the top for the whole video (a viewer who joins late knows what this is),
// in the band between the header and the content. Same on the first and last frame, so the loop holds.
import React from 'react';
import {FONT, WEIGHT, withAlpha} from '../theme';
import {fitFont} from '../layout';
import type {Box} from '../layout';

export const TitleBand: React.FC<{text: string; box: Box; u: number; accent: string}> = ({text, box, u, accent}) => {
  const size = fitFont(text, 46 * u, 30 * u, box.width - 60 * u, box.height * 0.8, 1.1);
  return (
    <div style={{position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, display: 'flex', alignItems: 'center', gap: 18 * u,
      padding: `0 ${24 * u}px`, boxSizing: 'border-box', borderRadius: 22 * u, background: 'rgba(0,0,0,.38)', border: `${2 * u}px solid ${withAlpha(accent, 0.35)}`,
      boxShadow: `0 ${10 * u}px ${30 * u}px rgba(0,0,0,.25)`}}>
      <div style={{width: 8 * u, alignSelf: 'stretch', margin: `${18 * u}px 0`, borderRadius: 99, background: accent, flex: 'none'}} />
      <div style={{fontFamily: FONT, fontWeight: WEIGHT.black, fontSize: size, lineHeight: 1.1, color: '#fff', letterSpacing: -0.01 * size,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: `0 ${2 * u}px ${8 * u}px rgba(0,0,0,.5)`}}>{text}</div>
    </div>
  );
};
