// App-UI cards ("ui" on a scene): a small mock of the screen where a stage happens, drawn by the look's card.
// Shared with server.js (Node strips the types), so: no imports, plain functions only.
//   chat       messages appear one by one (typing dots before every reply)
//   notify     notification banners slide in, newest on top
//   screen     a phone app screen: rows fill in, then the button gets tapped
//   dashboard  metric tiles count up over a trend line
//   api        a request goes out, a status comes back, then the response body

export type ChatMsg = {from: 'me' | 'them' | 'bot'; text: string};
export type UiSpec =
  | {kind: 'chat'; app?: string; messages: ChatMsg[]}
  | {kind: 'notify'; items: {app: string; title: string; text?: string}[]}
  | {kind: 'screen'; app: string; title?: string; rows: {label: string; value?: string}[]; button?: string}
  | {kind: 'dashboard'; title?: string; metrics: {label: string; value: string}[]; trend?: 'up' | 'down'}
  | {kind: 'api'; method: string; url: string; status?: number; body?: string};

export const UI_KINDS = ['chat', 'notify', 'screen', 'dashboard', 'api'] as const;

const s = (v: unknown, n: number): string => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = (v: unknown, n: number): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, n) : []);

/** Clean a model-written ui spec. Anything unusable -> null (the card falls back to its normal body). */
export const normalizeUi = (v: unknown): UiSpec | null => {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const kind = s(o.kind, 12).toLowerCase();
  if (kind === 'chat') {
    const messages = arr(o.messages, 5)
      .map((m) => ({from: (['me', 'them', 'bot'].includes(s(m.from, 5)) ? s(m.from, 5) : 'them') as ChatMsg['from'], text: s(m.text, 90)}))
      .filter((m) => m.text);
    return messages.length >= 2 ? {kind, app: s(o.app, 20) || undefined, messages} : null;
  }
  if (kind === 'notify') {
    const items = arr(o.items, 4).map((m) => ({app: s(m.app, 18), title: s(m.title, 48), text: s(m.text, 70) || undefined})).filter((m) => m.app && m.title);
    return items.length ? {kind, items} : null;
  }
  if (kind === 'screen') {
    const rows = arr(o.rows, 5).map((m) => ({label: s(m.label, 26), value: s(m.value, 22) || undefined})).filter((m) => m.label);
    const app = s(o.app, 20);
    return app && rows.length ? {kind, app, title: s(o.title, 32) || undefined, rows, button: s(o.button, 18) || undefined} : null;
  }
  if (kind === 'dashboard') {
    const metrics = arr(o.metrics, 4).map((m) => ({label: s(m.label, 22), value: s(m.value, 10)})).filter((m) => m.label && m.value);
    const trend = s(o.trend, 4);
    return metrics.length ? {kind, title: s(o.title, 32) || undefined, metrics, trend: trend === 'down' ? 'down' : trend === 'up' ? 'up' : undefined} : null;
  }
  if (kind === 'api') {
    const method = s(o.method, 7).toUpperCase();
    const url = s(o.url, 48);
    const status = Number(o.status);
    const body = typeof o.body === 'string' ? o.body.split('\n').slice(0, 6).map((l) => l.slice(0, 44)).join('\n').trim() : '';
    return url && /^(GET|POST|PUT|PATCH|DELETE)$/.test(method)
      ? {kind, method, url, status: Number.isInteger(status) && status >= 100 && status < 600 ? status : undefined, body: body || undefined}
      : null;
  }
  return null;
};

/** The texts each card reveals, in order (matched to the narration for timing). */
export const uiCues = (ui: UiSpec): string[] =>
  ui.kind === 'chat' ? ui.messages.map((m) => m.text)
    : ui.kind === 'notify' ? ui.items.map((m) => m.title)
      : ui.kind === 'screen' ? [...ui.rows.map((r) => r.label), ...(ui.button ? [ui.button] : [])]
        : ui.kind === 'dashboard' ? ui.metrics.map((m) => m.label)
          : [ui.url, String(ui.status || 'response'), ...(ui.body ? ['body'] : [])];
// The script prompt that describes these kinds lives in channels/shows.json (show "system-walkthrough").
