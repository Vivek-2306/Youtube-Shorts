// Preview data for Remotion Studio and still-frame checks: one scene of every type, with fake word timings.
import type {Scene, ShortProps} from '../types';
import {evenWords} from '../timing';

const FPS = 30;
const LEAD = 6;
const PAD = 0.45;

type Draft = Omit<Scene, 'audioUrl' | 'audioOffsetFrames' | 'durationFrames' | 'words'>;

const make = (d: Draft): Scene => {
  const words = evenWords(d.narration);
  const end = words.length ? words[words.length - 1].end : 1;
  return {...d, audioUrl: '', audioOffsetFrames: LEAD, durationFrames: LEAD + Math.ceil((end + PAD) * FPS), words};
};

const drafts: Draft[] = [
  {
    type: 'hook',
    heading: 'Redis runs on one thread. So why is it so fast?',
    emphasis: ['one', 'fast'],
    narration: 'Redis runs on a single thread. So why is it one of the fastest databases around?',
  },
  {
    type: 'text',
    heading: 'The problem with disks',
    text: 'Reading from disk is like walking to the library. Memory is the book already on your desk.',
    emphasis: ['memory', 'disk'],
    narration: 'Most databases read from disk, which is slow. Memory is like a book already open on your desk.',
  },
  {
    type: 'stat',
    heading: 'Memory vs disk access',
    value: '100x',
    label: 'faster to read from RAM than SSD',
    note: 'Rough order of magnitude, it varies by hardware.',
    narration: 'Reading from memory is roughly a hundred times faster than reading from an SSD.',
  },
  {
    type: 'flow',
    heading: 'One loop handles every client',
    nodes: ['Clients', 'Event loop', 'In-memory data', 'Reply'],
    narration: 'Clients send commands to one event loop. It reads in-memory data and sends a reply, one command at a time.',
  },
  {
    type: 'compare',
    heading: 'Threads vs one event loop',
    left: {title: 'Many threads', points: ['Locks everywhere', 'Context switches', 'Harder to debug']},
    right: {title: 'One loop', points: ['No locks needed', 'Predictable order', 'Simple to reason']},
    narration: 'Many threads need locks and context switches. One loop needs no locks and keeps a predictable order.',
  },
  {
    type: 'steps',
    heading: 'What happens on GET',
    steps: ['Client sends GET user:42', 'Loop picks the command', 'Value read from memory', 'Reply sent back'],
    narration: 'The client sends a get. The loop picks the command, reads the value from memory, and sends the reply.',
  },
  {
    type: 'code',
    heading: 'Try it in Python',
    lang: 'python',
    focus: 4,
    code: 'import redis\n\nr = redis.Redis()\nr.set("user:42", "Ada")\nprint(r.get("user:42"))',
    narration: 'In Python, connect to Redis, set a key, and read it back. That is the whole round trip.',
  },
  {
    type: 'terminal',
    heading: 'Or from the command line',
    command: 'redis-cli SET user:42 Ada',
    output: 'OK',
    narration: 'From the terminal, redis cli sets the same key and replies OK.',
  },
  {
    type: 'bullets',
    heading: 'Where you will see it',
    bullets: ['Session storage', 'Rate limiting', 'Leaderboards'],
    narration: 'You will find it behind session storage, rate limiting and game leaderboards.',
  },
  {
    type: 'takeaway',
    heading: 'Key takeaways',
    points: ['Memory beats disk', 'One loop means no locks', 'Simple design scales far'],
    narration: 'Memory beats disk. One loop means no locks. And a simple design scales surprisingly far.',
  },
  {
    type: 'outro',
    heading: 'Follow for a new dev concept every day',
    teaser: 'How Redis survives a crash',
    narration: 'Follow for a new developer concept every day.',
  },
];

export const demoScenes: Scene[] = drafts.map(make);

export const demoProps: ShortProps = {
  scenes: demoScenes,
  totalFrames: demoScenes.reduce((n, s) => n + s.durationFrames, 0),
  channel: 'Your Channel',
  brand: {channel: 'Your Channel', handle: '@yourchannel', avatarUrl: null},
  category: 'system',
  accent: '',
  theme: 'midnight', // try: aurora, ember, royal, sakura, ocean, lime, graphite
  musicUrl: null,
  sfx: {},
};
