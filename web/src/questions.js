import { family } from './signs-explain.js';

export const EXAM = { count: 30, minutes: 30, signShare: 20 }; // matches the 30-question / 30-minute sheet

export const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Only regulatory/warning/info signs whose name is unique: same-name variants (e.g. 5616–5619) can't be told apart by name.
export function usableSigns(all) {
  const count = {};
  for (const s of all) count[s.name_fa] = (count[s.name_fa] || 0) + 1;
  return all.filter((s) => s.code < 5000 && !s.note && count[s.name_fa] === 1);
}

export function distractors(sign, signs) {
  const others = signs.filter((x) => x !== sign);
  const near = shuffle(others.filter((x) => family(x.code) === family(sign.code)));
  const sameCat = shuffle(others.filter((x) => x.category === sign.category));
  return [...new Set([...near, ...sameCat, ...shuffle(others)])].slice(0, 3);
}

export function signQuestion(sign, signs) {
  const opts = shuffle([sign, ...distractors(sign, signs)]);
  const byImage = Math.random() < 0.3;
  return {
    kind: byImage ? 'pick-image' : 'pick-name',
    text: byImage ? `کدام تابلو «${sign.name_fa}» را نشان می‌دهد؟` : 'این تابلو بیانگر چیست؟',
    sign, opts, answer: opts.indexOf(sign),
  };
}

export function ruleQuestion(q) {
  const order = shuffle([0, 1, 2, 3]);
  return { kind: 'rule', text: q.q, opts: order.map((i) => q.o[i]), answer: order.indexOf(q.a), why: q.why, ref: q.ref };
}

export function buildSet(mode, signs, rules) {
  if (mode === 'exam') {
    const sq = shuffle(signs).slice(0, EXAM.signShare).map((s) => signQuestion(s, signs));
    const rq = shuffle(rules).slice(0, EXAM.count - EXAM.signShare).map(ruleQuestion);
    return shuffle([...sq, ...rq]);
  }
  if (mode === 'signs') return shuffle(signs).slice(0, 30).map((s) => signQuestion(s, signs));
  return shuffle(rules).map(ruleQuestion);
}
