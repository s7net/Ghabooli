// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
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
  assert.equal(streak(t0 + 3 * DAY).n, 0, 'a skipped day breaks it');
  touchStreak(t0 + 3 * DAY);
  assert.deepEqual([streak(t0 + 3 * DAY).n, streak(t0 + 3 * DAY).best], [1, 2]);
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
