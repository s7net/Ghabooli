import { useEffect, useRef, useState } from 'react';
import allSigns from '../../data/signs/signs.json';
import rules from './rules.json';
import { ruleFor } from './signs-explain.js';
import { EXAM, TOPICS, buildRoad, buildSet, dailySet, levelSet, ruleQuestion, sceneQuestion, shuffle, signQuestion, stageSet, stars, topicOf, usableSigns } from './questions.js';
import { SCENES } from './scenes.js';
import { SCENE_STAGES } from './scenes.js';
import { GOALS, answeredToday, bests, collect, count, dailyCount, dailyResult, due, dueCount, goal, noteBest, resetProgress, review, saveDaily, seedSeen, seen, setGoal, streak, today as dayKey, touchStreak } from './progress.js';
import { CARS, CAR_KEY, badges, carOpen, myCar, newBadges } from './rewards.js';
import Scene from './Scene.jsx';
import { Cards, Junction, Library, Licence, Ready, Rewards, Support } from './Extras.jsx';
import RoadMap from './RoadMap.jsx';
import * as sound from './sound.js';
import { Dialogs, ask } from './dialog.jsx';

const crops = import.meta.glob('../../data/signs/inso_crops/*.png', { eager: true, query: '?url', import: 'default' });
const img = (s) => crops[`../../data/signs/${s.image}`];
const byCode = (c) => img({ image: `inso_crops/${c}.png` });
const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const signs = usableSigns(allSigns);
const road = buildRoad(signs, rules);
const ROAD_KEY = 'ghabooli.road'; // { levelId: best stars }
const loadRoad = () => { try { return JSON.parse(localStorage.getItem(ROAD_KEY)) || {}; } catch { return {}; } };

