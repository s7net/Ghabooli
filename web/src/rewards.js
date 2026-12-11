// Badges and cars: worked out from progress the app already keeps, so nothing can drift out of step.

// cars the road can be driven with, unlocked by total stars (road levels + right-of-way stages)
export const CARS = [
  { id: 'red', name: 'قرمز', need: 0 },
  { id: 'blue', name: 'آبی', need: 12 },
  { id: 'green', name: 'سبز', need: 30 },
  { id: 'yellow', name: 'زرد', need: 55 },
  { id: 'amb', name: 'آمبولانس', need: 'road', hint: 'آخر جاده رو برسی' },
];
export const carOpen = (c, ctx) => (c.need === 'road' ? ctx.roadDone : ctx.stars >= c.need);
export const CAR_KEY = 'ghabooli.car';
export const myCar = () => localStorage.getItem(CAR_KEY) || 'red';

// ctx: { levels, prog, stages, stageBest, seen, signs, streakBest, dailies, bests }
export function badges(ctx) {
  const passed = ctx.levels.filter((l) => ctx.prog[l.id] >= 1);
  const seenN = Object.keys(ctx.seen || {}).length;
  const warn = ctx.signs.filter((s) => s.category === 'اخطاری');
  const list = [
    { id: 'first', icon: 1030, name: 'اولین قدم', how: 'اولین مرحله‌ی جاده رو رد کن', got: passed.length > 0 },
    { id: 'three', icon: 4810, name: 'سه ستاره', how: 'یک مرحله رو بدون هیچ غلطی تموم کن', got: ctx.levels.some((l) => ctx.prog[l.id] === 3) },
    { id: 'final', icon: 1168, name: 'امتحان آخر', how: 'مرحله‌ی آخر یک موضوع رو رد کن', got: passed.some((l) => l.boss) },
    { id: 'road', icon: 4310, name: 'آخر جاده', how: 'همه‌ی مرحله‌های جاده رو رد کن', got: ctx.levels.length > 0 && passed.length === ctx.levels.length },
    { id: 'priority', icon: 1030, name: 'استاد حق تقدم', how: 'همه‌ی مرحله‌های حق تقدم رو سه ستاره کن', got: ctx.stages > 0 && Array.from({ length: ctx.stages }, (_, k) => ctx.stageBest[k] === 3).every(Boolean) },
    { id: 'exam', icon: 1010, name: 'قبولی', how: 'یک آزمون کامل رو قبول شو', got: ctx.bests.examsPassed > 0 },
    { id: 'perfect', icon: 1013, name: 'بی‌غلط', how: 'آزمون کامل رو با ۳۰ جواب درست تموم کن', got: ctx.bests.exam >= 30 },
    { id: 'combo', icon: 3100, name: 'ده تا پشت سر هم', how: '۱۰ جواب درست پشت سر هم بده', got: ctx.bests.combo >= 10 },
    { id: 'week', icon: 3933, name: 'یک هفته', how: '۷ روز پشت سر هم تمرین کن', got: ctx.streakBest >= 7 },
    { id: 'month', icon: 3510, name: 'یک ماه', how: '۳۰ روز پشت سر هم تمرین کن', got: ctx.streakBest >= 30 },
    { id: 'daily', icon: 1500, name: 'هفت چالش', how: '۷ چالش روزانه انجام بده', got: ctx.dailies >= 7 },
    { id: 'fifty', icon: 1400, name: 'کلکسیونر', how: '۵۰ تابلو جمع کن', got: seenN >= 50 },
    { id: 'warn', icon: 3218, name: 'همه‌ی اخطاری‌ها', how: 'همه‌ی تابلوهای اخطاری رو جمع کن', got: warn.length > 0 && warn.every((s) => ctx.seen?.[s.code]) },
    { id: 'all', icon: 4458, name: 'کلکسیون کامل', how: 'همه‌ی تابلوها رو جمع کن', got: ctx.signs.length > 0 && seenN >= ctx.signs.length },
  ];
  return list;
}

// which badges are new since the last time the user was told
const TOLD_KEY = 'ghabooli.badges';
export function newBadges(list) {
  const got = list.filter((b) => b.got).map((b) => b.id);
  const told = JSON.parse(localStorage.getItem(TOLD_KEY) || 'null');
  localStorage.setItem(TOLD_KEY, JSON.stringify(got));
  if (!told) return []; // first run on an old profile: don't flood it with toasts
  return list.filter((b) => b.got && !told.includes(b.id));
}
