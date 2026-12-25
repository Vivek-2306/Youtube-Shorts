// Registry of looks. 'classic' is the original style: its Background and the shared SCENES.
import React from 'react';
import {Background} from '../components/Background';
import type {Look, LookId} from './types';
import {LOOK_IDS} from './types';
import {codeLook} from './code';
import {blueprintLook} from './blueprint';
import {isoLook} from './iso';
import {newsLook} from './news';
import {flowmapLook} from './flowmap';

export const classicLook: Look = {id: 'classic', Background: ({accent, sceneStarts}) => React.createElement(Background, {accent, sceneStarts}), scenes: {}, caption: 'pill', camera: 'cut'};

export const LOOKS: Record<LookId, Look> = {classic: classicLook, code: codeLook, blueprint: blueprintLook, iso: isoLook, newsroom: newsLook, flowmap: flowmapLook};

export const lookFor = (id?: string | null): Look => (id && (LOOK_IDS as string[]).includes(id) ? LOOKS[id as LookId] : classicLook);

export {LOOK_IDS};
export type {Look, LookId};
