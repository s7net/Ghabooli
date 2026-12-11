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
