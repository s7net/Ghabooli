// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSet, usableSigns, EXAM } from './questions.js';

const all = JSON.parse(readFileSync(new URL('../../data/signs/signs.json', import.meta.url)));
const rules = JSON.parse(readFileSync(new URL('./rules.json', import.meta.url)));
const signs = usableSigns(all);

test('every question has 4 distinct options and a valid answer', () => {
  for (let run = 0; run < 50; run++) {
    for (const mode of ['exam', 'signs', 'rules']) {
      for (const q of buildSet(mode, signs, rules)) {
        assert.equal(q.opts.length, 4);
        const keys = q.opts.map((o) => (typeof o === 'string' ? o : o.name_fa));
        assert.equal(new Set(keys).size, 4, keys.join(' | '));
        assert.ok(q.answer >= 0 && q.answer < 4);
        if (q.sign) assert.equal(q.opts[q.answer], q.sign);
      }
    }
  }
});

test('exam has the sheet size and rule answers point at real options', () => {
  assert.equal(buildSet('exam', signs, rules).length, EXAM.count);
  for (const r of rules) { assert.equal(r.o.length, 4); assert.ok(r.a >= 0 && r.a < 4); assert.ok(r.ref > 0); }
});

test('road covers every question once, in order, with a sign per level', async () => {
  const { buildRoad, levelSet, stars } = await import('./questions.js');
  const { existsSync } = await import('node:fs');
  const levels = buildRoad(signs, rules).flatMap((t) => t.levels);
  levels.forEach((l, i) => {
    assert.equal(l.id, i);
    assert.ok(l.items.length >= 3);
    assert.ok(existsSync(new URL(`../../data/signs/inso_crops/${l.icon}.png`, import.meta.url)), `icon ${l.icon}`);
    assert.equal(levelSet(l, signs).length, l.items.length + (l.review?.length || 0));
  });
  const ruleItems = levels.filter((l) => l.kind === 'rule').flatMap((l) => l.items);
  assert.equal(new Set(ruleItems).size, rules.length);
  assert.equal(levels.filter((l) => l.kind === 'sign').flatMap((l) => l.items).length, signs.length);
  assert.deepEqual([stars(8, 8), stars(7, 8), stars(6, 8), stars(5, 8)], [3, 2, 1, 0]);
});

test('mistakes mode rebuilds only the saved questions', () => {
  const set = buildSet('mistakes', signs, rules, { signs: [signs[0].code], rules: [rules[0].q] });
  assert.equal(set.length, 2);
});

test('daily set is the same all day and changes the next day', async () => {
  const { dailySet } = await import('./questions.js');
  const a = dailySet('2026-12-11', signs, rules), b = dailySet('2026-12-11', signs, rules), c = dailySet('2026-12-12', signs, rules);
  assert.equal(a.length, 5);
  assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
  assert.notDeepEqual(a.map((q) => q.id), c.map((q) => q.id));
  assert.equal(a.filter((q) => q.kind === 'scene').length, 1);
});
test('boss levels close multi-level topics', async () => {
  const { buildRoad } = await import('./questions.js');
  for (const t of buildRoad(signs, rules)) {
    const last = t.levels.at(-1);
    assert.equal(!!last.boss, t.levels.length > 1);
    if (last.boss) assert.equal(last.review.length, 4);
  }
});
