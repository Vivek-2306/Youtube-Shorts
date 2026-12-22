// Story videos: one continuous, hand-directed world instead of separate slides. Pick one with script.story.
import type React from 'react';
import {MapLie, sounds as mapSounds} from './MapLie';
import {Microwave, sounds as microwaveSounds} from './Microwave';
import {OfflineMessage, sounds as offlineSounds} from './OfflineMessage';
import {WeakGlue, sounds as glueSounds} from './WeakGlue';
import type {StoryProps, StorySound} from './kit';

export type Story = {Comp: React.FC<StoryProps>; sounds: (p: Pick<StoryProps, 'scenes' | 'starts' | 'fps'>) => StorySound[]; accent: string; scenes: number};
export const STORIES: Record<string, Story> = {
  'offline-message': {Comp: OfflineMessage, sounds: offlineSounds, accent: '#5eead4', scenes: 16},
  'weak-glue': {Comp: WeakGlue, sounds: glueSounds, accent: '#ffd24a', scenes: 15},
  'map-lie': {Comp: MapLie, sounds: mapSounds, accent: '#4fd8eb', scenes: 14},
  microwave: {Comp: Microwave, sounds: microwaveSounds, accent: '#ff9f5a', scenes: 12},
};
