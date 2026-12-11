import { family } from './signs-explain.js';
import { SCENES, SCENE_STAGES, SCENE_TOPIC } from './scenes.js';

// 30 questions in 20 minutes, pass with at least 26 right (as reported for the 1405 exam; no official sheet found)
export const EXAM = { count: 30, minutes: 20, pass: 26, signShare: 20 };
export const QUICK = 10;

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

export function signQuestion(sign, signs, byImage = Math.random() < 0.3) {
  const opts = shuffle([sign, ...distractors(sign, signs)]);
  return {
    kind: byImage ? 'pick-image' : 'pick-name',
    text: byImage ? `کدام تابلو «${sign.name_fa}» را نشان می‌دهد؟` : 'این تابلو بیانگر چیست؟',
    id: sign.code, sign, opts, answer: opts.indexOf(sign),
  };
}

export function ruleQuestion(q) {
  const order = shuffle([0, 1, 2, 3]);
  return { kind: 'rule', id: q.q, text: q.q, opts: order.map((i) => q.o[i]), answer: order.indexOf(q.a), why: q.why, ref: q.ref };
}

export function sceneQuestion(sc) {
  const order = shuffle([0, 1, 2, 3]);
  return { kind: 'scene', id: sc.id, scene: sc, text: sc.text, opts: order.map((i) => sc.opts[i]), answer: order.indexOf(sc.answer), why: sc.why, ref: sc.ref };
}
// seeded random, so the daily challenge is the same for everyone on the same day
const seeded = (str) => { let h = 1779033703; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 3432918353); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
export function dailySet(day, signs, rules) {
  const R = seeded(day), pick = (a, n) => { const c = a.slice(), out = []; while (out.length < n) out.push(c.splice((R() * c.length) | 0, 1)[0]); return out; };
  return [
    ...pick(signs, 3).map((x, i) => signQuestion(x, signs, i === 2)),
    ...pick(rules, 1).map(ruleQuestion),
    sceneQuestion(pick(SCENES, 1)[0]),
  ];
}
export const stageSet = (n) => shuffle(SCENE_STAGES[n].scenes).map(sceneQuestion);

// miss = { signs: [code], rules: [question text], scenes: [id] }: what is due for review
export function buildSet(mode, signs, rules, miss = { signs: [], rules: [], scenes: [] }) {
  if (mode === 'mistakes') {
    const sq = signs.filter((s) => miss.signs.includes(s.code)).map((s) => signQuestion(s, signs));
    const rq = rules.filter((r) => miss.rules.includes(r.q)).map(ruleQuestion);
    const cq = SCENES.filter((c) => (miss.scenes || []).includes(c.id)).map(sceneQuestion);
    return shuffle([...sq, ...rq, ...cq]);
  }
  if (mode === 'scenes') return shuffle(SCENES).map(sceneQuestion);
  if (mode === 'quick') {
    const sq = shuffle(signs).slice(0, 5).map((s) => signQuestion(s, signs));
    const rq = shuffle(rules).slice(0, 4).map(ruleQuestion);
    return shuffle([...sq, ...rq, sceneQuestion(shuffle(SCENES)[0])]);
  }
  if (mode === 'exam') {
    const sq = shuffle(signs).slice(0, EXAM.signShare).map((s) => signQuestion(s, signs));
    const rq = shuffle(rules).slice(0, EXAM.count - EXAM.signShare).map(ruleQuestion);
    return shuffle([...sq, ...rq]);
  }
  if (mode === 'signs') return shuffle(signs).map((s) => signQuestion(s, signs));
  return shuffle(rules).map(ruleQuestion);
}

