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
// one missed day a week is forgiven, so a single busy day doesn't wipe a long run
const weekOf = (t) => Math.floor(startOfDay(t) / (7 * DAY));
const canFreeze = (s, now) => s.froze !== weekOf(now);
export function touchStreak(now = Date.now()) {
  const s = read(STREAK_KEY, { last: null, n: 0, best: 0 }), today = dayKey(now), yesterday = dayKey(now - DAY);
  if (s.last === today) return s;
  const skipped = s.last === dayKey(now - 2 * DAY) && canFreeze(s, now);
  if (skipped) s.froze = weekOf(now);
  s.n = s.last === yesterday || skipped ? s.n + 1 : 1;
  s.best = Math.max(s.best, s.n);
  s.last = today;
  write(STREAK_KEY, s);
  return s;
}
export function streak(now = Date.now()) {
  const s = read(STREAK_KEY, { last: null, n: 0, best: 0 });
  const alive = s.last === dayKey(now) || s.last === dayKey(now - DAY) || (s.last === dayKey(now - 2 * DAY) && canFreeze(s, now));
  return { n: alive ? s.n : 0, today: s.last === dayKey(now), best: s.best, freeze: canFreeze(s, now) };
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

// ---- daily goal ----
export const GOALS = [10, 20, 40];
export const goal = () => Number(localStorage.getItem('ghabooli.goal')) || 20;
export const setGoal = (n) => localStorage.setItem('ghabooli.goal', String(n));

// ---- sign collection: a sign is collected the first time it is answered right ----
const SEEN_KEY = 'ghabooli.seen';
export const seen = () => read(SEEN_KEY, null);
export function collect(code, now = Date.now()) { const s = seen() || {}; if (!s[code]) { s[code] = now; write(SEEN_KEY, s); } }
export const seedSeen = (codes) => { if (!seen()) write(SEEN_KEY, Object.fromEntries(codes.map((c) => [c, 1]))); };

// ---- daily challenge: one short round a day, the same questions for everyone ----
const DAILY_KEY = 'ghabooli.daily';
export const today = dayKey;
export const dailyResult = (d = dayKey()) => read(DAILY_KEY, {})[d] || null;
export function saveDaily(marks, d = dayKey()) { const s = read(DAILY_KEY, {}); if (!s[d]) { s[d] = marks; write(DAILY_KEY, s); } }
export const dailyCount = () => Object.keys(read(DAILY_KEY, {})).length;

// ---- personal bests ----
const BESTS_KEY = 'ghabooli.bests';
export const bests = () => read(BESTS_KEY, { combo: 0, exam: 0, examsPassed: 0 });
export function noteBest(k, v, add = false) { const b = bests(); b[k] = add ? (b[k] || 0) + v : Math.max(b[k] || 0, v); write(BESTS_KEY, b); }
