// What the 3D cartoon scenes can show. Shared by the server (validation), the director prompt and the components.
// Self-contained: plain Node loads it with type stripping.
export const WHO = ['caveman', 'man', 'woman', 'worker', 'boss', 'villager', 'scholar', 'knight'] as const;
export const PLACES = ['camp', 'village', 'prison', 'workshop', 'shop', 'office', 'classroom', 'bathroom'] as const;
export const HOLD = ['twig', 'bone', 'bonebrush', 'toothbrush', 'book', 'letter', 'box', 'coin', 'hammer', 'cup', 'phone', 'clay', 'bottle', 'pencil'] as const;
export const ACTIONS = ['enter', 'run', 'leave', 'idle', 'talk', 'use', 'work', 'pick', 'give', 'cheer', 'jump', 'sit', 'fall', 'throw', 'surprise'] as const;
export const SHOTS = ['follow', 'close', 'orbit', 'wide'] as const;

const ALIAS: Record<string, string> = {
  person: 'man', teacher: 'woman', mother: 'woman', nurse: 'woman', girl: 'woman', customer: 'woman', boy: 'man', prisoner: 'villager', farmer: 'villager', peasant: 'villager', trader: 'villager', merchant: 'villager',
  inventor: 'scholar', scientist: 'scholar', monk: 'scholar', noble: 'scholar', king: 'knight', soldier: 'knight', guard: 'knight', engineer: 'worker', carpenter: 'worker', owner: 'boss', businessman: 'boss', founder: 'boss',
  cave: 'camp', forest: 'camp', desert: 'camp', jail: 'prison', cell: 'prison', factory: 'workshop', garage: 'workshop', store: 'shop', market: 'shop', school: 'classroom', home: 'bathroom', street: 'village', town: 'village',
  stick: 'twig', brush: 'toothbrush', paper: 'letter', parcel: 'box', product: 'box', money: 'coin', putty: 'clay', tool: 'hammer', pen: 'pencil', glass: 'cup', walk: 'enter', wave: 'cheer', celebrate: 'cheer', brushing: 'use', build: 'work', hold: 'use', stand: 'idle', exit: 'leave',
};
export const choose = (v: unknown, list: readonly string[]): string => {
  const k = String(typeof v === 'string' ? v : '').toLowerCase().replace(/[^a-z]/g, '');
  return list.includes(k) ? k : list.includes(ALIAS[k]) ? ALIAS[k] : '';
};