// ---------- learning road: topics split into short levels, easy → hard ----------
const RULE_TOPICS = [
  { name: 'گواهی‌نامه و مدارک', short: 'گواهی‌نامه', icon: 1168, signs: [1168, 4810, 1010], test: (a) => a <= 42 || a === 199 },
  { name: 'تجهیزات و معاینه فنی', short: 'معاینه فنی', icon: 4458, signs: [4458, 3416, 1500], test: (a) => a <= 86 || a === 100 },
  { name: 'تصادف و خرابی در راه', short: 'تصادف', icon: 3100, signs: [3100, 3733, 3218], test: (a) => a <= 99 || (a >= 113 && a <= 115) },
  { name: 'چراغ، علامت دست و مأمور', short: 'چراغ و مأمور', icon: 3416, signs: [3416, 3413, 1168, 4810], test: (a) => (a >= 101 && a <= 112) || (a >= 146 && a <= 151) },
  { name: 'سرعت و خط عبور', short: 'سرعت', icon: 1500, signs: [1500, 1540, 3220, 4820], test: (a) => (a >= 116 && a <= 131) || a === 174 },
  { name: 'سبقت', short: 'سبقت', icon: 1400, signs: [1400, 1410], test: (a) => a >= 132 && a <= 135 },
  { name: 'حق تقدم', short: 'حق تقدم', icon: 1013, signs: [1013, 1030, 1040, 1043], test: (a) => (a >= 136 && a <= 145) || a === 161 || a === 162 || (a >= 195 && a <= 197) },
  { name: 'گردش و توقف', short: 'گردش و توقف', icon: 1200, signs: [1200, 1202, 4310], test: (a) => a >= 152 && a <= 164 },
  { name: 'موتور و دوچرخه', short: 'موتور', icon: 1108, signs: [1108, 1107, 3510], test: (a) => (a >= 165 && a <= 173) || a === 194 },
  { name: 'رفتار درست راننده', short: 'رفتار راننده', icon: 1010, signs: [1010, 4710, 4720], test: () => true },
];
const SIGN_TOPICS = [
  { name: 'تابلوهای اخطاری', cat: 'اخطاری', icon: 3510 },
  { name: 'تابلوهای انتظامی', cat: 'انتظامی', icon: 1010 },
  { name: 'تابلوهای اخباری', cat: 'اخباری', icon: 4310 },
];
// topic a question belongs to, for the readiness page
export const TOPICS = [...SIGN_TOPICS.map((t) => t.name), ...RULE_TOPICS.map((t) => t.name), SCENE_TOPIC];
export function topicOf(q) {
  if (q.kind === 'scene') return SCENE_TOPIC;
  if (q.kind === 'rule') return RULE_TOPICS.find((t) => t.test(q.ref)).name;
  return (SIGN_TOPICS.find((t) => t.cat === q.sign.category) || SIGN_TOPICS[0]).name;
}

const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
// Like chunk, but a short tail joins the previous level so no level is tiny.
const levelChunks = (a, n) => {
  const c = chunk(a, n);
  if (c.length > 1 && c.at(-1).length < n / 2) c.splice(-2, 2, [...c.at(-2), ...c.at(-1)]);
  return c;
};
// Shorter questions and answers read faster, so they come first; a cheap stand-in for difficulty.
const ease = (r) => r.q.length + r.o.reduce((t, o) => t + o.length, 0);

export function buildRoad(signs, rules) {
  const topics = [];
  const ruleSets = RULE_TOPICS.map(() => []);
  for (const r of rules) ruleSets[RULE_TOPICS.findIndex((t) => t.test(r.ref))].push(r);
  const ruleTopics = RULE_TOPICS.map((t, i) => ({ name: t.name, base: t.short, icon: t.icon, signs: t.signs, kind: 'rule', items: ruleSets[i].sort((a, b) => ease(a) - ease(b)) }))
    .filter((t) => t.items.length);
  // A sign category is ~100 signs; cut it into parts of ≤50 so sign stretches stay short.
  const signTopics = SIGN_TOPICS.flatMap((t) => {
    const all = signs.filter((s) => s.category === t.cat).sort((a, b) => a.code - b.code);
    const parts = Math.ceil(all.length / 50), size = Math.ceil(all.length / parts);
    return chunk(all, size).map((items, i) => ({ name: parts > 1 ? `${t.name} (${'۱۲۳۴۵'[i]})` : t.name, base: t.name.replace('تابلوهای ', 'تابلو '), kind: 'sign', icon: t.icon, items }));
  });
  // Alternate signs and rules so the road never runs one long stretch of the same thing.
  const order = [];
  for (let i = 0; i < Math.max(ruleTopics.length, signTopics.length); i++) {
    if (signTopics[i]) order.push(signTopics[i]);
    if (ruleTopics[i]) order.push(ruleTopics[i]);
  }
  let n = 0;
  const seen = {}; // levels per base name, for "حق تقدم ۲"-style names
  for (const t of order) {
    const base = t.base;
    const chunks = levelChunks(t.items, t.kind === 'rule' ? 10 : 16);
    topics.push({ ...t, levels: chunks.map((items, k) => ({
      id: n++, items, kind: t.kind,
      // the last level of a topic is its final test: it also brings back 4 questions from the topic's earlier levels
      ...(k === chunks.length - 1 && k > 0 ? { boss: true, review: shuffle(chunks.slice(0, k).flat()).slice(0, 4) } : {}),
      name: base, nth: (seen[base] = (seen[base] || 0) + 1),
      // the sign that marks this level on the road: its first sign, or one tied to the rule topic
      icon: t.kind === 'sign' ? items[0].code : t.signs[k % t.signs.length],
    })) });
  }
  // Number a name only when that subject spans more than one level.
  for (const l of topics.flatMap((t) => t.levels)) if (seen[l.name] > 1) l.name += ` ${l.nth.toLocaleString('fa-IR')}`;
  return topics;
}

export function levelSet(level, signs) {
  if (level.kind === 'rule') return [...level.items, ...(level.review || [])].map(ruleQuestion);
  // name → picture is easier than picture → name, so the second half of a level asks the harder way round.
  return [...level.items.map((s, i) => signQuestion(s, signs, i >= level.items.length / 2)), ...(level.review || []).map((s) => signQuestion(s, signs, true))];
}

export const stars = (right, total) => (right === total ? 3 : right >= total - 1 ? 2 : right / total >= 0.7 ? 1 : 0);
