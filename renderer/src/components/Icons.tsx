import React from 'react';

// Minimal stroke icons (no icon-font dependency). `draw` 0..1 animates the stroke.
type P = {size: number; color: string; draw?: number; strokeWidth?: number};

const Svg: React.FC<P & {children: React.ReactNode}> = ({size, color, strokeWidth = 2.4, children}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const dash = (len: number, draw = 1) => ({strokeDasharray: len, strokeDashoffset: len * (1 - draw)});

export const CheckIcon: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" style={dash(22, p.draw)} />
  </Svg>
);

export const CrossIcon: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" style={dash(34, p.draw)} />
  </Svg>
);

export const BulbIcon: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2.2h5c.1-1 .5-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
  </Svg>
);

export const BoltIcon: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
  </Svg>
);

export const BellIcon: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2zM10 21h4" />
  </Svg>
);

export const ArrowIcon: React.FC<P> = (p) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);

export const ThumbIcon: React.FC<P & {filled?: boolean}> = ({filled, ...p}) => (
  <Svg {...p}>
    <path d="M7 11v10H3V11h4zM7 11l4.5-8a2.5 2.5 0 0 1 2.5 2.5V9h5.2a2 2 0 0 1 2 2.3l-1.3 8a2 2 0 0 1-2 1.7H7" fill={filled ? p.color : 'none'} />
  </Svg>
);
