// Learner progress kept in the browser: spaced review, daily streak, per-topic accuracy.
const DAY = 864e5;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA'); // local YYYY-MM-DD
const startOfDay = (t = Date.now()) => new Date(new Date(t).toDateString()).getTime();

// ---- spaced review (Leitner boxes): a miss is due today, each right answer pushes it further out ----
const SRS_KEY = 'ghabooli.srs';
export const GAPS = [0, 1, 3, 7, 14]; // days until the next review, by box
const keyOf = (q) => `${q.kind === 'rule' ? 'r' : q.kind === 'scene' ? 'c' : 's'}:${q.id}`;

function loadSrs() {
  let s = read(SRS_KEY, null);
  if (!s) { // one-time move of the old plain mistakes list
    const m = read('ghabooli.mistakes', { signs: [], rules: [] }), now = Date.now();
    s = Object.fromEntries([...(m.signs || []).map((c) => `s:${c}`), ...(m.rules || []).map((r) => `r:${r}`)].map((k) => [k, { box: 0, due: now }]));
    write(SRS_KEY, s);
  }
  return s;
}

export function review(q, wrong, now = Date.now()) {
  const s = loadSrs(), k = keyOf(q);
  if (wrong) s[k] = { box: 0, due: now };
  else if (s[k]) {
    const box = s[k].box + 1;
    if (box >= GAPS.length) delete s[k]; else s[k] = { box, due: startOfDay(now) + GAPS[box] * DAY };
  }
  write(SRS_KEY, s);
}

// what is due now, in the { signs, rules, scenes } shape buildSet takes
export function due(now = Date.now()) {
  const out = { signs: [], rules: [], scenes: [] };
  for (const [k, v] of Object.entries(loadSrs())) {
    if (v.due > now) continue;
    const [t, ...rest] = k.split(':'), id = rest.join(':');
    if (t === 's') out.signs.push(Number(id)); else if (t === 'r') out.rules.push(id); else out.scenes.push(id);
  }
  return out;
}
export const dueCount = (d = due()) => d.signs.length + d.rules.length + d.scenes.length;
export const reviewSize = () => Object.keys(loadSrs()).length;

// ---- daily streak ----
const STREAK_KEY = 'ghabooli.streak';
export function touchStreak(now = Date.now()) {
  const s = read(STREAK_KEY, { last: null, n: 0, best: 0 }), today = dayKey(now), yesterday = dayKey(now - DAY);
  if (s.last === today) return s;
  s.n = s.last === yesterday ? s.n + 1 : 1;
  s.best = Math.max(s.best, s.n);
  s.last = today;
  write(STREAK_KEY, s);
  return s;
}
export function streak(now = Date.now()) {
  const s = read(STREAK_KEY, { last: null, n: 0, best: 0 });
  const alive = s.last === dayKey(now) || s.last === dayKey(now - DAY); // still alive until a full day is skipped
  return { n: alive ? s.n : 0, today: s.last === dayKey(now), best: s.best };
}

// ---- per-topic accuracy, for "how ready am I" ----
const STATS_KEY = 'ghabooli.stats';
export const FULL = 10; // answers in a topic before it counts fully
export function count(topic, right) {
  const s = read(STATS_KEY, {});
  const [r, t] = s[topic] || [0, 0];
  s[topic] = [r + (right ? 1 : 0), t + 1];
  write(STATS_KEY, s);
  write(TODAY_KEY, { d: dayKey(), n: answeredToday() + 1 });
}
export const stats = () => read(STATS_KEY, {});
// readiness: accuracy per topic, scaled down until the topic has FULL answers; untouched topics count as 0
export function readiness(topics, s = stats()) {
  const rows = topics.map((name) => { const [r, t] = s[name] || [0, 0]; return { name, right: r, total: t, acc: t ? r / t : 0, weight: Math.min(t, FULL) / FULL }; });
  const score = rows.reduce((a, x) => a + x.acc * x.weight, 0) / (rows.length || 1);
  return { score, rows };
}

// ---- answers given today ----
const TODAY_KEY = 'ghabooli.today';
export function answeredToday(now = Date.now()) { const t = read(TODAY_KEY, {}); return t.d === dayKey(now) ? t.n : 0; }

// ---- backup, restore, reset: everything the app keeps is under the "ghabooli." prefix ----
const PREFIX = 'ghabooli.';
const UNDO_KEY = 'ghabooli.undo'; // the state just before the last reset or restore, so either can be undone
const KEEP = ['ghabooli.mute', 'ghabooli.name', 'ghabooli.text', 'ghabooli.goal']; // settings, not progress
const ours = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX) && k !== UNDO_KEY);
export const backup = () => ({ app: 'ghabooli', v: 1, at: Date.now(), data: Object.fromEntries(ours().map((k) => [k, localStorage.getItem(k)])) });
const keepUndo = () => localStorage.setItem(UNDO_KEY, JSON.stringify(backup()));

// a restore file or code comes from outside: take only our keys, and only values that are valid JSON
export function restore(file, { undoable = true } = {}) {
  if (file?.app !== 'ghabooli' || typeof file.data !== 'object' || !file.data) throw new Error('not a backup');
  const ok = Object.entries(file.data).filter(([k, v]) => k.startsWith(PREFIX) && k !== UNDO_KEY && typeof v === 'string' && v.length < 1e6 && (() => { try { JSON.parse(v); return true; } catch { return false; } })());
  if (!ok.length) throw new Error('empty backup');
  if (undoable) keepUndo();
  ours().forEach((k) => localStorage.removeItem(k));
  ok.forEach(([k, v]) => localStorage.setItem(k, v));
  return ok.length;
}
export const resetProgress = () => { keepUndo(); ours().filter((k) => !KEEP.includes(k)).forEach((k) => localStorage.removeItem(k)); };
export const undoInfo = () => { try { return JSON.parse(localStorage.getItem(UNDO_KEY))?.at || null; } catch { return null; } };
export function undo() {
  const u = JSON.parse(localStorage.getItem(UNDO_KEY));
  restore(u, { undoable: false });
  localStorage.removeItem(UNDO_KEY);
}

// a text code for moving progress between devices by copy and paste (no file needed)
const CODE_HEAD = 'GHB1:';
export function toCode() {
  const b = backup();
  // keep it short enough to paste in one chat message: skip the open screen and half-played levels (the file keeps them)
  ['ghabooli.session', 'ghabooli.partial', 'ghabooli.mistakes'].forEach((k) => delete b.data[k]);
  let bin = '';
  new TextEncoder().encode(JSON.stringify(b)).forEach((x) => { bin += String.fromCharCode(x); }); // no spread: large saves overflow the call stack
  return CODE_HEAD + btoa(bin);
}
export function fromCode(code) {
  const t = code.trim();
  if (!t.startsWith(CODE_HEAD)) throw new Error('not a code');
  const bytes = Uint8Array.from(atob(t.slice(CODE_HEAD.length)), (c) => c.charCodeAt(0));
  return restore(JSON.parse(new TextDecoder().decode(bytes)));
}

// ---- daily goal ----
export const GOALS = [10, 20, 40];
export const goal = () => Number(localStorage.getItem('ghabooli.goal')) || 20;
export const setGoal = (n) => localStorage.setItem('ghabooli.goal', String(n));
