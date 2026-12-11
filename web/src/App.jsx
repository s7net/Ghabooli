import { useEffect, useRef, useState } from 'react';
import allSigns from '../../data/signs/signs.json';
import rules from './rules.json';
import { ruleFor } from './signs-explain.js';
import { EXAM, buildSet, shuffle, usableSigns } from './questions.js';

const crops = import.meta.glob('../../data/signs/inso_crops/*.png', { eager: true, query: '?url', import: 'default' });
const img = (s) => crops[`../../data/signs/${s.image}`];
const byCode = (c) => img({ image: `inso_crops/${c}.png` });
const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const signs = usableSigns(allSigns);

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
const Svg = ({ d, className }) => <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d={d} /></svg>;

export default function App() {
  const [run, setRun] = useState(null); // { mode, qs, i, answers, timed }
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);

  const start = (mode, set) => {
    setRun({ mode, qs: set || buildSet(mode, signs, rules), i: 0, answers: [], timed: mode === 'exam' });
    setLeft(EXAM.minutes * 60);
    setDone(false);
  };

  useEffect(() => {
    if (!run?.timed || done) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [run?.timed, done]);
  useEffect(() => { if (run?.timed && left <= 0) setDone(true); }, [left, run?.timed]);

  const picked = run?.answers[run.i];
  const answer = (i) => picked == null && setRun((r) => ({ ...r, answers: Object.assign([...r.answers], { [r.i]: i }) }));
  const next = () => (run.i < run.qs.length - 1 ? setRun((r) => ({ ...r, i: r.i + 1 })) : setDone(true));

  useEffect(() => {
    if (!run || done) return;
    const onKey = (e) => {
      const k = '1234'.indexOf(e.key) + 1 || '۱۲۳۴'.indexOf(e.key) + 1;
      if (k && picked == null) answer(k - 1);
      else if (e.key === 'Enter' && picked != null) { e.preventDefault(); next(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  useEffect(() => { window.scrollTo({ top: 0 }); }, [run?.i, done]);

  const screen = !run ? 'home' : done ? 'result' : 'question';
  const last = run && run.i === run.qs.length - 1;

  return (
    <>
      {screen !== 'home' && <header className="bar">
        <div className="bar-inner">
          {screen === 'question' ? (
            <>
              <md-icon-button aria-label="خروج از آزمون" onClick={() => setRun(null)}><Svg d={Icon.close} /></md-icon-button>
              <span className="count">سؤال {fa(run.i + 1)} از {fa(run.qs.length)}</span>
              {run.timed && <span className={`clock ${left <= 60 ? 'low' : ''}`} aria-label="زمان باقی‌مانده">{fa(Math.floor(left / 60))}:{fa(String(left % 60).padStart(2, '0'))}</span>}
            </>
          ) : <h1 className="brand">قبولی</h1>}
        </div>
        {screen === 'question' && <Road run={run} />}
      </header>}

      <main className="shell" aria-live="polite">
        {screen === 'home' && <Home onStart={start} />}
        {screen === 'question' && <Question key={run.i} q={run.qs[run.i]} n={run.i + 1} picked={picked} onAnswer={answer} />}
        {screen === 'result' && <Result run={run} onHome={() => setRun(null)} onRetry={(wrong) => start('retry', shuffle(wrong))} />}
      </main>

      {screen === 'question' && picked != null && (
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

function Home({ onStart }) {
  const modes = [
    { mode: 'exam', code: 1010, title: 'آزمون کامل', sub: `${fa(EXAM.count)} سؤال، ${fa(EXAM.minutes)} دقیقه، مثل روز امتحان`, primary: true },
    { mode: 'signs', code: 3100, title: 'تمرین تابلوها', sub: 'بدون زمان، با توضیح شکل و رنگ هر تابلو' },
    { mode: 'rules', code: 1030, title: 'تمرین قوانین', sub: 'حق تقدم، سبقت، توقف و چراغ‌ها' },
  ];
  return (
    <section className="home">
      <div className="hero">
        <p className="name">قبولی</p>
        <Wheel />
        <h2>آیین‌نامه رو بفهم، حفظ نکن.</h2>
        <p className="lead">هر سؤال جدا میاد. جواب که دادی، با زبان ساده می‌گیم چرا درسته.</p>
      </div>
      <div className="modes">
        {modes.map((m) => (
          <button key={m.mode} className={`mode ${m.primary ? 'primary' : ''}`} onClick={() => onStart(m.mode)}>
            <div className="tile"><img src={byCode(m.code)} alt="" /></div>
            <div><b>{m.title}</b><span>{m.sub}</span></div>
            <md-ripple></md-ripple><md-focus-ring></md-focus-ring>
          </button>
        ))}
      </div>
      <p className="note">این برنامه رسمی نیست. تابلوها از استاندارد ملی ۱۴۸۱۵ و قوانین از آیین‌نامه راهنمایی و رانندگی گرفته شده‌اند.</p>
    </section>
  );
}

function Question({ q, n, picked, onAnswer }) {
  const answered = picked != null;
  const firstOpt = useRef(null), why = useRef(null);
  useEffect(() => { firstOpt.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (answered) why.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [answered]);

  const state = (i) => !answered ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
  const grid = q.kind === 'pick-image';

  return (
    <section className="q">
      <div className="q-top">
        <div className="cookie" aria-hidden="true"><svg viewBox="0 0 100 100"><path d={COOKIE} /></svg><span>{fa(n)}</span></div>
        <h2 className="q-text">{q.text}</h2>
      </div>
      {q.kind === 'pick-name' && <div className="plate"><img src={img(q.sign)} alt="تابلوی این سؤال" /></div>}
      <ul className={`opts ${grid ? 'grid' : ''}`} role="radiogroup" aria-label="گزینه‌ها">
        {q.opts.map((o, i) => (
          <li key={i}>
            <button ref={i === 0 ? firstOpt : null} className={`opt ${state(i)}`} disabled={answered}
              role="radio" aria-checked={picked === i} aria-label={grid ? `گزینه ${fa(i + 1)}` : undefined}
              onClick={() => onAnswer(i)}>
              <span className="key">{fa(i + 1)}</span>
              {grid ? <span className="tile"><img src={img(o)} alt="" /></span> : <span className="label">{q.kind === 'rule' ? o : o.name_fa}</span>}
              {state(i) === 'right' && <Svg d={Icon.check} className="mark" />}
              {state(i) === 'wrong' && <Svg d={Icon.close} className="mark" />}
              <md-ripple></md-ripple><md-focus-ring></md-focus-ring>
            </button>
          </li>
        ))}
      </ul>
      {answered && <div ref={why} style={{ scrollMarginTop: 96 }}><Why q={q} picked={picked} /></div>}
    </section>
  );
}

function Why({ q, picked }) {
  const ok = picked === q.answer;
  const head = (
    <h2><span className="badge"><Svg d={ok ? Icon.check : Icon.close} /></span>{ok ? 'آفرین، درسته' : 'اشکال نداره، با هم ببینیم چرا'}</h2>
  );
  if (q.kind === 'rule') {
    const [body, tip] = q.why.split(/\n?یادت بمونه:\s*/);
    return (
      <section className={`why ${ok ? '' : 'bad'}`}>
        {head}
        {!ok && <p className="answer">جواب درست: {q.opts[q.answer]}</p>}
        <p>{body}</p>
        {tip && <div className="takeaway"><Svg d={Icon.bulb} />{tip}</div>}
        <p className="src">ماده {fa(q.ref)} آیین‌نامه راهنمایی و رانندگی</p>
      </section>
    );
  }
  const s = q.sign, chosen = q.opts[picked];
  return (
    <section className={`why ${ok ? '' : 'bad'}`}>
      {head}
      <div className="pair">
        <div className="row"><span className="tile"><img src={img(s)} alt="" /></span><span>این تابلو یعنی <b>{s.name_fa}</b></span></div>
        {!ok && <div className="row"><span className="tile"><img src={img(chosen)} alt="" /></span><span>اونی که زدی یعنی <b>{chosen.name_fa}</b>. این دو تا رو کنار هم مقایسه کن.</span></div>}
      </div>
      <p>{ruleFor(s)}</p>
      <p className="src">استاندارد ملی ۱۴۸۱۵-۱، تابلوی {fa(s.code)}</p>
    </section>
  );
}

function Result({ run, onHome, onRetry }) {
  const wrong = run.qs.filter((q, i) => run.answers[i] !== q.answer);
  const right = run.qs.length - wrong.length;
  return (
    <section className="result">
      <h2>{wrong.length ? `${fa(right)} از ${fa(run.qs.length)} درست` : 'همه رو درست زدی'}</h2>
      <p className="lead">{wrong.length ? `${fa(wrong.length)} سؤال مونده که باید یه بار دیگه ببینی.` : 'حالا یه دور آزمون کامل بزن.'}</p>
      <Road run={run} now={false} />
      <div className="actions-col">
        {wrong.length > 0 && <md-filled-button onClick={() => onRetry(wrong)}>تمرین دوباره اشتباه‌ها</md-filled-button>}
        <md-filled-tonal-button onClick={onHome}>بازگشت به صفحه اول</md-filled-tonal-button>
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