// M3 Expressive "cookie" shape: a circle with 9 soft scallops.
const COOKIE = (() => {
  const pts = [];
  for (let d = 0; d < 360; d += 3) {
    const t = (d * Math.PI) / 180, r = 46 * (1 + 0.07 * Math.cos(9 * t));
    pts.push(`${(50 + r * Math.cos(t)).toFixed(2)},${(50 + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
})();

const Icon = {
  download: 'M12 16 7 11l1.4-1.45 2.6 2.6V4h2v8.15l2.6-2.6L17 11Zm-6 4q-.82 0-1.41-.59Q4 18.83 4 18v-3h2v3h12v-3h2v3q0 .83-.59 1.41Q18.83 20 18 20Z',
  close: 'M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4Z',
  check: 'M9.55 18 3.85 12.3 5.275 10.875 9.55 15.15 18.725 5.975 20.15 7.4Z',
  flame: 'M12 23q-3.35 0-5.675-2.325Q4 18.35 4 15q0-3.2 2.125-6.075T12 3q.35 2.75 1.888 4.613Q15.425 9.475 17 11q1.4 1.35 2.2 3.025Q20 15.7 20 17.5q0 2.3-2.325 3.9Q15.35 23 12 23Zm0-2q1.45 0 2.475-.95Q15.5 19.1 15.5 17.75q0-1.2-.75-2.3T12 12.6q-2 1.75-2.75 2.85-.75 1.1-.75 2.3 0 1.35 1.025 2.3Q10.55 21 12 21Z',
  volume: 'M14 20.725v-2.05q2.25-.65 3.625-2.5T19 12q0-2.325-1.375-4.175T14 5.325v-2.05q3.1.7 5.05 3.137Q21 8.85 21 12t-1.95 5.588Q17.1 20.025 14 20.725ZM3 15V9h4l5-5v16l-5-5Zm11 1V7.95q1.175.55 1.838 1.65Q16.5 10.7 16.5 12q0 1.275-.662 2.363Q15.175 15.45 14 16Z',
  mute: 'M19.8 22.6 16.775 19.575q-.625.4-1.325.688-.7.287-1.45.462v-2.05q.35-.125.688-.25.337-.125.637-.3L12 14.8V20l-5-5H3V9h3.2L1.4 4.2l1.4-1.4 18.4 18.4Zm-.2-5.8-1.45-1.45q.425-.775.638-1.625Q19 12.875 19 12q0-2.35-1.375-4.2T14 5.325v-2.05q3.1.7 5.05 3.137Q21 8.85 21 12q0 1.325-.362 2.55-.363 1.225-1.038 2.25Zm-3.35-3.35L14 11.2V7.95q1.175.55 1.838 1.65Q16.5 10.7 16.5 12q0 .375-.062.738-.063.362-.188.712ZM12 9.2 9.4 6.6 12 4Z',
  restart: 'M12 20q-3.35 0-5.675-2.325Q4 15.35 4 12q0-3.35 2.325-5.675Q8.65 4 12 4q1.725 0 3.3.713 1.575.712 2.7 2.037V4h2v7h-7V9h4.2q-.8-1.4-2.187-2.2Q13.625 6 12 6 9.5 6 7.75 7.75T6 12q0 2.5 1.75 4.25T12 18q1.925 0 3.475-1.1T17.65 14h2.1q-.7 2.65-2.85 4.325Q14.75 20 12 20Z',
  bulb: 'M12 22q-.825 0-1.412-.587Q10 20.825 10 20h4q0 .825-.587 1.413Q12.825 22 12 22Zm-4-3v-2h8v2Zm.25-3q-1.725-1.025-2.738-2.75Q4.5 11.525 4.5 9.5q0-3.125 2.188-5.313Q8.875 2 12 2q3.125 0 5.312 2.187Q19.5 6.375 19.5 9.5q0 2.025-1.012 3.75-1.013 1.725-2.738 2.75Z',
};
// what is due for review (spaced repetition, see progress.js)
const loadMiss = () => due();
const missCount = dueCount;

// Split an explanation into bite-sized steps the learner reveals one at a time.
const chunks = (t) => {
  const parts = t.split(/\n+/).flatMap((p) => (p.startsWith('•') ? [p] : p.split(/(?<=[.؟!])\s+/))).filter(Boolean);
  const out = [];
  for (const p of parts) {
    const prev = out[out.length - 1];
    if (prev && (p.startsWith('•') ? prev.startsWith('•') || prev.endsWith(':') : prev.length + p.length < 110)) out[out.length - 1] = `${prev}\n${p}`;
    else out.push(p);
  }
  return out;
};
export function lesson(q, picked) {
  const wrong = picked !== q.answer;
  const steps = [{ t: 'verdict' }];
  if (!q.sign) {
    const [body, tip] = q.why.split(/\n?یادت بمونه:\s*/);
    chunks(body).forEach((x) => steps.push({ t: 'text', x }));
    steps.push({ t: 'tip', x: tip || null, src: q.ref ? `ماده ${fa(q.ref)} آیین‌نامه راهنمایی و رانندگی` : 'آیین‌نامه راهنمایی و رانندگی، بخش حق تقدم' });
  } else {
    chunks(ruleFor(q.sign)).forEach((x) => steps.push({ t: 'text', x }));
    steps.push({ t: 'tip', x: null, src: `استاندارد ملی ۱۴۸۱۵-۱، تابلوی ${fa(q.sign.code)}` });
  }
  if (wrong) steps.push({ t: 'retry' });
  return steps;
}

// the daily challenge result as text with coloured squares, ready to paste anywhere
const dailyText = (marks) => `چالش امروز قبولی، ${new Date().toLocaleDateString('fa-IR')}\n${marks.map((m) => (m ? '🟩' : '🟥')).join('')}  ${fa(marks.filter(Boolean).length)} از ${fa(marks.length)}\n${location.origin}/daily`;
async function shareText(text) {
  try {
    if (navigator.share) { await navigator.share({ text }); return ''; }
    await navigator.clipboard.writeText(text); return 'کپی شد';
  } catch { return ''; } // closed the share sheet
}

const Svg = ({ d, className }) => <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d={d} /></svg>;

// where the user is (screen, question, answers), so a refresh lands in the same place
const SESSION_KEY = 'ghabooli.session';
const saved = (() => { try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || {}; } catch { return {}; } })();

// unfinished level runs by level id, so leaving a level and coming back continues it
const PART_KEY = 'ghabooli.partial';
const loadPart = () => { try { return JSON.parse(localStorage.getItem(PART_KEY)) || {}; } catch { return {}; } };

// Each screen has a shareable address: /, /road, /level/5, /exam, /mistakes
const LEVELS = road.flatMap((t) => t.levels);
const newRun = (mode, set, level = null) => ({ mode, level, qs: set || buildSet(mode, signs, rules, loadMiss()), i: 0, answers: [], timed: mode === 'exam' });
const VIEW_TITLES = { road: 'مسیر گواهی‌نامه', cards: 'فلش‌کارت تابلوها', signs: 'کلکسیون تابلوها', ready: 'چقدر آماده‌ای؟', licence: 'گواهی‌نامه من', scenes: 'حق تقدم', support: 'پشتیبانی و بازیابی', rewards: 'نشان‌ها و ماشین‌ها' };
const MODE_TITLES = { exam: 'آزمون کامل', quick: 'آزمون سریع', mistakes: 'مرور امروز', retry: 'تمرین اشتباه‌ها', scenes: 'حق تقدم', topic: 'تمرین موضوعی', daily: 'چالش امروز' };
const VIEWS = ['road', 'cards', 'signs', 'ready', 'licence', 'scenes', 'support', 'rewards']; // screens that are not a run of questions
export const pathOf = (run, view) => (!run ? (VIEWS.includes(view) ? `/${view}` : '/') : run.level ? `/level/${run.level.id + 1}` : run.stage != null ? `/scenes/${run.stage + 1}` : `/${run.mode}`);
const topicSet = (name) => shuffle([...signs.map((x) => signQuestion(x, signs)), ...rules.map(ruleQuestion), ...SCENES.map(sceneQuestion)].filter((q) => topicOf(q) === name)).slice(0, 12);
const stageRun = (n) => ({ ...newRun('scenes', stageSet(n)), stage: n });
const BEST_KEY = 'ghabooli.scenes'; // best stars per right-of-way stage
const loadBest = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; } };
const fresh = (run, view = 'home') => ({ run, view, left: EXAM.minutes * 60, done: false, fixed: false });
// the state for an address; keeps the current run when it already matches
function stateFor(path, cur) {
  if (cur.run && pathOf(cur.run) === path) return cur;
  const lv = path.match(/^\/level\/(\d+)$/), l = lv && LEVELS[lv[1] - 1];
  if (l) { const p = loadPart()[l.id]; return p ? { ...fresh(p.run), fixed: p.fixed } : fresh(newRun('level', levelSet(l, signs), l)); }
  const sg = path.match(/^\/scenes\/(\d+)$/);
  if (sg && SCENE_STAGES[sg[1] - 1]) return fresh(stageRun(sg[1] - 1));
  if (['/exam', '/quick'].includes(path)) return fresh(newRun(path.slice(1)));
  if (path === '/daily' && !dailyResult()) return fresh(newRun('daily', dailySet(dayKey(), signs, rules)));
  if (path === '/mistakes' && missCount(loadMiss())) return fresh(newRun('mistakes'));
  return fresh(null, VIEWS.includes(path.slice(1)) ? path.slice(1) : 'home');
}
const openSign = Number(location.pathname.match(/^\/signs\/(\d+)$/)?.[1]) || null; // a shared sign link
seedSeen(LEVELS.filter((l) => l.kind === 'sign' && (loadRoad()[l.id] || 0) >= 1).flatMap((l) => l.items.map((x) => x.code)));
const init = openSign ? fresh(null, 'signs') : stateFor(location.pathname, saved);
history.replaceState(null, '', pathOf(init.run, init.view));

export default function App() {
  const [run, setRun] = useState(init.run); // { mode, qs, i, answers, timed }
  const [left, setLeft] = useState(init.left);
  const [done, setDone] = useState(init.done);
  const [fixed, setFixed] = useState(init.fixed); // re-answered correctly in the retry step
  const [miss, setMiss] = useState(loadMiss);
  const [view, setView] = useState(init.view); // 'home' | 'road' when no run is active
  const [prog, setProg] = useState(loadRoad);
  const [driveFrom, setDriveFrom] = useState(null);
  const [part, setPart] = useState(loadPart);
  const [days, setStreak] = useState(streak);
  const [best, setBest] = useState(loadBest);
  const [today, setToday] = useState(answeredToday);
  const [toast, setToast] = useState(null);
  const [signFocus, setSignFocus] = useState(openSign);
  const ctx = () => ({ levels: LEVELS, prog, stages: SCENE_STAGES.length, stageBest: best, seen: seen() || {}, signs, streakBest: streak().best, dailies: dailyCount(), bests: bests() });
  // a newly earned badge gets a short toast, checked whenever the screen changes
  const screenNow = !run ? view : done ? 'result' : 'question';
  useEffect(() => {
    const fresh = newBadges(badges(ctx()));
    if (!fresh.length) return;
    setToast(fresh[0]); sound.right(1.25);
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [screenNow]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = run ? (run.level ? `مرحله ${fa(run.level.id + 1)} جاده` : run.stage != null ? `حق تقدم، مرحله ${fa(run.stage + 1)}` : run.topic || MODE_TITLES[run.mode])
      : VIEW_TITLES[view];
    document.title = t ? `${t} | قبولی` : 'قبولی';
  }, [run, view]);
  useEffect(() => { const n = missCount(miss); (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch?.(() => {}); }, [miss]);
  // keep the open level saved however the user leaves it (close, Back, closing the tab); drop it once finished
  useEffect(() => {
    if (!run?.level) return;
    const p = { ...loadPart() };
    if (done || !run.answers.length) delete p[run.level.id]; else p[run.level.id] = { run, fixed };
    localStorage.setItem(PART_KEY, JSON.stringify(p));
    setPart(p);
  }, [run, fixed, done]); // level the car drives from after a pass

  const start = (mode, set, level = null) => {
    setRun(newRun(mode, set, level));
    setLeft(EXAM.minutes * 60);
    setDone(false);
  };

  // address bar follows the screen; leaving a run replaces its entry so Back doesn't restart it
  const path = pathOf(run, view), prevRun = useRef(run);
  useEffect(() => {
    if (path !== location.pathname.replace(/^\/signs\/\d+$/, '/signs')) history[prevRun.current && !run ? 'replaceState' : 'pushState'](null, '', path);
    prevRun.current = run;
  }, [path]);
  useEffect(() => {
    const onPop = () => {
      const s = stateFor(location.pathname, { run, left, done, fixed, view });
      if (run?.level && !s.run) setDriveFrom(run.level.id);
      setRun(s.run); setLeft(s.left); setDone(s.done); setFixed(s.fixed); setView(s.view);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  });

  useEffect(() => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ run, left, done, fixed, view }));
  }, [run, left, done, fixed, view]);

  useEffect(() => {
    if (!run?.timed || done) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [run?.timed, done]);
  useEffect(() => { if (run?.timed && left <= 0) setDone(true); }, [left, run?.timed]);

  const picked = run?.answers[run.i];
  const q = run?.qs[run.i];
  const steps = picked != null ? lesson(q, picked) : [];
  // the full exam works like the real one: no feedback until the end, move between questions, change answers
  const blind = run?.mode === 'exam';
  const learned = !blind && picked != null && (steps.at(-1).t !== 'retry' || fixed); // a wrong answer must be re-picked first
  const go = (i) => setRun((r) => ({ ...r, i: Math.min(Math.max(i, 0), r.qs.length - 1) }));
  const answer = (i) => {
    if (blind) {
      setRun((r) => ({ ...r, answers: Object.assign([...r.answers], { [r.i]: i }) }));
      if (run.i < run.qs.length - 1 && picked == null) setTimeout(() => setRun((r) => (r.answers[r.i] === i ? { ...r, i: r.i + 1 } : r)), 350);
      return;
    }
    if (picked != null) return;
    review(q, i !== q.answer);
    count(topicOf(q), i === q.answer);
    setStreak(touchStreak() && streak());
    const combo = i === q.answer ? (run.combo || 0) + 1 : 0;
    if (i === q.answer) { sound.right(1 + Math.min(combo - 1, 8) * .035); if (q.sign) collect(q.sign.code); noteBest('combo', combo); } else sound.wrong();
    if (!sound.isMuted()) navigator.vibrate?.(i === q.answer ? 12 : [40, 50, 40]);
    setMiss(loadMiss());
    setToday(answeredToday());
    setRun((r) => ({ ...r, combo, answers: Object.assign([...r.answers], { [r.i]: i }) }));
  };
  const next = () => {
    setFixed(false);
    if (run.i < run.qs.length - 1) return setRun((r) => ({ ...r, i: r.i + 1 }));
    setDone(true);
    if (run.mode === 'daily') saveDaily(run.qs.map((q, k) => run.answers[k] === q.answer));
    if (run.stage != null) {
      const right = run.qs.filter((q, i) => run.answers[i] === q.answer).length, st = stars(right, run.qs.length);
      if (st > (best[run.stage] || 0)) { const b = { ...best, [run.stage]: st }; localStorage.setItem(BEST_KEY, JSON.stringify(b)); setBest(b); }
    }
    if (run.level) {
      const right = run.qs.filter((q, i) => run.answers[i] === q.answer).length, st = stars(right, run.qs.length);
      if (st > (prog[run.level.id] || 0)) {
        const p = { ...prog, [run.level.id]: st };
        localStorage.setItem(ROAD_KEY, JSON.stringify(p));
        setProg(p);
      }
    }
  };
  const finish = () => {
    const open = run.qs.length - run.answers.filter((a) => a != null).length;
    ask(open ? `${fa(open)} سؤال رو جواب ندادی و غلط حساب می‌شه.` : 'به همه‌ی سؤال‌ها جواب دادی. نتیجه رو ببینی؟',
      { title: 'آزمون تموم بشه؟', ok: 'پایان آزمون', cancel: 'برگرد به سؤال‌ها' }).then((y) => y && setDone(true));
  };
  // an exam is marked once it ends (by the button or the clock): progress learns from every answer at that point
  useEffect(() => {
    if (!blind || !done || run.graded) return;
    run.qs.forEach((q, k) => { const a = run.answers[k]; if (a == null) return; review(q, a !== q.answer); count(topicOf(q), a === q.answer); if (a === q.answer && q.sign) collect(q.sign.code); });
    const right = run.qs.filter((q, k) => run.answers[k] === q.answer).length;
    noteBest('exam', right); if (right >= EXAM.pass) noteBest('examsPassed', 1, true);
    if (run.answers.some((a) => a != null)) setStreak(touchStreak() && streak());
    setMiss(loadMiss()); setToday(answeredToday());
    setRun((r) => ({ ...r, graded: true }));
  }, [blind, done, run?.graded]);
  const home = () => setView('home');
  const firstOpen = () => road.flatMap((t) => t.levels).findIndex((l) => !(prog[l.id] >= 1));
  const playLevel = (l, over = false) => {
    if (!over && part[l.id]) { setRun(part[l.id].run); setFixed(part[l.id].fixed); setDone(false); return; }
    start('level', levelSet(l, signs), l);
  };
  const playStage = (n) => { setRun(stageRun(n)); setDone(false); setFixed(false); };
  const leave = async () => {
    if (run?.mode === 'exam' && !done && run.answers.length
      && !(await ask('آزمون نیمه‌کاره می‌مونه و نتیجه‌ای ازش ثبت نمی‌شه.', { title: 'از آزمون خارج می‌شی؟', ok: 'خروج', cancel: 'ادامه‌ی آزمون' }))) return;
    if (run?.mode === 'topic') setView('ready');
    if (run?.stage != null) setView('scenes');
    if (run?.level) { setDriveFrom(run.level.id); setView('road'); }
    setRun(null);
  };

  useEffect(() => {
    if (!run || done) return;
    const onKey = (e) => {
      const k = '1234'.indexOf(e.key) + 1 || '۱۲۳۴'.indexOf(e.key) + 1;
      if (k && (picked == null || blind)) answer(k - 1);
      else if (blind && e.key === 'Enter') { e.preventDefault(); go(run.i + 1); }
      else if (e.key === 'Enter' && learned) { e.preventDefault(); next(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  useEffect(() => { window.scrollTo({ top: 0 }); }, [run?.i, done]);
  useEffect(() => {
    if (!run || !done) return;
    const onKey = (e) => e.key === 'Enter' && e.target === document.body && document.querySelector('.result .actions-col md-filled-button')?.click();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [run, done]);

  const screen = !run ? view : done ? 'result' : 'question';
  const passed = firstOpen() < 0 ? LEVELS.length : firstOpen();
  const last = run && run.i === run.qs.length - 1;

  return (
    <>
      {screen === 'road' && (
        <RoadMap topics={road} progress={prog} partial={part} driveFrom={driveFrom} iconUrl={byCode} car={myCar()}
          onPlay={playLevel} onBack={() => { setDriveFrom(null); setView('home'); }} />
      )}
      {(screen === 'question' || screen === 'result') && <header className="bar">
        <div className="bar-inner">
          {screen === 'question' ? (
            <>
              <md-icon-button aria-label="خروج از آزمون" onClick={leave}><Svg d={Icon.close} /></md-icon-button>
              <span className="count">سؤال {fa(run.i + 1)} از {fa(run.qs.length)}</span>
              {run.i > 0 && run.mode !== 'mistakes' && (
                <md-icon-button className="restart" aria-label="شروع دوباره از سؤال اول" title="شروع دوباره"
                  onClick={async () => (await ask('جواب‌هایی که توی این دور دادی پاک می‌شه.', { title: 'از اول شروع بشه؟', ok: 'از اول', cancel: 'ادامه' })) && (run.level ? playLevel(run.level, true) : run.stage != null ? playStage(run.stage) : run.mode === 'topic' ? start('topic', topicSet(run.topic)) : start(run.mode))}><Svg d={Icon.restart} /></md-icon-button>
              )}
              {run.timed && <span className={`clock ${left <= 60 ? 'low' : ''}`} aria-label="زمان باقی‌مانده" role="timer">{fa(Math.floor(left / 60))}:{fa(String(left % 60).padStart(2, '0'))}</span>}
              {!blind && run.combo >= 3 && <span key={run.combo} className="combo">{fa(run.combo)} تا پشت سر هم</span>}
              {run.timed && <span className="sr" aria-live="assertive">{left <= 60 && left > 55 ? 'فقط یک دقیقه مونده' : ''}</span>}
            </>
          ) : <h1 className="brand">قبولی</h1>}
        </div>
        {screen === 'question' && <Road run={run} />}
      </header>}

      <main className={`shell s-${screen}`} aria-live="polite">
        {screen === 'home' && <Home onStart={(m) => (m === 'road' ? (setDriveFrom(null), setView('road')) : m === 'daily' ? (dailyResult() ? shareText(dailyText(dailyResult())) : start('daily', dailySet(dayKey(), signs, rules)))
          : m === 'signs' ? (setSignFocus(null), setView('signs')) : VIEWS.includes(m) ? setView(m) : start(m))}
          misses={missCount(miss)} done={passed} total={LEVELS.length} days={days} today={today}
          stagesDone={Object.values(best).filter((b) => b > 0).length} collected={Object.keys(seen() || {}).length} signsN={signs.length}
          daily={dailyResult()} badgesN={badges(ctx()).filter((b) => b.got).length} />}
        {screen === 'rewards' && <Rewards badges={badges(ctx())} cars={CARS} ctx={{ stars: Object.values(prog).reduce((a, b) => a + b, 0) + Object.values(best).reduce((a, b) => a + b, 0), roadDone: firstOpen() < 0 }}
          carOpen={carOpen} car={myCar()} onCar={(id) => localStorage.setItem(CAR_KEY, id)} signUrl={byCode} onBack={home} />}
        {screen === 'cards' && <Cards signs={signs} img={img} explain={ruleFor} onBack={home} onReview={(sign, wrong) => { review({ kind: 'pick-name', id: sign.code }, wrong); count(topicOf({ kind: 'pick-name', sign }), !wrong); setStreak(touchStreak() && streak()); }} />}
        {screen === 'scenes' && <Junction stages={SCENE_STAGES} best={best} signUrl={byCode} onPlay={playStage} onBack={home} />}
        {screen === 'support' && <Support onBack={home} />}
        {screen === 'signs' && <Library signs={signs} img={img} explain={ruleFor} onBack={home} first={signFocus} seen={seen() || {}} dueSigns={miss.signs} />}
        {screen === 'ready' && <Ready topics={TOPICS} onBack={home} onStart={(m) => (m === 'road' ? setView('road') : start(m))}
          onTopic={(name) => { start('topic', topicSet(name)); setRun((r) => ({ ...r, topic: name })); }}
          onReset={() => { resetProgress(); location.assign('/'); }} />}
        {screen === 'licence' && <Licence left={LEVELS.length - passed} onBack={home} onRoad={() => setView('road')} />}
        {screen === 'question' && <Question key={run.i} q={q} n={run.i + 1} picked={picked} onAnswer={answer} blind={blind}
          steps={steps} fixed={fixed} onFixed={() => setFixed(true)}
          nav={blind && <ExamNav run={run} onGo={go} />}
          nextBtn={blind ? <ExamControls run={run} onGo={go} onFinish={finish} /> : learned && <md-filled-button onClick={next}>{last ? 'دیدن نتیجه' : 'سؤال بعد'}</md-filled-button>} />}
        {screen === 'result' && <Result run={run} used={EXAM.minutes * 60 - Math.max(left, 0)} onHome={leave} onRetry={(wrong) => start('retry', shuffle(wrong))}
          onAgain={() => (run.level ? playLevel(run.level) : playStage(run.stage))}
          onNext={run.stage != null && run.stage < SCENE_STAGES.length - 1 ? () => playStage(run.stage + 1) : null} />}
      </main>

      <Dialogs />
      {toast && <div className="toast" role="status"><img src={byCode(toast.icon)} alt="" /><div><small>نشان تازه گرفتی</small><b>{toast.name}</b></div></div>}
      {screen === 'question' && (learned || blind) && (
        <div className="dock"><div className="dock-inner">
          {blind ? <ExamControls run={run} onGo={go} onFinish={finish} /> : <md-filled-button onClick={next}>{last ? 'دیدن نتیجه' : 'سؤال بعد'}</md-filled-button>}
        </div></div>
      )}
    </>
  );
}

// exam: previous / next / finish, and a numbered sheet to jump to any question
function ExamControls({ run, onGo, onFinish }) {
  return (
    <div className="exam-ctrl">
      <md-filled-tonal-button onClick={() => onGo(run.i - 1)} disabled={run.i === 0}>قبلی</md-filled-tonal-button>
      {run.i < run.qs.length - 1 && <md-filled-tonal-button onClick={() => onGo(run.i + 1)}>بعدی</md-filled-tonal-button>}
      <md-filled-button onClick={onFinish}>پایان آزمون</md-filled-button>
    </div>
  );
}
function ExamNav({ run, onGo }) {
  const left = run.qs.length - run.answers.filter((a) => a != null).length;
  return (
    <nav className="exam-nav" aria-label="رفتن به سؤال">
      <p>{left ? `${fa(left)} سؤال بی‌جواب` : 'به همه جواب دادی'}، تا آخر آزمون می‌تونی جواب‌ها رو عوض کنی.</p>
      <ol>
        {run.qs.map((_, k) => (
          <li key={k}><button className={`${run.answers[k] != null ? 'done' : ''} ${k === run.i ? 'now' : ''}`} aria-current={k === run.i ? 'step' : undefined}
            aria-label={`سؤال ${fa(k + 1)}${run.answers[k] != null ? '، جواب داده شده' : ''}`} onClick={() => onGo(k)}>{fa(k + 1)}</button></li>
        ))}
      </ol>
    </nav>
  );
}

function Road({ run, now = true }) {
  return (
    <ol className="road" aria-label="پیشرفت آزمون">
      {run.qs.map((q, i) => {
        const a = run.answers[i];
        const s = a == null ? (now && i === run.i ? 'now' : '') : run.mode === 'exam' && now ? (i === run.i ? 'now' : 'picked') : a === q.answer ? 'right' : 'wrong';
        return <li key={i} className={s} />;
      })}
    </ol>
  );
}

// the logo: a car wheel rolls in, its spokes drop away and a tick is drawn in their place
function Wheel() {
  return (
    <svg className="wheel logo" viewBox="-180 -180 360 360" aria-hidden="true">
      <g className="lg-spin">
        <circle r="170" className="lg-tyre" />
        <circle r="142" className="lg-tread" />
        <circle r="112" className="lg-rim" />
        <g className="lg-spokes">
          {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M-11 -24 L-17 -104 L17 -104 L11 -24Z" transform={`rotate(${a})`} />)}
          <circle r="32" />
        </g>
      </g>
      <path className="lg-tick" d="M-52 2 L-14 40 L56 -32" pathLength="1" />
    </svg>
  );
}

const MILESTONES = [3, 7, 14, 30, 50, 100];
function Home({ onStart, misses, done, total, days, today, stagesDone, collected, signsN, daily, badgesN }) {
  const [muted, setMuted] = useState(sound.isMuted);
  const online = useOnline();
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); addEventListener('ghabooli-goal', f); return () => removeEventListener('ghabooli-goal', f); }, []);
  const install = useInstall();
  const modes = [
    { mode: 'road', code: 1030, title: 'مسیر گواهی‌نامه', sub: done ? `${fa(done)} مرحله از ${fa(total)} رد شده، ادامه بده` : `${fa(total)} مرحله، از آسون به سخت`, primary: true, wide: true },
    { mode: 'daily', code: 1500, title: 'چالش امروز', sub: daily ? <span className="d-grid" aria-label={`${fa(daily.filter(Boolean).length)} از ${fa(daily.length)} درست، فردا دوباره`}>{daily.map((ok, k) => <i key={k} className={ok ? 'ok' : ''} />)}</span> : '۵ سؤال، برای همه یکی', fresh: !daily },
    { mode: 'mistakes', code: 3933, title: 'مرور امروز', sub: misses ? `${fa(misses)} سؤال منتظر مرورن` : 'امروز چیزی برای مرور نیست', off: !misses },
    { mode: 'quick', code: 3100, title: 'آزمون سریع', sub: `${fa(10)} سؤال، حدود ۵ دقیقه` },
    { mode: 'exam', code: 1010, title: 'آزمون کامل', sub: `مثل آزمون واقعی: ${fa(EXAM.count)} سؤال، ${fa(EXAM.minutes)} دقیقه` },
    { mode: 'scenes', code: 1013, title: 'حق تقدم', sub: stagesDone ? `${fa(stagesDone)} از ${fa(SCENE_STAGES.length)} مرحله رد شده` : `${fa(SCENE_STAGES.length)} مرحله تصویری` },
    { mode: 'cards', code: 3510, title: 'فلش‌کارت تابلوها', sub: 'ببین، حدس بزن، برگردون' },
    { mode: 'signs', code: 4310, title: 'کلکسیون تابلوها', sub: `${fa(collected)} از ${fa(signsN)} جمع شده` },
    { mode: 'rewards', code: 4458, title: 'نشان‌ها و ماشین‌ها', sub: `${fa(badgesN)} نشان گرفتی` },
    { mode: 'ready', code: 4810, title: 'چقدر آماده‌ای؟', sub: 'آمادگیت در هر موضوع' },
    { mode: 'licence', code: 1168, title: 'گواهی‌نامه من', sub: done >= total ? 'آماده‌ست، بگیرش' : `${fa(total - done)} مرحله مونده` },
  ];
  return (
    <section className="home">
      <div className="hero">
        <Wheel />
        <h1 className="name">قبولی</h1>
        <p className="slogan">از همون بار اول.</p>
        <div className="hero-tools">
          <span className={`streak ${days.today ? 'on' : ''} ${MILESTONES.includes(days.n) && days.today ? 'gold' : ''}`}
            title={`بهترین: ${fa(days.best)} روز. اگه یه روز جا بندازی، هفته‌ای یک بار زنجیره نمی‌شکنه${days.freeze ? '' : ' (این هفته استفاده شده)'}.`}>
            <Svg d={Icon.flame} />{days.n ? `${fa(days.n)} روز پشت سر هم${MILESTONES.includes(days.n) && days.today ? '، عالیه!' : ''}` : 'امروز شروع کن'}
          </span>
          <span className={`streak today ${today >= goal() ? 'met' : ''}`} style={{ '--g': Math.min(today / goal(), 1) }}>امروز {fa(today)} از {fa(goal())} سؤال</span>
          {!online && <span className="streak off">بدون اینترنت</span>}
          <md-icon-button aria-label={muted ? 'روشن کردن صدا' : 'قطع صدا'} onClick={() => setMuted(sound.toggleMute())}><Svg d={muted ? Icon.mute : Icon.volume} /></md-icon-button>
          {install && <button className="streak install" onClick={install}><Svg d={Icon.download} />{matchMedia('(pointer: coarse)').matches ? 'نصب روی گوشی' : 'نصب اپ'}</button>}
        </div>
      </div>
      <div className="modes">
        {modes.map((m) => (
          <button key={m.mode} className={`mode ${m.primary ? 'primary' : ''} ${m.wide ? 'wide' : ''} ${m.fresh ? 'fresh' : ''}`} disabled={m.off} onClick={() => onStart(m.mode)}>
            <div className="tile"><img src={byCode(m.code)} alt="" /></div>
            <div><b>{m.title}</b><span>{m.sub}</span></div>
            <md-ripple></md-ripple><md-focus-ring></md-focus-ring>
          </button>
        ))}
      </div>
      <Settings onSupport={() => onStart('support')} />
    </section>
  );
}

const useOnline = () => {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const f = () => setOn(navigator.onLine);
    addEventListener('online', f); addEventListener('offline', f);
    return () => { removeEventListener('online', f); removeEventListener('offline', f); };
  }, []);
  return on;
};

// bigger text, backup to a file and back, and the honest small print
const TEXT_KEY = 'ghabooli.text';
document.documentElement.classList.toggle('big', localStorage.getItem(TEXT_KEY) === '1');
function Settings({ onSupport }) {
  const [big, setBig] = useState(() => localStorage.getItem(TEXT_KEY) === '1');
  const [g, setG] = useState(goal);
  const toggleBig = () => { const b = !big; setBig(b); localStorage.setItem(TEXT_KEY, b ? '1' : '0'); document.documentElement.classList.toggle('big', b); };
  const nextGoal = () => { const n = GOALS[(GOALS.indexOf(g) + 1) % GOALS.length]; setGoal(n); setG(n); dispatchEvent(new Event('ghabooli-goal')); };
  return (
    <footer className="settings">
      <div className="set-row">
        <button onClick={nextGoal}>هدف روزانه: {fa(g)} سؤال</button>
        <button onClick={toggleBig} aria-pressed={big}>{big ? 'متن معمولی' : 'متن بزرگ‌تر'}</button>
        <button onClick={onSupport}>پشتیبانی و بازیابی</button>
      </div>
      <p className="fine">قبولی اپ آموزشی مستقلیه و ربطی به پلیس راهور نداره. سؤال‌ها از متن آیین‌نامه و تابلوهای استاندارد ملی ساخته شدن، نه بانک سؤال رسمی.</p>
    </footer>
  );
}

// "Add to home screen": the browser's install prompt, when it offers one
let installEvent = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; dispatchEvent(new Event('ghabooli-install')); });
function useInstall() {
  const [ev, setEv] = useState(installEvent);
  useEffect(() => {
    const on = () => setEv(installEvent);
    addEventListener('ghabooli-install', on);
    addEventListener('appinstalled', () => setEv(null));
    return () => removeEventListener('ghabooli-install', on);
  }, []);
  return ev && (async () => { ev.prompt(); await ev.userChoice; installEvent = null; setEv(null); });
}

function Question({ q, n, picked, onAnswer, steps, fixed, onFixed, nextBtn, blind, nav }) {
  const answered = picked != null;
  const firstOpt = useRef(null), latest = useRef(null);
  useEffect(() => { firstOpt.current?.focus({ preventScroll: true }); }, []);
  // the lesson takes the options' place, after a short beat to show which one was right
  const [swap, setSwap] = useState(false);
  useEffect(() => {
    if (!answered || blind) return setSwap(false);
    const t = setTimeout(() => setSwap(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
    return () => clearTimeout(t);
  }, [answered]);
  useEffect(() => { if (swap) latest.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [swap]);

  const state = (i) => blind ? (i === picked ? 'picked' : '') : !answered ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
  const label = (o) => (q.sign ? o.name_fa : o);
  const grid = q.kind === 'pick-image';

  return (
    <section className="q">
      <div className="q-head">
        <div className="q-top">
          <div className="cookie" aria-hidden="true"><svg viewBox="0 0 100 100"><path d={COOKIE} /></svg><span>{fa(n)}</span></div>
          <h2 className="q-text">{q.text}</h2>
        </div>
        {q.kind === 'pick-name' && <div className="plate"><img src={img(q.sign)} alt="تابلوی این سؤال" /></div>}
        {q.kind === 'scene' && <div className="plate scene-plate"><Scene scene={q.scene} label="تصویر تقاطع این سؤال" signUrl={byCode} /></div>}
      </div>
      <div className="q-body">
      {!swap && <ul className={`opts ${grid ? 'grid' : ''}`} role="radiogroup" aria-label="گزینه‌ها">
        {q.opts.map((o, i) => (
          <li key={i}>
            <button ref={i === 0 ? firstOpt : null} className={`opt ${state(i)}`} disabled={answered && !blind}
              role="radio" aria-checked={picked === i} aria-label={grid ? `گزینه ${fa(i + 1)}` : undefined}
              onClick={() => onAnswer(i)}>
              <span className="key">{fa(i + 1)}</span>
              {grid ? <span className="tile"><img src={img(o)} alt="" /></span> : <span className="label">{label(o)}</span>}
              {state(i) === 'right' && <Svg d={Icon.check} className="mark" />}
              {state(i) === 'wrong' && <Svg d={Icon.close} className="mark" />}
              <md-ripple></md-ripple><md-focus-ring></md-focus-ring>
            </button>
          </li>
        ))}
      </ul>}
      {swap && (
        <section className={`why ${picked === q.answer ? '' : 'bad'}`} aria-live="polite">
          {steps.map((st, k) => (
            <div key={k} ref={k === 0 ? latest : null} className={`step ${st.t}`} style={{ animationDelay: `${k * 60}ms` }}>
              <Step st={st} q={q} picked={picked} fixed={fixed} onFixed={onFixed} label={label} />
            </div>
          ))}
        </section>
      )}
      {nextBtn && <div className="q-next">{nextBtn}</div>}
      {nav}
      </div>
    </section>
  );
}

function Step({ st, q, picked, fixed, onFixed, label }) {
  const ok = picked === q.answer;
  if (st.t === 'verdict') {
    const chosen = q.opts[picked];
    return (
      <>
        <h2><span className="badge"><Svg d={ok ? Icon.check : Icon.close} /></span>{ok ? 'آفرین، درسته' : 'اشکال نداره، با هم ببینیم چرا'}</h2>
        {!q.sign
          ? !ok && <p className="answer">جواب درست: {q.opts[q.answer]}</p>
          : (
            <div className="pair">
              <div className="row"><span className="tile"><img src={img(q.sign)} alt="" /></span><span>این تابلو یعنی <b>{q.sign.name_fa}</b></span></div>
              {!ok && <div className="row"><span className="tile"><img src={img(chosen)} alt="" /></span><span>اونی که زدی یعنی <b>{chosen.name_fa}</b>. این دو تا رو کنار هم مقایسه کن.</span></div>}
            </div>
          )}
      </>
    );
  }
  if (st.t === 'text') return <p>{st.x}</p>;
  if (st.t === 'tip') return (
    <>
      {st.x && <div className="takeaway"><Svg d={Icon.bulb} />{st.x}</div>}
      <p className="src">{st.src}
        <a href={`https://github.com/s7net/Ghabooli/issues/new?title=${encodeURIComponent(`اشکال در سؤال: ${q.text.slice(0, 80)}`)}`} target="_blank" rel="noopener">گزارش اشکال</a></p>
    </>
  );
  return <Retry q={q} fixed={fixed} onFixed={onFixed} label={label} />;
}

// After a wrong answer the learner must pick the right one themselves before moving on.
function Retry({ q, fixed, onFixed, label }) {
  const [order] = useState(() => shuffle(q.opts.map((_, i) => i)));
  const [miss, setMiss] = useState([]);
  return (
    <div className="retry">
      <h3>{fixed ? 'حالا یادت موند' : !q.sign ? 'حالا خودت دوباره جواب بده:' : `حالا خودت پیداش کن: «${q.sign.name_fa}» کدومه؟`}</h3>
      <div className={`mini ${q.sign ? 'imgs' : ''}`}>
        {order.map((i, k) => {
          const s = fixed && i === q.answer ? 'right' : miss.includes(i) ? 'wrong' : '';
          return (
            <button key={i} className={`chip ${s}`} aria-label={!q.sign ? undefined : `گزینه ${fa(k + 1)}`} disabled={fixed || miss.includes(i)}
              onClick={() => (i === q.answer ? (sound.right(), onFixed()) : (sound.wrong(), setMiss((m) => [...m, i])))}>
              {!q.sign ? label(q.opts[i]) : <img src={img(q.opts[i])} alt="" />}
              <md-ripple></md-ripple>
            </button>
          );
        })}
      </div>
      {miss.length > 0 && !fixed && <p className="hint">نه، این نیست. توضیح بالا رو یه بار دیگه بخون.</p>}
    </div>
  );
}

// how many more right answers the next star needed (stars: 3 = all right, 2 = one wrong, 1 = 70%)
const need = (right, n) => { const st = stars(right, n); return (st === 0 ? Math.ceil(n * .7) : st === 1 ? n - 1 : n) - right; };
function Result({ run, used, onHome, onRetry, onAgain, onNext }) {
  const wrong = run.qs.filter((q, i) => run.answers[i] !== q.answer);
  const right = run.qs.length - wrong.length;
  const st = run.level || run.stage != null ? stars(right, run.qs.length) : null;
  const back = run.level ? 'بازگشت به جاده' : 'بازگشت به مرحله‌ها';
  const [shared, setShared] = useState('');
  const share = async () => setShared(await shareText(run.mode === 'daily'
    ? dailyText(run.qs.map((q, k) => run.answers[k] === q.answer))
    : `${fa(right)} از ${fa(run.qs.length)} سؤال آیین‌نامه رو درست زدم.\n${location.origin}`));
  const byTopic = run.qs.length >= 10 ? Object.entries(wrong.reduce((a, q) => ({ ...a, [topicOf(q)]: (a[topicOf(q)] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]) : [];
  const out = run.timed && used >= EXAM.minutes * 60;
  return (
    <section className="result">
      {st === 3 && <div className="burst" aria-hidden="true">{Array.from({ length: 14 }, (_, k) => <i key={k} style={{ '--a': `${k * 360 / 14}deg`, '--d': `${(k % 3) * 60}ms` }} />)}</div>}
      {run.mode === 'daily' && <p className="d-grid big" aria-hidden="true">{run.qs.map((q, k) => <i key={k} className={run.answers[k] === q.answer ? 'ok' : ''} />)}</p>}
      {st != null && <p className="big-stars" aria-label={`${fa(st)} ستاره`}>{[0, 1, 2].map((k) => <i key={k} className={k < st ? 'on' : ''} style={{ animationDelay: `${k * .18}s` }}>★</i>)}</p>}
      <h2>{wrong.length ? `${fa(right)} از ${fa(run.qs.length)} درست` : 'همه رو درست زدی'}</h2>
      {out && <p className="verdict-line bad">وقت تموم شد. سؤال‌هایی که جواب ندادی غلط حساب شدن.</p>}
      {run.timed && !out && <p className="time-used">در {fa(Math.floor(used / 60))} دقیقه و {fa(used % 60)} ثانیه</p>}
      {run.mode === 'exam' && <p className={`verdict-line ${right >= EXAM.pass ? 'ok' : 'bad'}`}>{right >= EXAM.pass ? 'اگه آزمون واقعی بود، قبول شده بودی.' : `برای قبولی حداقل ${fa(EXAM.pass)} جواب درست لازمه. ${fa(EXAM.pass - right)} تای دیگه مونده.`}</p>}
      {st != null && st < 3 && need(right, run.qs.length) <= 2 && <p className="near">فقط {fa(need(right, run.qs.length))} سؤال تا {fa(st + 1)} ستاره فاصله داشتی. یه بار دیگه؟</p>}
      <p className="lead">{st === 0 ? 'برای رد شدن از این مرحله باید بیشتر سؤال‌ها رو درست بزنی. توضیح‌ها رو یه بار دیگه ببین و دوباره امتحان کن.'
        : st ? (run.level ? 'مرحله رد شد. ماشینت توی جاده یه قدم جلو رفت.' : 'این مرحله‌ی حق تقدم رو رد کردی.')
        : wrong.length ? `${fa(wrong.length)} سؤال مونده که باید یه بار دیگه ببینی.` : 'حالا یه دور آزمون کامل بزن.'}</p>
      <Road run={run} now={false} />
      <div className="actions-col">
        {st != null ? (
          <>
            <md-filled-button onClick={st ? (onNext || onHome) : onAgain}>{st ? (run.level || onNext ? 'برو مرحله بعد' : back) : 'دوباره این مرحله'}</md-filled-button>
            <md-filled-tonal-button onClick={st ? onAgain : onHome}>{st ? 'دوباره این مرحله' : back}</md-filled-tonal-button>
            {st > 0 && wrong.length > 0 && <md-outlined-button onClick={() => onRetry(wrong)}>تمرین {fa(wrong.length)} اشتباه</md-outlined-button>}
          </>
        ) : (
          <>
            {wrong.length > 0 && <md-filled-button onClick={() => onRetry(wrong)}>تمرین دوباره اشتباه‌ها</md-filled-button>}
            <md-filled-tonal-button onClick={onHome}>{run.mode === 'topic' ? 'بازگشت به آمادگی' : 'بازگشت به صفحه اول'}</md-filled-tonal-button>
          </>
        )}
        {(right > 0 || run.mode === 'daily') && <md-outlined-button onClick={share}>{shared || (run.mode === 'daily' ? 'فرستادن نتیجه‌ی چالش' : 'فرستادن نتیجه برای دوستات')}</md-outlined-button>}
      </div>
      {byTopic.length > 0 && (
        <div className="by-topic">
          <h3>اشتباه‌ها بیشتر توی این موضوع‌ها بود</h3>
          <ul>{byTopic.slice(0, 4).map(([t, n]) => <li key={t}><span>{t}</span><b>{fa(n)}</b></li>)}</ul>
        </div>
      )}
      {wrong.length > 0 && <h3 className="review-title">اشتباه‌ها، روی هر کدوم بزن تا توضیحش رو ببینی</h3>}
      {wrong.length > 0 && (
        <ul className="review">
          {wrong.map((q, i) => (
            <li key={i}>
              <details>
                <summary>
                  {q.sign && <span className="tile"><img src={img(q.sign)} alt="" /></span>}
                  {q.kind === 'scene' && <span className="tile scene-tile"><Scene scene={q.scene} signUrl={byCode} decorative /></span>}
                  <div>{q.text}<small>{q.sign ? q.sign.name_fa : q.opts[q.answer]}</small>
                    {run.answers[run.qs.indexOf(q)] == null ? <em>جواب ندادی</em> : <em>جواب تو: {q.sign && q.kind === 'pick-image' ? 'تابلوی دیگه' : q.sign ? q.opts[run.answers[run.qs.indexOf(q)]].name_fa : q.opts[run.answers[run.qs.indexOf(q)]]}</em>}
                  </div>
                </summary>
                {(q.sign ? ruleFor(q.sign) : q.why).split(/\n+/).map((t, k) => <p key={k}>{t}</p>)}
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
