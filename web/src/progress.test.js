// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// like the browser's Storage: keys are own enumerable properties, methods are not
const store = {};
Object.defineProperties(store, {
  getItem: { value: (k) => (Object.hasOwn(store, k) ? store[k] : null) },
  setItem: { value: (k, v) => { store[k] = String(v); } },
  removeItem: { value: (k) => { delete store[k]; } },
  clear: { value: () => Object.keys(store).forEach((k) => delete store[k]) },
});
globalThis.localStorage = store;
const { review, due, dueCount, touchStreak, streak, count, readiness, GAPS } = await import('./progress.js');
const { buildSet, usableSigns, topicOf, TOPICS, QUICK, EXAM } = await import('./questions.js');
const { SCENES } = await import('./scenes.js');

const all = JSON.parse(readFileSync(new URL('../../data/signs/signs.json', import.meta.url)));
const rules = JSON.parse(readFileSync(new URL('./rules.json', import.meta.url)));
const signs = usableSigns(all);
const DAY = 864e5, t0 = new Date('2026-03-01T10:00:00').getTime();

test('a miss is due now; right answers push it out by the box gaps, then it leaves review', () => {
  const q = { kind: 'rule', id: 'سؤال نمونه' };
  review(q, true, t0);
  assert.deepEqual(due(t0).rules, ['سؤال نمونه']);
  review(q, false, t0);
  assert.equal(dueCount(due(t0)), 0, 'not due again today');
  assert.equal(due(t0 + GAPS[1] * DAY).rules.length, 1, 'due after the first gap');
  for (let k = 2; k <= GAPS.length; k++) review(q, false, t0);
  assert.equal(dueCount(due(t0 + 400 * DAY)), 0, 'learned for good');
});

test('streak grows on consecutive days and resets after a gap', () => {
  touchStreak(t0); touchStreak(t0 + 3600e3);
  assert.equal(streak(t0).n, 1);
  touchStreak(t0 + DAY);
  assert.equal(streak(t0 + DAY).n, 2);
  assert.equal(streak(t0 + 4 * DAY).n, 0, 'two skipped days break it');
  touchStreak(t0 + 4 * DAY);
  assert.deepEqual([streak(t0 + 4 * DAY).n, streak(t0 + 4 * DAY).best], [1, 2]);
});

test('readiness weighs accuracy by how much of each topic was practised', () => {
  for (let k = 0; k < 10; k++) count(TOPICS[0], true);
  const { score, rows } = readiness(TOPICS);
  assert.equal(rows[0].acc, 1);
  assert.ok(Math.abs(score - 1 / TOPICS.length) < 1e-9);
});

test('every question maps to a known topic; quick and scene sets are well formed', () => {
  const qs = [...buildSet('exam', signs, rules), ...buildSet('scenes', signs, rules), ...buildSet('quick', signs, rules)];
  for (const q of qs) assert.ok(TOPICS.includes(topicOf(q)), q.text);
  for (const r of rules) assert.ok(TOPICS.includes(topicOf({ kind: 'rule', ref: r.ref })));
  assert.equal(buildSet('quick', signs, rules).length, QUICK);
  for (const q of buildSet('scenes', signs, rules)) {
    assert.equal(new Set(q.opts).size, 4);
    assert.equal(q.opts[q.answer], SCENES.find((s) => s.id === q.id).opts[SCENES.find((s) => s.id === q.id).answer]);
  }
  assert.equal(EXAM.minutes, 20); assert.equal(EXAM.pass, 26);
});

test('scenes due for review come back in the review set', () => {
  review({ kind: 'scene', id: SCENES[0].id }, true);
  assert.ok(buildSet('mistakes', signs, rules, due()).some((q) => q.kind === 'scene'));
});

test('backup round-trips and restore rejects foreign keys', async () => {
  const { backup, restore, resetProgress, answeredToday, count } = await import('./progress.js');
  localStorage.clear();
  count('سبقت', true); count('سبقت', false);
  assert.equal(answeredToday(), 2);
  localStorage.setItem('ghabooli.mute', '1');
  const b = backup();
  resetProgress();
  assert.equal(answeredToday(), 0);
  assert.equal(localStorage.getItem('ghabooli.mute'), '1'); // settings survive a reset
  assert.throws(() => restore({ app: 'other', data: {} }));
  assert.throws(() => restore({ app: 'ghabooli', data: { evil: '1', 'ghabooli.x': '{bad' } }));
  restore({ ...b, data: { ...b.data, evil: '"x"' } });
  assert.equal(answeredToday(), 2);
  assert.equal(localStorage.getItem('evil'), null);
});

test('reset and restore can be undone', async () => {
  const { resetProgress, undo, undoInfo, answeredToday, count, backup, restore } = await import('./progress.js');
  localStorage.clear();
  count('سبقت', true);
  resetProgress();
  assert.equal(answeredToday(), 0);
  assert.ok(undoInfo());
  undo();
  assert.equal(answeredToday(), 1);
  assert.equal(undoInfo(), null);
  const file = JSON.parse(JSON.stringify(backup())); // as written to and read back from a file
  localStorage.clear();
  restore(file);
  assert.equal(answeredToday(), 1);
});

test('one skipped day a week keeps the streak', async () => {
  const { touchStreak, streak } = await import('./progress.js');
  localStorage.clear();
  const d = (n) => t0 + n * DAY;
  touchStreak(d(0)); touchStreak(d(1));
  assert.equal(streak(d(3)).n, 2);          // skipped day 2: still alive, the free day is unused
  touchStreak(d(3));
  assert.equal(streak(d(3)).n, 3);
  assert.equal(streak(d(3)).freeze, false);  // used this week
  assert.equal(streak(d(6)).n, 0);           // two missed days in a row end it
});
