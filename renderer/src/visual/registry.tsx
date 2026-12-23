// Component name -> renderer. Names and props are defined in spec.ts; steps come from sims.ts.
import React from 'react';
import type {VisualProps} from './parts';
import {BinarySearch, LinearSearch, SlidingWindow, TwoPointers} from './components/Arrays';
import {BigO, GraphSearch, HashMap, HeapTopK, Queue, Stack} from './components/DSA';
import {Architecture, DbIndex, RateLimiter, archGeometry} from './components/Systems';
import {ContextWindow, Embeddings, NeuralNet, Temperature, Tokenizer} from './components/AI';
import {CallStack, CodeTrace, EventLoop} from './components/Prog';
import {Journey} from './components/Story';
import {Bars, Evolution, GeoCompare, GeoLocate, GeoTrueSize} from './components/Explain';
import {DP, Git, Join, Recursion, Sort} from './components/Concepts';
import {Docker, Dns, Jwt, Kafka, LoadBalancer} from './components/Infra';
import {Agent, Mcp, Rag} from './components/Agents';

export type VisualDef = {
  Comp: React.FC<VisualProps>;
  transition: number; // seconds each step's change takes
  /** optional camera focus point (stage coordinates) for the current step */
  focus?: (v: VisualProps) => {x: number; y: number} | null;
};

export const VISUALS: Record<string, VisualDef> = {
  'algo.binarySearch': {Comp: BinarySearch, transition: 0.5},
  'algo.linearSearch': {Comp: LinearSearch, transition: 0.35},
  'algo.twoPointers': {Comp: TwoPointers, transition: 0.45},
  'algo.slidingWindow': {Comp: SlidingWindow, transition: 0.45},
  'algo.bigO': {Comp: BigO, transition: 0.8},
  'ds.hashMap': {Comp: HashMap, transition: 1.0},
  'ds.stack': {Comp: Stack, transition: 0.5},
  'ds.queue': {Comp: Queue, transition: 0.5},
  'algo.graphSearch': {Comp: GraphSearch, transition: 0.45},
  'ds.heapTopK': {Comp: HeapTopK, transition: 0.5},
  'sys.architecture': {
    Comp: Architecture,
    transition: 0.85,
    focus: (v) => {
      const cur = v.i >= 0 ? v.steps[v.i] : null;
      if (!cur || !cur.active.length) return null;
      const {pos} = archGeometry(v.props, v.W, v.H, v.u, v.portrait);
      const pts = cur.active.map((id: string) => pos[id]).filter(Boolean);
      return pts.length ? {x: pts.reduce((a: number, p: any) => a + p.x, 0) / pts.length, y: pts.reduce((a: number, p: any) => a + p.y, 0) / pts.length} : null;
    },
  },
  'sys.rateLimiter': {Comp: RateLimiter, transition: 0.6},
  'sys.dbIndex': {Comp: DbIndex as React.FC<VisualProps>, transition: 0.6},
  'ai.tokenizer': {Comp: Tokenizer, transition: 0.9},
  'ai.embeddings': {Comp: Embeddings, transition: 0.9},
  'ai.contextWindow': {Comp: ContextWindow, transition: 0.5},
  'ai.temperature': {Comp: Temperature, transition: 0.8},
  'ai.neuralNet': {Comp: NeuralNet, transition: 0.8},
  'prog.codeTrace': {Comp: CodeTrace, transition: 0.3},
  'prog.callStack': {Comp: CallStack, transition: 0.45},
  'prog.eventLoop': {Comp: EventLoop, transition: 0.45},
  'story.journey': {Comp: Journey, transition: 1.1},
  'toon.scene': {Comp: () => null, transition: 1}, // drawn full screen by VisualScene
  'anime.scene': {Comp: () => null, transition: 1}, // same
  'story.evolution': {Comp: Evolution, transition: 0.7},
  'geo.compare': {Comp: GeoCompare, transition: 0.6},
  'geo.trueSize': {Comp: GeoTrueSize, transition: 1.6},
  'geo.locate': {Comp: GeoLocate, transition: 1.2},
  'data.bars': {Comp: Bars, transition: 0.8},
  'algo.sort': {Comp: Sort, transition: 0.4},
  'prog.recursion': {Comp: Recursion, transition: 0.45},
  'algo.dp': {Comp: DP, transition: 0.5},
  'ai.agent': {Comp: Agent, transition: 0.9},
  'ai.rag': {Comp: Rag, transition: 1.0},
  'ai.mcp': {Comp: Mcp, transition: 0.9},
  'sys.kafka': {Comp: Kafka, transition: 0.6},
  'sys.loadBalancer': {Comp: LoadBalancer, transition: 0.8},
  'sys.dns': {Comp: Dns, transition: 1.0},
  'sec.jwt': {Comp: Jwt, transition: 0.6},
  'dev.docker': {Comp: Docker, transition: 0.5},
  'dev.git': {Comp: Git, transition: 0.5},
  'db.join': {Comp: Join, transition: 0.5},
};
