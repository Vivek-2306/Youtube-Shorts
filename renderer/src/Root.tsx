import {flowProps, flowUiProps, flowVisualProps} from './fixtures/flowmap';
import React from 'react';
import {Composition} from 'remotion';
import {Short} from './Short';
import type {ShortProps} from './types';
import {demoProps} from './fixtures/demo';
import {visualProps, visualProps4} from './fixtures/visuals';
import {LOOK_IDS} from './looks/types';
import {PresenterSheet} from './presenter/Sheet';

export const FPS = 30;

// Same component, three frame shapes. The layout system adapts content to each.
export const FORMATS = {
  Short: {width: 1080, height: 1920}, // 9:16 (YouTube Shorts, Reels, TikTok)
  Square: {width: 1080, height: 1080}, // 1:1
  Wide: {width: 1920, height: 1080}, // 16:9
} as const;

export const Root: React.FC = () => {
  return (
    <>
      {Object.entries(FORMATS).map(([id, size]) => (
        <Composition
          key={id}
          id={id}
          component={Short}
          width={size.width}
          height={size.height}
          fps={FPS}
          durationInFrames={demoProps.totalFrames}
          defaultProps={demoProps as ShortProps}
          calculateMetadata={({props}) => ({durationInFrames: Math.max(30, props.totalFrames)})}
        />
      ))}
      <Composition id="Visuals4Short" component={Short} width={FORMATS.Short.width} height={FORMATS.Short.height} fps={FPS} durationInFrames={visualProps4.totalFrames} defaultProps={visualProps4 as ShortProps} />
      {/* flow map look: a system walkthrough, and the animated visuals inside its stage cards */}
      <Composition id="FlowMapDemo" component={Short} width={FORMATS.Short.width} height={FORMATS.Short.height} fps={FPS} durationInFrames={flowProps.totalFrames} defaultProps={flowProps as ShortProps} />
      {/* the presenter: character sheet, and a full video with Bit */}
      <Composition id="PresenterSheet" component={PresenterSheet} width={1480} height={1440} fps={FPS} durationInFrames={1} />
      <Composition id="PresenterDemo" component={Short} width={FORMATS.Short.width} height={FORMATS.Short.height} fps={FPS} durationInFrames={flowUiProps.totalFrames} defaultProps={{...flowUiProps, presenter: 'bit'} as ShortProps} />
      <Composition id="FlowMapCards" component={Short} width={FORMATS.Short.width} height={FORMATS.Short.height} fps={FPS} durationInFrames={flowUiProps.totalFrames} defaultProps={flowUiProps as ShortProps} />
      <Composition id="FlowMapVisuals" component={Short} width={FORMATS.Short.width} height={FORMATS.Short.height} fps={FPS} durationInFrames={flowVisualProps.totalFrames} defaultProps={flowVisualProps as ShortProps} />
      {/* one preview per look (the demo script drawn in each art direction) */}
      {LOOK_IDS.filter((l) => l !== 'classic').map((look) => (
        <Composition
          key={'Look' + look}
          id={'Look-' + look}
          component={Short}
          width={FORMATS.Short.width}
          height={FORMATS.Short.height}
          fps={FPS}
          durationInFrames={demoProps.totalFrames}
          defaultProps={{...(demoProps as ShortProps), look}}
        />
      ))}
      {/* visual component gallery (one scene per animated component) */}
      {(['Short', 'Wide'] as const).map((id) => (
        <Composition
          key={'Visuals' + id}
          id={'Visuals' + id}
          component={Short}
          width={FORMATS[id].width}
          height={FORMATS[id].height}
          fps={FPS}
          durationInFrames={visualProps.totalFrames}
          defaultProps={visualProps as ShortProps}
        />
      ))}
    </>
  );
};
