import React from 'react';
import {AbsoluteFill, Img, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONT, RADIUS, WEIGHT, withAlpha} from '../theme';
import type {Brand} from '../types';
import type {Layout} from '../layout';
import {springAt} from '../motion';

export const initials = (name: string) =>
  String(name || '?')
    .replace(/^@/, '')
    .split(/[\s_\-.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

/** Channel avatar (image if available, otherwise initials on the accent). */
export const Avatar: React.FC<{brand: Brand; size: number; accent: string; ring?: number}> = ({brand, size, accent, ring = 0}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: 999,
      flexShrink: 0,
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: `linear-gradient(135deg, ${accent} 0%, ${withAlpha(accent, 0.55)} 100%)`,
      boxShadow: ring ? `0 0 0 ${ring}px ${withAlpha(accent, 0.35)}` : undefined,
      fontFamily: FONT,
      fontWeight: WEIGHT.black,
      fontSize: size * 0.4,
      color: '#0b1020',
    }}
  >
    {brand.avatarUrl ? (
      <Img src={brand.avatarUrl} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    ) : (
      initials(brand.channel)
    )}
  </div>
);

/** Persistent header: channel badge (left) and per-scene progress bar. */
export const Header: React.FC<{
  brand: Brand;
  accent: string;
  layout: Layout;
  sceneStarts: number[];
  sceneLengths: number[];
  categoryLabel?: string;
}> = ({brand, accent, layout, sceneStarts, sceneLengths, categoryLabel}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {u, header} = layout;
  const intro = springAt(frame, fps, -20, 'soft'); // there from the first frame
  const total = sceneLengths.reduce((a, b) => a + b, 0) || 1;
  const gap = 8 * u;
  const barW = header.width;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: header.left,
          top: header.top,
          width: header.width,
          display: 'flex',
          alignItems: 'center',
          gap: 18 * u,
          opacity: intro,
          transform: `translateY(${(1 - intro) * -20 * u}px)`,
        }}
      >
        <Avatar brand={brand} size={64 * u} accent={accent} />
        <div style={{display: 'flex', flexDirection: 'column', minWidth: 0}}>
          <div
            style={{
              fontFamily: FONT,
              fontWeight: WEIGHT.heavy,
              fontSize: 32 * u,
              color: COLORS.text,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {brand.channel}
          </div>
          {brand.handle ? (
            <div style={{fontFamily: FONT, fontWeight: WEIGHT.semibold, fontSize: 24 * u, color: COLORS.textDim}}>{brand.handle}</div>
          ) : null}
        </div>
        {categoryLabel ? (
          <div
            style={{
              marginLeft: 'auto',
              padding: `${8 * u}px ${18 * u}px`,
              borderRadius: RADIUS.pill,
              border: `${2 * u}px solid ${withAlpha(accent, 0.5)}`,
              color: accent,
              fontFamily: FONT,
              fontWeight: WEIGHT.heavy,
              fontSize: 22 * u,
              letterSpacing: 2 * u,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {categoryLabel}
          </div>
        ) : null}
      </div>
      {/* progress: one segment per scene */}
      <div
        style={{
          position: 'absolute',
          left: header.left,
          top: header.top + header.height - 8 * u,
          width: barW,
          height: 8 * u,
          display: 'flex',
          gap,
          opacity: intro,
        }}
      >
        {sceneLengths.map((len, i) => {
          const fill = interpolate(frame, [sceneStarts[i], sceneStarts[i] + len], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <div
              key={i}
              style={{
                flex: `${len / total} 1 0`,
                height: '100%',
                borderRadius: 99,
                background: withAlpha('#ffffff', 0.14),
                overflow: 'hidden',
              }}
            >
              <div style={{width: `${fill * 100}%`, height: '100%', background: accent, borderRadius: 99}} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
