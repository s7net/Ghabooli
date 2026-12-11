import { useEffect, useRef, useState } from 'react';
import allSigns from '../../data/signs/signs.json';
import rules from './rules.json';
import { ruleFor } from './signs-explain.js';
import { EXAM, buildRoad, buildSet, levelSet, shuffle, stars, usableSigns } from './questions.js';
import RoadMap from './RoadMap.jsx';
import * as sound from './sound.js';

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
  close: 'M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4Z',
  check: 'M9.55 18 3.85 12.3 5.275 10.875 9.55 15.15 18.725 5.975 20.15 7.4Z',
  bulb: 'M12 22q-.825 0-1.412-.587Q10 20.825 10 20h4q0 .825-.587 1.413Q12.825 22 12 22Zm-4-3v-2h8v2Zm.25-3q-1.725-1.025-2.738-2.75Q4.5 11.525 4.5 9.5q0-3.125 2.188-5.313Q8.875 2 12 2q3.125 0 5.312 2.187Q19.5 6.375 19.5 9.5q0 2.025-1.012 3.75-1.013 1.725-2.738 2.75Z',
};
// Wrong answers persist in the browser so the learner can drill them later; a right answer removes it.
const MISS_KEY = 'ghabooli.mistakes';
const loadMiss = () => { try { return { signs: [], rules: [], ...JSON.parse(localStorage.getItem(MISS_KEY)) }; } catch { return { signs: [], rules: [] }; } };
function recordMiss(q, wrong) {
  const m = loadMiss(), k = q.kind === 'rule' ? 'rules' : 'signs';
  m[k] = m[k].filter((x) => x !== q.id);
  if (wrong) m[k].push(q.id);
  localStorage.setItem(MISS_KEY, JSON.stringify(m));
}
const missCount = (m) => m.signs.length + m.rules.length;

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
  if (q.kind === 'rule') {
    const [body, tip] = q.why.split(/\n?یادت بمونه:\s*/);
    chunks(body).forEach((x) => steps.push({ t: 'text', x }));
    steps.push({ t: 'tip', x: tip || null, src: `ماده ${fa(q.ref)} آیین‌نامه راهنمایی و رانندگی` });
  } else {
    chunks(ruleFor(q.sign)).forEach((x) => steps.push({ t: 'text', x }));
    steps.push({ t: 'tip', x: null, src: `استاندارد ملی ۱۴۸۱۵-۱، تابلوی ${fa(q.sign.code)}` });
  }
  if (wrong) steps.push({ t: 'retry' });
  return steps;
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
export const pathOf = (run, view) => (!run ? (view === 'road' ? '/road' : '/') : run.level ? `/level/${run.level.id + 1}` : `/${run.mode}`);
const fresh = (run, view = 'home') => ({ run, view, left: EXAM.minutes * 60, done: false, fixed: false });
// the state for an address; keeps the current run when it already matches
function stateFor(path, cur) {
  if (cur.run && pathOf(cur.run) === path) return cur;
  const lv = path.match(/^\/level\/(\d+)$/), l = lv && LEVELS[lv[1] - 1];
  if (l) { const p = loadPart()[l.id]; return p ? { ...fresh(p.run), fixed: p.fixed } : fresh(newRun('level', levelSet(l, signs), l)); }
  if (path === '/exam') return fresh(newRun('exam'));
  if (path === '/mistakes' && missCount(loadMiss())) return fresh(newRun('mistakes'));
  return fresh(null, path === '/road' ? 'road' : 'home');
}
const init = stateFor(location.pathname, saved);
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
    if (path !== location.pathname) history[prevRun.current && !run ? 'replaceState' : 'pushState'](null, '', path);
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
  const learned = picked != null && (steps.at(-1).t !== 'retry' || fixed); // a wrong answer must be re-picked first
  const answer = (i) => {
    if (picked != null) return;
    recordMiss(q, i !== q.answer);
    (i === q.answer ? sound.right : sound.wrong)();
    setMiss(loadMiss());
    setRun((r) => ({ ...r, answers: Object.assign([...r.answers], { [r.i]: i }) }));
  };
  const next = () => {
    setFixed(false);
    if (run.i < run.qs.length - 1) return setRun((r) => ({ ...r, i: r.i + 1 }));
    setDone(true);
    if (run.level) {
      const right = run.qs.filter((q, i) => run.answers[i] === q.answer).length, st = stars(right, run.qs.length);
      if (st > (prog[run.level.id] || 0)) {
        const p = { ...prog, [run.level.id]: st };
        localStorage.setItem(ROAD_KEY, JSON.stringify(p));
        setProg(p);
      }
    }
  };
  const firstOpen = () => road.flatMap((t) => t.levels).findIndex((l) => !(prog[l.id] >= 1));
  const playLevel = (l, over = false) => {
    if (!over && part[l.id]) { setRun(part[l.id].run); setFixed(part[l.id].fixed); setDone(false); return; }
    start('level', levelSet(l, signs), l);
  };
  const leave = () => {
    if (run?.level) { setDriveFrom(run.level.id); setView('road'); }
    setRun(null);
  };

  useEffect(() => {
    if (!run || done) return;
    const onKey = (e) => {
      const k = '1234'.indexOf(e.key) + 1 || '۱۲۳۴'.indexOf(e.key) + 1;
      if (k && picked == null) answer(k - 1);
      else if (e.key === 'Enter' && learned) { e.preventDefault(); next(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  useEffect(() => { window.scrollTo({ top: 0 }); }, [run?.i, done]);

  const screen = !run ? view : done ? 'result' : 'question';
  const last = run && run.i === run.qs.length - 1;

  return (
    <>
      {screen === 'road' && (
        <RoadMap topics={road} progress={prog} partial={part} driveFrom={driveFrom} iconUrl={byCode}
          onPlay={playLevel} onBack={() => { setDriveFrom(null); setView('home'); }} />
      )}
      {screen !== 'home' && screen !== 'road' && <header className="bar">
        <div className="bar-inner">
          {screen === 'question' ? (
            <>
              <md-icon-button aria-label="خروج از آزمون" onClick={leave}><Svg d={Icon.close} /></md-icon-button>
              <span className="count">سؤال {fa(run.i + 1)} از {fa(run.qs.length)}</span>
              {run.timed && <span className={`clock ${left <= 60 ? 'low' : ''}`} aria-label="زمان باقی‌مانده">{fa(Math.floor(left / 60))}:{fa(String(left % 60).padStart(2, '0'))}</span>}
            </>
          ) : <h1 className="brand">قبولی</h1>}
        </div>
        {screen === 'question' && <Road run={run} />}
      </header>}

      <main className={`shell s-${screen}`} aria-live="polite">
        {screen === 'home' && <Home onStart={(m) => (m === 'road' ? (setDriveFrom(null), setView('road')) : start(m))} misses={missCount(miss)} done={Math.max(0, firstOpen() < 0 ? road.flatMap((t) => t.levels).length : firstOpen())} total={road.flatMap((t) => t.levels).length} />}
        {screen === 'question' && <Question key={run.i} q={q} n={run.i + 1} picked={picked} onAnswer={answer}
          steps={steps} fixed={fixed} onFixed={() => setFixed(true)}
          nextBtn={learned && <md-filled-button onClick={next}>{last ? 'دیدن نتیجه' : 'سؤال بعد'}</md-filled-button>} />}
        {screen === 'result' && <Result run={run} onHome={leave} onRetry={(wrong) => start('retry', shuffle(wrong))}
          onAgain={() => playLevel(run.level)} />}
      </main>

      {screen === 'question' && learned && (
        <div className="dock"><div className="dock-inner">
          <md-filled-button onClick={next}>{last ? 'دیدن نتیجه' : 'سؤال بعد'}</md-filled-button>
        </div></div>
      )}
    </>
  );
}

function Road({ run, now = true }) {
  return (
    <ol className="road" aria-label="پیشرفت آزمون">
      {run.qs.map((q, i) => {
        const a = run.answers[i];
        const s = a == null ? (now && i === run.i ? 'now' : '') : a === q.answer ? 'right' : 'wrong';
        return <li key={i} className={s} />;
      })}
    </ol>
  );
}

function Wheel() {
  return (
    <svg className="wheel" viewBox="0 0 200 200" aria-hidden="true">
      <circle className="rim" cx="100" cy="100" r="82" />
      <circle className="grip" cx="100" cy="100" r="82" />
      <path className="spoke" d="M20 92 Q100 74 180 92 L180 114 Q100 100 20 114Z" />
      <path className="spoke" d="M86 110 L114 110 L122 182 L78 182Z" />
      <circle className="hub" cx="100" cy="104" r="30" />
      <circle className="badge" cx="100" cy="104" r="11" />
    </svg>
  );
}

function Home({ onStart, misses, done, total }) {
  const modes = [
    { mode: 'road', code: 1030, title: 'مسیر گواهی‌نامه', sub: done ? `${fa(done)} مرحله از ${fa(total)} رد شده، ادامه بده` : `${fa(total)} مرحله، از آسون به سخت`, primary: true, wide: true },
    { mode: 'exam', code: 1010, title: 'آزمون کامل', sub: `${fa(EXAM.count)} سؤال، ${fa(EXAM.minutes)} دقیقه` },
    { mode: 'mistakes', code: 3933, title: 'اشتباه‌های من', sub: misses ? `${fa(misses)} سؤال برای مرور` : 'هنوز اشتباهی نداری', off: !misses },
  ];
  return (
    <section className="home">
      <div className="hero">
        <Wheel />
        <h1 className="name">قبولی</h1>
        <p className="slogan">از همون بار اول.</p>
      </div>
      <div className="modes">
        {modes.map((m) => (
          <button key={m.mode} className={`mode ${m.primary ? 'primary' : ''} ${m.wide ? 'wide' : ''}`} disabled={m.off} onClick={() => onStart(m.mode)}>
            <div className="tile"><img src={byCode(m.code)} alt="" /></div>
            <div><b>{m.title}</b><span>{m.sub}</span></div>
            <md-ripple></md-ripple><md-focus-ring></md-focus-ring>
          </button>
        ))}
      </div>
    </section>
  );
}

function Question({ q, n, picked, onAnswer, steps, fixed, onFixed, nextBtn }) {
  const answered = picked != null;
  const firstOpt = useRef(null), latest = useRef(null);
  useEffect(() => { firstOpt.current?.focus({ preventScroll: true }); }, []);
  // the lesson takes the options' place, after a short beat to show which one was right
  const [swap, setSwap] = useState(false);
  useEffect(() => {
    if (!answered) return setSwap(false);
    const t = setTimeout(() => setSwap(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
    return () => clearTimeout(t);
  }, [answered]);
  useEffect(() => { if (swap) latest.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [swap]);

  const state = (i) => !answered ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
  const label = (o) => (q.kind === 'rule' ? o : o.name_fa);
  const grid = q.kind === 'pick-image';

  return (
    <section className="q">
      <div className="q-head">
        <div className="q-top">
          <div className="cookie" aria-hidden="true"><svg viewBox="0 0 100 100"><path d={COOKIE} /></svg><span>{fa(n)}</span></div>
          <h2 className="q-text">{q.text}</h2>
        </div>
        {q.kind === 'pick-name' && <div className="plate"><img src={img(q.sign)} alt="تابلوی این سؤال" /></div>}
        {nextBtn && <div className="q-next">{nextBtn}</div>}
      </div>
      <div className="q-body">
      {!swap && <ul className={`opts ${grid ? 'grid' : ''}`} role="radiogroup" aria-label="گزینه‌ها">
        {q.opts.map((o, i) => (
          <li key={i}>
            <button ref={i === 0 ? firstOpt : null} className={`opt ${state(i)}`} disabled={answered}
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
        {q.kind === 'rule'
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
      <p className="src">{st.src}</p>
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
      <h3>{fixed ? 'حالا یادت موند' : q.kind === 'rule' ? 'حالا خودت دوباره جواب بده:' : `حالا خودت پیداش کن: «${q.sign.name_fa}» کدومه؟`}</h3>
      <div className={`mini ${q.kind === 'rule' ? '' : 'imgs'}`}>
        {order.map((i, k) => {
          const s = fixed && i === q.answer ? 'right' : miss.includes(i) ? 'wrong' : '';
          return (
            <button key={i} className={`chip ${s}`} aria-label={q.kind === 'rule' ? undefined : `گزینه ${fa(k + 1)}`} disabled={fixed || miss.includes(i)}
              onClick={() => (i === q.answer ? (sound.right(), onFixed()) : (sound.wrong(), setMiss((m) => [...m, i])))}>
              {q.kind === 'rule' ? label(q.opts[i]) : <img src={img(q.opts[i])} alt="" />}
              <md-ripple></md-ripple>
            </button>
          );
        })}
      </div>
      {miss.length > 0 && !fixed && <p className="hint">نه، این نیست. توضیح بالا رو یه بار دیگه بخون.</p>}
    </div>
  );
}

function Result({ run, onHome, onRetry, onAgain }) {
  const wrong = run.qs.filter((q, i) => run.answers[i] !== q.answer);
  const right = run.qs.length - wrong.length;
  const st = run.level ? stars(right, run.qs.length) : null;
  return (
    <section className="result">
      {st != null && <p className="big-stars" aria-label={`${fa(st)} ستاره`}>{[0, 1, 2].map((k) => <i key={k} className={k < st ? 'on' : ''} style={{ animationDelay: `${k * .18}s` }}>★</i>)}</p>}
      <h2>{wrong.length ? `${fa(right)} از ${fa(run.qs.length)} درست` : 'همه رو درست زدی'}</h2>
      <p className="lead">{st === 0 ? 'برای رد شدن از این مرحله باید بیشتر سؤال‌ها رو درست بزنی. توضیح‌ها رو یه بار دیگه ببین و دوباره امتحان کن.'
        : st ? 'مرحله رد شد. ماشینت توی جاده یه قدم جلو رفت.'
        : wrong.length ? `${fa(wrong.length)} سؤال مونده که باید یه بار دیگه ببینی.` : 'حالا یه دور آزمون کامل بزن.'}</p>
      <Road run={run} now={false} />
      <div className="actions-col">
        {st != null ? (
          <>
            <md-filled-button onClick={st ? onHome : onAgain}>{st ? 'برو مرحله بعد' : 'دوباره این مرحله'}</md-filled-button>
            <md-filled-tonal-button onClick={st ? onAgain : onHome}>{st ? 'دوباره این مرحله' : 'بازگشت به جاده'}</md-filled-tonal-button>
          </>
        ) : (
          <>
            {wrong.length > 0 && <md-filled-button onClick={() => onRetry(wrong)}>تمرین دوباره اشتباه‌ها</md-filled-button>}
            <md-filled-tonal-button onClick={onHome}>بازگشت به صفحه اول</md-filled-tonal-button>
          </>
        )}
      </div>
      {wrong.length > 0 && (
        <ul className="review">
          {wrong.map((q, i) => (
            <li key={i}>
              {q.sign && <span className="tile"><img src={img(q.sign)} alt="" /></span>}
              <div>{q.text}<small>{q.kind === 'rule' ? q.opts[q.answer] : q.sign.name_fa}</small></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
