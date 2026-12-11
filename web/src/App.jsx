import { useEffect, useRef, useState } from 'react';
import allSigns from '../../data/signs/signs.json';
import rules from './rules.json';
import { ruleFor } from './signs-explain.js';
import { EXAM, buildSet, shuffle, usableSigns } from './questions.js';

const crops = import.meta.glob('../../data/signs/inso_crops/*.png', { eager: true, query: '?url', import: 'default' });
const img = (s) => crops[`../../data/signs/${s.image}`];
const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const signs = usableSigns(allSigns);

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

  const q = run && run.qs[run.i];
  const picked = run?.answers[run.i];
  const answer = (i) => picked == null && setRun((r) => ({ ...r, answers: Object.assign([...r.answers], { [r.i]: i }) }));
  const next = () => (run.i < run.qs.length - 1 ? setRun((r) => ({ ...r, i: r.i + 1 })) : setDone(true));

  useEffect(() => {
    if (!run || done) return;
    const onKey = (e) => {
      const k = '1234'.indexOf(e.key) + 1 || '۱۲۳۴'.indexOf(e.key) + 1;
      if (k && picked == null) answer(k - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  useEffect(() => { window.scrollTo({ top: 0 }); }, [run?.i]);

  const screen = !run ? 'home' : done ? 'result' : 'question';
  return (
    <>
      <header className="sheet-head">
        <div className="head-inner">
          <div className="head-title">
            <h1>آزمون آیین‌نامه راهنمایی و رانندگی</h1>
            <p>گواهینامه پایه سوم</p>
          </div>
          {screen === 'question' && (
            <div className="head-meta">
              <span className="pill">سؤال {fa(run.i + 1)} از {fa(run.qs.length)}</span>
              {run.timed && <span className={`pill ${left <= 60 ? 'low' : ''}`}>{fa(Math.floor(left / 60))}:{fa(String(left % 60).padStart(2, '0'))}</span>}
            </div>
          )}
        </div>
        {screen !== 'home' && <md-linear-progress value={done ? 1 : run.i / run.qs.length}></md-linear-progress>}
      </header>
      <main aria-live="polite">
        {screen === 'home' && <Home onStart={start} />}
        {screen === 'question' && <Question key={run.i} q={q} n={run.i + 1} picked={picked} onAnswer={answer} onNext={next} last={run.i === run.qs.length - 1} />}
        {screen === 'result' && <Result run={run} onHome={() => setRun(null)} onRetry={(wrong) => start('retry', shuffle(wrong))} />}
      </main>
    </>
  );
}

function Home({ onStart }) {
  return (
    <section className="card home">
      <h2>آماده‌ای؟</h2>
      <p>هر سؤال جدا نشون داده می‌شه. بعد از اینکه جواب دادی، توضیح می‌دیم <b>چرا</b> این جواب درسته.</p>
      <p>هدف اینه که منطق تابلوها و قانون‌ها رو بفهمی، نه اینکه جواب‌ها رو حفظ کنی.</p>
      <div className="modes">
        <md-filled-button onClick={() => onStart('exam')}>آزمون کامل: {fa(EXAM.count)} سؤال در {fa(EXAM.minutes)} دقیقه</md-filled-button>
        <md-outlined-button onClick={() => onStart('signs')}>تمرین تابلوها (بدون زمان)</md-outlined-button>
        <md-outlined-button onClick={() => onStart('rules')}>تمرین قوانین (بدون زمان)</md-outlined-button>
      </div>
    </section>
  );
}

function Question({ q, n, picked, onAnswer, onNext, last }) {
  const answered = picked != null;
  const firstOpt = useRef(null), nextBtn = useRef(null), why = useRef(null);
  useEffect(() => { firstOpt.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!answered) return;
    nextBtn.current?.focus();
    why.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [answered]);

  const state = (i) => !answered ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
  const isImg = q.kind === 'pick-image';

  return (
    <>
      <article className="card">
        <div className="q-head"><span className="q-num">{fa(n)}</span><h2 className="q-text">{q.text}</h2></div>
        <div className="q-body">
          <ul className={`opts ${isImg ? 'img' : ''}`} role="radiogroup" aria-label="گزینه‌ها">
            {q.opts.map((o, i) => (
              <li key={i}>
                <button ref={i === 0 ? firstOpt : null} className={`opt ${state(i)}`} disabled={answered}
                  role="radio" aria-checked={picked === i} aria-label={isImg ? `گزینه ${fa(i + 1)}` : undefined}
                  onClick={() => onAnswer(i)}>
                  <span className="n">{fa(i + 1)}{isImg ? '' : ' -'}</span>
                  {isImg ? <img src={img(o)} alt="" /> : <span>{q.kind === 'rule' ? o : o.name_fa}</span>}
                  {state(i) === 'right' && <span className="mark" aria-hidden="true">✓</span>}
                  {state(i) === 'wrong' && <span className="mark" aria-hidden="true">✗</span>}
                  <md-ripple></md-ripple><md-focus-ring></md-focus-ring>
                </button>
              </li>
            ))}
          </ul>
          {q.kind === 'pick-name' && <img className="q-sign" src={img(q.sign)} alt="تابلوی سؤال" />}
        </div>
      </article>
      {answered && <div ref={why}><Why q={q} picked={picked} /></div>}
      {answered && (
        <div className="actions">
          <md-filled-button ref={nextBtn} onClick={onNext}>{last ? 'دیدن نتیجه' : 'سؤال بعد'}</md-filled-button>
        </div>
      )}
    </>
  );
}

function Why({ q, picked }) {
  const ok = picked === q.answer;
  const head = ok ? 'آفرین، درسته!' : 'اشکال نداره، با هم ببینیم چرا:';
  if (q.kind === 'rule') {
    return (
      <section className={`why ${ok ? '' : 'bad'}`}>
        <h2>{head}</h2>
        {!ok && <p className="meaning">جواب درست: {q.opts[q.answer]}</p>}
        <p>{q.why}</p>
        <p className="src">منبع: ماده {fa(q.ref)} آیین‌نامه راهنمایی و رانندگی</p>
      </section>
    );
  }
  const s = q.sign, chosen = q.opts[picked];
  return (
    <section className={`why ${ok ? '' : 'bad'}`}>
      <h2>{head}</h2>
      <div className="compare"><img src={img(s)} alt="" /><span className="meaning">این تابلو یعنی «{s.name_fa}».</span></div>
      {!ok && (
        <div className="compare"><img src={img(chosen)} alt="" />
          <span>گزینه‌ای که انتخاب کردی یعنی «{chosen.name_fa}». تفاوت این دو تابلو رو با هم مقایسه کن.</span></div>
      )}
      <p>{ruleFor(s)}</p>
      <p className="src">منبع: استاندارد ملی ۱۴۸۱۵-۱، تابلوی شماره {fa(s.code)}</p>
    </section>
  );
}

function Result({ run, onHome, onRetry }) {
  const wrong = run.qs.filter((q, i) => run.answers[i] !== q.answer);
  return (
    <section className="card home">
      <h2>نتیجه</h2>
      <div className="score">{fa(run.qs.length - wrong.length)} از {fa(run.qs.length)}</div>
      <p>{wrong.length ? `${fa(wrong.length)} سؤال رو اشتباه زدی یا جواب ندادی. یه بار دیگه همون‌ها رو تمرین کن.` : 'همه رو درست زدی!'}</p>
      <div className="modes">
        {wrong.length > 0 && <md-filled-button onClick={() => onRetry(wrong)}>تمرین دوباره اشتباه‌ها</md-filled-button>}
        <md-outlined-button onClick={onHome}>بازگشت به صفحه اول</md-outlined-button>
      </div>
      {wrong.length > 0 && (
        <div className="review">
          {wrong.map((q, i) => (
            <div className="item" key={i}>
              {q.sign && <img src={img(q.sign)} alt="" />}
              <div>{q.text}<small>{q.kind === 'rule' ? q.opts[q.answer] : q.sign.name_fa}</small></div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
