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

// Phase 4: concepts that had no animation before (composition "Visuals4Short")
export const visualDrafts4: Draft[] = [
  {heading: 'Bubble sort', narration: 'Compare two neighbours. If the left one is bigger, swap them. Keep going and the biggest number bubbles to the end.', visual: {component: 'algo.sort', props: {array: [5, 2, 8, 1, 9, 3], mode: 'bubble'}}},
  {heading: 'Merge sort', narration: 'Split the list into single numbers. Then merge pairs in order, then bigger groups, until one sorted list is left.', visual: {component: 'algo.sort', props: {array: [38, 27, 43, 3, 9, 82, 10], mode: 'merge'}}},
  {heading: 'Recursion', narration: 'fib of four calls fib of three and fib of two, and each of those calls smaller ones, until the base case returns one or zero.', visual: {component: 'prog.recursion', props: {fn: 'fib', n: 4}}},
  {heading: 'Memoization', narration: 'With a memo, fib of five only computes each value once. Every repeated call is answered from the cache.', visual: {component: 'prog.recursion', props: {fn: 'fib', n: 5, memo: true}, beats: [{on: 'repeated call', do: 'cached'}]}},
  {heading: 'Climbing stairs', narration: 'The ways to reach a stair are the ways to reach the one before plus the two before. Fill the table left to right.', visual: {component: 'algo.dp', props: {problem: 'stairs', n: 6}}},
  {heading: 'Longest common subsequence', narration: 'When letters match, take the diagonal plus one. Otherwise take the best of top and left.', visual: {component: 'algo.dp', props: {problem: 'lcs', a: 'ABCB', b: 'BDCB'}}},
  {heading: 'An AI agent', narration: 'The agent thinks, then calls a tool to search flights. It reads the result, then books the cheapest one, and answers.', visual: {component: 'ai.agent', props: {goal: 'Book the cheapest flight to Goa', steps: [{think: 'I need prices first', tool: 'search_flights', input: 'BLR to GOI', result: 'cheapest ₹3,200'}, {think: 'Book the cheapest', tool: 'book', result: 'booked 6E-512'}], answer: 'Booked for ₹3,200'}}},
  {heading: 'RAG', narration: 'Your question becomes a vector. The closest documents are found and pasted into the prompt, so the model answers from your data.', visual: {component: 'ai.rag', props: {question: 'What is our refund window?', docs: ['Refund policy', 'Shipping times', 'Office hours', 'Returns FAQ'], hits: [0, 3], answer: '30 days from delivery'}}},
  {heading: 'MCP', narration: 'Claude connects to two MCP servers. Each lists its tools. The model calls query on Postgres and gets five rows back.', visual: {component: 'ai.mcp', props: {host: 'Claude', servers: [{name: 'GitHub', tools: ['list_issues', 'create_pr']}, {name: 'Postgres', tools: ['query', 'schema']}], call: {server: 'Postgres', tool: 'query', input: 'top users', result: '5 rows'}}}},
  {heading: 'Kafka partitions', narration: 'The key decides the partition, so every event for one user stays in order. Each consumer in the group reads its own partitions.', visual: {component: 'sys.kafka', props: {topic: 'orders', partitions: 3, messages: [{key: 'u1'}, {key: 'u2'}, {key: 'u1'}, {key: 'u3'}, {key: 'u2'}, {key: 'u4'}], consumers: 2}}},
  {heading: 'Load balancer', narration: 'Requests go to each server in turn. When server B fails its health check, it is taken out and traffic skips it.', visual: {component: 'sys.loadBalancer', props: {servers: ['A', 'B', 'C'], requests: 7, algo: 'roundRobin', fail: {server: 1, at: 4}}, beats: [{on: 'fails its health', do: 'fail'}]}},
  {heading: 'DNS and a CDN', narration: 'The resolver asks the root, then the com servers, then the name server, and gets the address of the nearest CDN edge.', visual: {component: 'sys.dns', props: {domain: 'shop.com', cdn: true}}},
  {heading: 'JWT', narration: 'A token is a header, a payload and a signature. Change the role to admin and the signature no longer matches.', visual: {component: 'sec.jwt', props: {claims: [{key: 'sub', value: '42'}, {key: 'role', value: 'user'}], tamper: {key: 'role', value: 'admin'}}, beats: [{on: 'role to admin', do: 'tamper'}]}},
  {heading: 'Docker layers', narration: 'Every line in the Dockerfile adds a layer. Change the code and only the layers from that line up are rebuilt.', visual: {component: 'dev.docker', props: {layers: ['FROM node:20', 'WORKDIR /app', 'COPY package.json .', 'RUN npm install', 'COPY . .', 'CMD node app.js'], changed: 5, containers: 2}}},
  {heading: 'Git branches', narration: 'A branch is just a pointer. Commit on feature, switch back to main, then merge, and you get a commit with two parents.', visual: {component: 'dev.git', props: {ops: ['commit add login', 'branch feature', 'commit button', 'commit tests', 'checkout main', 'commit hotfix', 'merge feature']}}},
  {heading: 'LEFT JOIN', narration: 'For every user, find their orders. Ada has two, Linus has none so he keeps a null, and Grace has one.', visual: {component: 'db.join', props: {left: {name: 'users', cols: ['id', 'name'], rows: [[1, 'Ada'], [2, 'Linus'], [3, 'Grace']]}, right: {name: 'orders', cols: ['user_id', 'item'], rows: [[1, 'book'], [1, 'pen'], [3, 'mug']]}, type: 'left'}}},
];

export const visualScenes: Scene[] = visualDrafts.map(make);
export const visualScenes4: Scene[] = visualDrafts4.map(make);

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

export const visualProps4: ShortProps = {...visualProps, scenes: visualScenes4, totalFrames: visualScenes4.reduce((n, s) => n + s.durationFrames, 0), category: 'system'};
