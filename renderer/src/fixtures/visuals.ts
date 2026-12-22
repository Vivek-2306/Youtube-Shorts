// Preview data for the visual components: one scene per component, with realistic narration and fake word timings.
// Open in Remotion Studio (composition "VisualsShort" / "VisualsWide") or render stills from it.
import type {Scene, ShortProps} from '../types';
import {evenWords} from '../timing';
import {normalizeVisual} from '../visual/spec';

const FPS = 30;
const LEAD = 6;
const PAD = 0.45;

type Draft = {heading: string; narration: string; visual: Record<string, any>; emphasis?: string[]};

const make = (d: Draft): Scene => {
  const words = evenWords(d.narration);
  const end = words.length ? words[words.length - 1].end : 1;
  const visual = normalizeVisual(d.visual);
  if (!visual) throw new Error('fixture visual invalid: ' + d.visual.component);
  return {type: 'text', heading: d.heading, emphasis: d.emphasis, narration: d.narration, visual, audioUrl: '', audioOffsetFrames: LEAD, durationFrames: LEAD + Math.ceil((end + PAD) * FPS), words};
};

export const visualDrafts: Draft[] = [
  {
    heading: 'Binary search',
    narration: 'Look at the middle first. Twenty four is too big, so the whole right half is gone. Eight is too small, drop the left. Third check, twelve. Found it.',
    visual: {component: 'algo.binarySearch', props: {array: [3, 8, 12, 19, 24, 31, 40, 52, 67], target: 12}, beats: [{on: 'middle', do: 'start'}, {on: 'twenty four', do: 'step'}, {on: 'right half', do: 'step'}, {on: 'eight', do: 'step'}, {on: 'drop the left', do: 'step'}, {on: 'found', do: 'end'}]},
  },
  {
    heading: 'The slow way: check every item',
    narration: 'A linear search checks one item at a time until it finds the one you want.',
    visual: {component: 'algo.linearSearch', props: {array: [7, 2, 9, 4, 11, 5, 8], target: 11}},
  },
  {
    heading: 'Two pointers',
    narration: 'Put one pointer at each end. If the sum is too big, move the right pointer in. Too small, move the left one. They meet at the answer.',
    visual: {component: 'algo.twoPointers', props: {array: [1, 3, 4, 6, 8, 11], target: 10}},
  },
  {
    heading: 'Sliding window',
    narration: 'Instead of adding three numbers again for every position, slide the window. Subtract the one that leaves, add the one that enters.',
    visual: {component: 'algo.slidingWindow', props: {array: [2, 1, 5, 1, 3, 2, 8, 1], k: 3}},
  },
  {
    heading: 'How fast does it grow?',
    narration: 'Constant time stays flat. Log n barely moves. Linear grows with the input. And n squared explodes as soon as the list gets big.',
    visual: {component: 'algo.bigO', props: {show: ['1', 'logn', 'n', 'nlogn', 'n2'], focus: 'n2'}, beats: [{on: 'explodes', do: 'end'}]},
  },
  {
    heading: 'Hash map',
    narration: 'Each username goes through a hash function that turns it into a bucket number. To find one later, hash it again and jump straight to its bucket.',
    visual: {component: 'ds.hashMap', props: {keys: ['maya', 'omar', 'zoe', 'li'], buckets: 5, lookup: 'zoe'}},
  },
  {
    heading: 'Undo is a stack',
    narration: 'Every edit is pushed on top of the stack. Press undo and the last edit pops off first.',
    visual: {component: 'ds.stack', props: {ops: ['push type', 'push bold', 'push delete', 'pop', 'pop'], title: 'Undo history'}},
  },
  {
    heading: 'Print queue',
    narration: 'Documents join the back of the queue. The printer always takes the one at the front, first in, first out.',
    visual: {component: 'ds.queue', props: {ops: ['enqueue doc1', 'enqueue doc2', 'enqueue doc3', 'dequeue', 'enqueue doc4', 'dequeue'], title: 'Printer'}},
  },
  {
    heading: 'BFS: friends of friends',
    narration: 'Breadth first search visits your direct friends first, then their friends, level by level, using a queue.',
    visual: {component: 'algo.graphSearch', props: {nodes: ['You', 'Ana', 'Ben', 'Cy', 'Dev', 'Eli'], edges: [['You', 'Ana'], ['You', 'Ben'], ['Ana', 'Cy'], ['Ben', 'Dev'], ['Cy', 'Eli'], ['Dev', 'Eli']], start: 'You', mode: 'bfs'}},
  },
  {
    heading: 'Top 3 with a heap',
    narration: 'Keep a small heap of the best three. A new number only gets in if it beats the smallest one at the top.',
    visual: {component: 'ds.heapTopK', props: {stream: [5, 1, 9, 3, 7, 2, 8], k: 3}},
  },
  {
    heading: 'Cache-aside',
    narration: 'The app asks the API for a product. The API checks Redis first. It is a miss, so it reads the database, saves the result in Redis, and replies. Next time it is a hit.',
    visual: {
      component: 'sys.architecture',
      camera: 'focus',
      props: {
        nodes: [{id: 'app', kind: 'client', label: 'App'}, {id: 'api', kind: 'service', label: 'API'}, {id: 'redis', kind: 'cache', label: 'Redis'}, {id: 'db', kind: 'db', label: 'Database'}],
        links: [['app', 'api'], ['api', 'redis'], ['api', 'db']],
        events: [
          {type: 'req', from: 'app', to: 'api', label: 'GET /product', on: 'asks'},
          {type: 'req', from: 'api', to: 'redis', on: 'checks'},
          {type: 'miss', node: 'redis', on: 'miss'},
          {type: 'req', from: 'api', to: 'db', on: 'reads'},
          {type: 'res', from: 'db', to: 'api'},
          {type: 'store', node: 'redis', on: 'saves'},
          {type: 'res', from: 'api', to: 'app', label: '200', on: 'replies'},
          {type: 'hit', node: 'redis', on: 'hit'},
        ],
      },
    },
  },
  {
    heading: 'Load balancer',
    narration: 'Requests hit the load balancer, which sends them to server one, then server two. When server two goes down, traffic simply goes to the others.',
    visual: {
      component: 'sys.architecture',
      props: {
        nodes: [{id: 'users', kind: 'user', label: 'Users'}, {id: 'lb', kind: 'lb', label: 'Load balancer'}, {id: 's1', kind: 'service', label: 'Server 1'}, {id: 's2', kind: 'service', label: 'Server 2'}, {id: 's3', kind: 'service', label: 'Server 3'}],
        links: [['users', 'lb'], ['lb', 's1'], ['lb', 's2'], ['lb', 's3']],
        events: [
          {type: 'req', from: 'users', to: 'lb'},
          {type: 'req', from: 'lb', to: 's1', on: 'server one'},
          {type: 'req', from: 'lb', to: 's2', on: 'server two'},
          {type: 'fail', node: 's2', on: 'down'},
          {type: 'req', from: 'lb', to: 's3', on: 'others'},
        ],
      },
    },
  },
  {
    heading: 'Rate limiting',
    narration: 'Each request takes a token from the bucket. When a burst empties it, extra requests get a four twenty nine. Tokens refill over time.',
    visual: {component: 'sys.rateLimiter', props: {capacity: 3, refill: 1, requests: 7}},
  },
  {
    heading: 'Why indexes are fast',
    narration: 'Without an index the database checks every row. With an index, a sorted tree, it follows three hops straight to the row.',
    visual: {component: 'sys.dbIndex', props: {table: 'users', column: 'email', target: 'priya@mail.com'}, beats: [{on: 'checks', do: 'step'}, {on: 'index', do: 'step'}, {on: 'follows', do: 'step'}]},
  },
  {
    heading: 'How ChatGPT reads',
    narration: 'The model never sees letters. Your sentence is split into tokens, little word pieces. Each token becomes a number. Eight tokens for four words.',
    visual: {component: 'ai.tokenizer', props: {text: 'Tokenization is surprisingly important!'}, beats: [{on: 'split into', do: 'split'}, {on: 'becomes a number', do: 'ids'}, {on: 'eight tokens', do: 'count'}]},
  },
  {
    heading: 'Embeddings',
    narration: 'Every word becomes a point. Words with similar meanings land close together. Now search for pear. Its nearest neighbours are apple, mango and banana.',
    visual: {component: 'ai.embeddings', props: {groups: [{label: 'fruit', items: ['apple', 'mango', 'banana']}, {label: 'vehicles', items: ['car', 'bus', 'train']}, {label: 'code', items: ['python', 'java', 'rust']}], query: 'pear', near: 'fruit'}, beats: [{on: 'similar meanings', do: 'groups'}, {on: 'search for', do: 'query'}, {on: 'nearest', do: 'nearest'}]},
  },
  {
    heading: 'Context window',
    narration: 'A model only sees a fixed window of tokens. As new words come in, the oldest ones fall out, and the model simply forgets them.',
    visual: {component: 'ai.contextWindow', props: {text: 'my name is Riya and I love chess but please remind me what my name was', size: 6}},
  },
  {
    heading: 'Temperature',
    narration: 'At low temperature the model almost always picks blue. Turn it up to one and other words get a chance. At high temperature the odds flatten out, so even falling gets a real chance.',
    visual: {component: 'ai.temperature', props: {prompt: 'The sky is', options: [{token: 'blue', prob: 0.7}, {token: 'clear', prob: 0.15}, {token: 'falling', prob: 0.08}, {token: 'pizza', prob: 0.02}], temps: [0.2, 1, 2]}, beats: [{on: 'low temperature', do: 'low'}, {on: 'up to one', do: 'mid'}, {on: 'high temperature', do: 'high'}]},
  },
  {
    heading: 'A neural network',
    narration: 'Pixels go in. Each layer weighs everything from the layer before. The last layer votes, and cat wins.',
    visual: {component: 'ai.neuralNet', props: {layers: [3, 4, 4, 2], inputs: ['ears', 'whiskers', 'tail'], outputs: ['cat', 'dog'], winner: 'cat'}},
  },
  {
    heading: 'Watch the loop run',
    narration: 'Total starts at zero. The loop adds one, then two, then three. Finally it prints six.',
    visual: {component: 'prog.codeTrace', props: {lang: 'python', code: 'total = 0\nfor i in range(1, 4):\n    total += i\nprint(total)'}, beats: [{on: 'prints six', do: 'print'}]},
  },
  {
    heading: 'Recursion and the call stack',
    narration: 'Factorial of four calls factorial of three, which calls two, which calls one. Then they return, one by one, until we get twenty four.',
    visual: {component: 'prog.callStack', props: {fn: 'factorial', n: 4}, beats: [{on: 'then they return', do: 'return'}, {on: 'twenty four', do: 'end'}]},
  },
  {
    heading: 'The event loop',
    narration: 'A prints first. The timeout waits in the task queue, the promise in the microtask queue. D prints. Then microtasks run, so C, and only then B.',
    visual: {component: 'prog.eventLoop', props: {code: [{type: 'log', text: 'A'}, {type: 'timeout', text: 'B'}, {type: 'promise', text: 'C'}, {type: 'log', text: 'D'}]}, beats: [{on: 'microtasks run', do: 'micro'}, {on: 'only then', do: 'task'}]},
  },
  {
    heading: 'Where your order goes',
    narration: 'You tap buy. The order goes from the shop to the warehouse, then a truck brings it to your home.',
    visual: {component: 'story.journey', props: {stops: [{prop: 'phone', label: 'Your phone'}, {prop: 'shop', label: 'Shop'}, {prop: 'warehouse', label: 'Warehouse'}, {prop: 'home', label: 'Home'}], mover: 'parcel', legs: ['Order placed', 'Packed at the warehouse', 'Delivered by truck']}, beats: [{on: 'shop', do: 'move'}, {on: 'warehouse', do: 'move'}, {on: 'your home', do: 'arrive'}]},
  },
];

export const visualScenes: Scene[] = visualDrafts.map(make);

export const visualProps: ShortProps = {
  scenes: visualScenes,
  totalFrames: visualScenes.reduce((n, s) => n + s.durationFrames, 0),
  channel: 'Your Channel',
  brand: {channel: 'Your Channel', handle: '@yourchannel', avatarUrl: null},
  category: 'dsa',
  accent: '',
  theme: 'midnight',
  musicUrl: null,
  sfx: {},
};
