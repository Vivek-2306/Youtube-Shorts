// What the visual director can ask for in an anime scene. Loaded by plain Node too: no imports, erasable types only.
export const A_WHO = ['dev', 'coworker', 'senior', 'user', 'hacker'] as const;
export const A_PLACES = ['bedroom', 'office', 'serverroom', 'classroom', 'cafe', 'street', 'rooftop'] as const;
export const A_ACTIONS = ['enter', 'run', 'leave', 'idle', 'talk', 'point', 'think', 'idea', 'type', 'phone', 'drink', 'wave', 'shrug', 'cheer', 'laugh', 'shock', 'panic', 'facepalm', 'sad', 'angry'] as const;
export const A_SHOTS = ['mid', 'close', 'orbit', 'full'] as const;

const ALIAS: Record<string, string> = {
  developer: 'dev', programmer: 'dev', engineer: 'dev', host: 'dev', student: 'dev', man: 'dev', colleague: 'coworker', teammate: 'coworker', manager: 'coworker', boss: 'coworker', intern: 'coworker', interviewer: 'senior', lead: 'senior', teacher: 'senior', architect: 'senior', expert: 'senior', woman: 'user', customer: 'user', shopper: 'user', friend: 'user', attacker: 'hacker', bot: 'hacker',
  desk: 'bedroom', room: 'bedroom', home: 'bedroom', night: 'bedroom', meeting: 'office', datacenter: 'serverroom', server: 'serverroom', servers: 'serverroom', cloud: 'serverroom', school: 'classroom', whiteboard: 'classroom', shop: 'cafe', restaurant: 'cafe', coffee: 'cafe', city: 'street', outside: 'street', roof: 'rooftop', sunset: 'rooftop', sky: 'rooftop',
  walk: 'enter', arrive: 'enter', exit: 'leave', stand: 'idle', listen: 'idle', explain: 'talk', speak: 'talk', present: 'point', teach: 'point', show: 'point', wonder: 'think', realize: 'idea', eureka: 'idea', code: 'type', typing: 'type', work: 'type', scroll: 'phone', call: 'phone', coffeedrink: 'drink', sip: 'drink', greet: 'wave', hello: 'wave', confused: 'shrug', celebrate: 'cheer', win: 'cheer', happy: 'laugh', surprise: 'shock', surprised: 'shock', scared: 'panic', stress: 'panic', fail: 'facepalm', tired: 'sad', mad: 'angry',
  medium: 'mid', follow: 'mid', wide: 'full', closeup: 'close',
};
export const chooseA = (v: unknown, list: readonly string[]): string => {
  const k = String(typeof v === 'string' ? v : '').toLowerCase().replace(/[^a-z]/g, '');
  return list.includes(k) ? k : list.includes(ALIAS[k]) ? ALIAS[k] : '';
};
