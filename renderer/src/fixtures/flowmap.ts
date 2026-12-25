// Preview for the FLOW MAP look ("Steal This System"): one system, stage by stage, with fake word timings.
import type {Scene, ShortProps} from '../types';
import {evenWords} from '../timing';
import {demoProps} from './demo';
import {visualProps4} from './visuals';

const FPS = 30;
type Draft = Omit<Scene, 'audioUrl' | 'audioOffsetFrames' | 'durationFrames' | 'words'>;
const make = (d: Draft): Scene => {
  const words = evenWords(d.narration);
  const end = words.length ? words[words.length - 1].end : 1;
  return {...d, audioUrl: '', audioOffsetFrames: 6, durationFrames: 6 + Math.ceil((end + 0.45) * FPS), words};
};

const drafts: Draft[] = [
  {type: 'hook', heading: 'How one UPI tap moves money between two banks', emphasis: ['one', 'two'], narration: 'One tap, two banks, and a switch in the middle. Here is the whole machine.'},
  {type: 'text', node: 'UPI app', sub: 'Builds the request', icon: '📱', heading: 'You tap Pay', text: 'You type the amount and your PIN. The app encrypts the PIN before it leaves your phone.', emphasis: ['encrypts'], narration: 'You type the amount and your PIN. The app encrypts that PIN before it ever leaves your phone.'},
  {type: 'bullets', node: 'Payer PSP', sub: 'Your app’s bank', icon: '🏦', heading: 'Payment service provider', bullets: ['Checks the request', 'Attaches your UPI ID', 'Forwards it to NPCI'], narration: 'Your app’s bank checks the request, attaches your UPI ID, and forwards it to NPCI.'},
  {type: 'steps', node: 'NPCI switch', sub: 'The central router', icon: '🔀', heading: 'The switch in the middle', steps: ['Reads the receiver’s UPI ID', 'Finds their bank', 'Routes the request'], narration: 'The NPCI switch reads the receiver’s UPI ID, finds their bank, and routes the request.'},
  {type: 'stat', node: 'Your bank', sub: 'Checks and debits', icon: '💳', heading: 'Your bank says yes or no', value: '1,00,000', label: 'Rupees: the usual daily UPI limit', note: 'Some banks and categories differ', narration: 'Your bank checks the PIN and your daily limit, usually one lakh rupees, then debits you.'},
  {type: 'compare', node: 'Pay vs Collect', sub: 'Who starts it', icon: '↔️', heading: 'Two ways to start', left: {title: 'Pay', points: ['You push money', 'You enter the PIN']}, right: {title: 'Collect', points: ['They request it', 'You approve with PIN']}, narration: 'With pay, you push the money. With collect, they request it and you approve with your PIN.'},
  {type: 'bullets', node: 'Receiver bank', sub: 'Credits the money', icon: '✅', heading: 'Money lands', bullets: ['Credits the account', 'Sends a success back', 'Both apps update'], narration: 'The receiver’s bank credits the account, sends success back, and both apps update.'},
  {type: 'outro', heading: 'Two banks, one switch, one tap', narration: 'Two banks, one switch, one tap. Now watch the first stage again.'},
];

export const flowScenes: Scene[] = drafts.map(make);
export const flowProps: ShortProps = {...demoProps, screenTitle: 'How UPI moves your money', scenes: flowScenes, totalFrames: flowScenes.reduce((n, s) => n + s.durationFrames, 0), look: 'flowmap', category: 'system'};
// the animated system visuals inside stage cards
export const flowVisualProps: ShortProps = {...visualProps4, look: 'flowmap'};

// the app-UI card kit (V2): an AI support agent, every stage drawn as the screen it happens on
const uiDrafts: Draft[] = [
  {type: 'hook', heading: 'The 5-stage AI agent that answers support tickets', emphasis: ['5-stage'], narration: 'This is the five stage system behind an AI agent that answers support tickets.'},
  {type: 'text', node: 'Customer asks', sub: 'A message comes in', icon: '💬', heading: 'A customer writes in', narration: 'A customer asks where their order is. The agent says it is checking, and asks for the order number.',
    ui: {kind: 'chat', app: 'Support', messages: [{from: 'me', text: 'Where is my order?'}, {from: 'bot', text: 'Checking that for you now.'}, {from: 'bot', text: 'What is your order number?'}, {from: 'me', text: '#48213'}]}},
  {type: 'code', node: 'Order lookup', sub: 'Calls the orders API', icon: '🔌', heading: 'The agent calls a tool', narration: 'The agent calls the orders API with that number. Two hundred OK, and the status comes back shipped.',
    ui: {kind: 'api', method: 'GET', url: '/v1/orders/48213', status: 200, body: '{\n  "status": "shipped",\n  "carrier": "BlueDart",\n  "eta": "Thursday"\n}'}},
  {type: 'stat', node: 'Guardrails', sub: 'Checks before replying', icon: '🛡️', heading: 'Every answer is checked', narration: 'Before it replies, guardrails check the answer. Confidence is high, cost is tiny, and it took under a second.',
    ui: {kind: 'dashboard', title: 'Agent monitor', metrics: [{label: 'Confidence', value: '94%'}, {label: 'Cost', value: '$0.002'}, {label: 'Latency', value: '820ms'}, {label: 'Tickets today', value: '1,240'}], trend: 'up'}},
  {type: 'text', node: 'Reply + notify', sub: 'Answers and updates', icon: '🔔', heading: 'The customer hears back', narration: 'The reply lands, the ticket closes, and the team only gets a summary.',
    ui: {kind: 'notify', items: [{app: 'Support', title: 'Your order ships Thursday', text: 'Tracking: BlueDart 7781'}, {app: 'Helpdesk', title: 'Ticket 48213 closed by AI', text: 'No human needed'}, {app: 'Slack', title: 'Daily summary: 1,240 tickets', text: '96% solved automatically'}]}},
  {type: 'text', node: 'Human handoff', sub: 'Hard cases go up', icon: '🙋', heading: 'When the AI is unsure', narration: 'If confidence is low, a human gets the ticket. They see the details and tap assign.',
    ui: {kind: 'screen', app: 'Helpdesk', title: 'Refund request', rows: [{label: 'Customer', value: 'Priya'}, {label: 'Amount', value: '₹2,400'}, {label: 'AI confidence', value: '41%'}], button: 'Assign'}},
  {type: 'outro', heading: 'Ask, look up, check, reply, hand off', narration: 'Ask, look up, check, reply, and hand off. And the next message starts it all again.'},
];
export const flowUiScenes: Scene[] = uiDrafts.map(make);
export const flowUiProps: ShortProps = {...demoProps, screenTitle: 'The AI support agent system', scenes: flowUiScenes, totalFrames: flowUiScenes.reduce((n, s) => n + s.durationFrames, 0), look: 'flowmap', category: 'system'};
