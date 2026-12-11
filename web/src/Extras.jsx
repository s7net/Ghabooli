// Screens that are not a run of questions: flashcards, sign library, readiness, licence card.
import { useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from './questions.js';
import { FULL, backup, due, readiness, restore, undo, undoInfo } from './progress.js';
import Scene, { Ambulance } from './Scene.jsx';
import carRed from './assets/kenney/car.png';
import carBlue from './assets/kenney/scene_blue.png';
import carGreen from './assets/kenney/scene_green.png';
import carYellow from './assets/kenney/scene_yellow.png';
import { ask } from './dialog.jsx';

const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const BACK = 'M10 6 8.6 7.4 13.2 12l-4.6 4.6L10 18l6-6Z'; // points right: "back" in RTL

function Top({ title, onBack, children }) {
  return (
    <header className="x-top">
      <md-icon-button aria-label="بازگشت" onClick={onBack}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={BACK} /></svg></md-icon-button>
      <h1>{title}</h1>
      {children}
    </header>
  );
}
const firstSentence = (t) => t.split(/(?<=[.؟!])\s+/)[0];

// ---------- flashcards: signs due for review first, then random ones ----------
const DECK = 20;
function deckOf(signs) {
  const dueCodes = new Set(due().signs);
  const first = signs.filter((s) => dueCodes.has(s.code));
  return [...shuffle(first), ...shuffle(signs.filter((s) => !dueCodes.has(s.code)))].slice(0, DECK);
}
export function Cards({ signs, img, explain, onBack, onReview }) {
  const [deck, setDeck] = useState(() => deckOf(signs));
  const [i, setI] = useState(0), [flip, setFlip] = useState(false), [known, setKnown] = useState(0);
  const s = deck[i], swipe = useRef(null);
  const mark = (ok) => { onReview(s, !ok); if (ok) setKnown((k) => k + 1); setFlip(false); setI(i + 1); };
  useEffect(() => {
    const onKey = (e) => {
      if (!s) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!flip) setFlip(true); }
      else if (flip && (e.key === 'ArrowLeft' || e.key === '1')) mark(true);
      else if (flip && (e.key === 'ArrowRight' || e.key === '2')) mark(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!s) return (
    <section className="x-page">
      <Top title="فلش‌کارت تابلوها" onBack={onBack} />
      <div className="x-done">
        <h2>{fa(known)} از {fa(deck.length)} رو بلد بودی</h2>
        <p>اونایی که بلد نبودی رفتن توی «مرور امروز» تا دوباره ببینیشون.</p>
        <md-filled-button onClick={() => { setDeck(deckOf(signs)); setI(0); setKnown(0); }}>یه دست دیگه</md-filled-button>
        <md-filled-tonal-button onClick={onBack}>بازگشت</md-filled-tonal-button>
      </div>
    </section>
  );
  return (
    <section className="x-page">
      <Top title="فلش‌کارت تابلوها" onBack={onBack}><span className="x-count">{fa(i + 1)} از {fa(deck.length)}</span></Top>
      <button className={`flash ${flip ? 'flipped' : ''}`} onClick={() => setFlip(true)}
        onPointerDown={(e) => { swipe.current = e.clientX; }}
        onPointerUp={(e) => { const dx = e.clientX - (swipe.current ?? e.clientX); if (flip && Math.abs(dx) > 70) mark(dx < 0); }} aria-label={flip ? s.name_fa : 'برگردوندن کارت'}>
        <div className="face front"><img src={img(s)} alt="" /><span>این تابلو یعنی چی؟ اول حدس بزن، بعد بزن روش.</span></div>
        <div className="face back"><img src={img(s)} alt="" /><b>{s.name_fa}</b><p>{firstSentence(explain(s))}</p></div>
      </button>
      {flip ? (
        <div className="x-row">
          <md-filled-tonal-button onClick={() => mark(false)}>بلد نبودم</md-filled-tonal-button>
          <md-filled-button onClick={() => mark(true)}>بلد بودم</md-filled-button>
        </div>
      ) : <p className="x-hint">صادق باش: «بلد نبودم» یعنی فردا دوباره می‌بینیش. روی گوشی می‌تونی کارت برگشته رو به چپ (بلد بودم) یا راست بکشی.</p>}
    </section>
  );
}

// ---------- library: every sign, searchable, with its explanation ----------
const norm = (t) => t.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').trim();
const CATS = ['همه', 'انتظامی', 'اخطاری', 'اخباری'];
export function Library({ signs, img, explain, onBack, first, seen = {}, dueSigns = [] }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState('همه'), [open, setOpen] = useState(() => signs.find((s) => s.code === first) || null);
  // runs before App's own address update on the first render, so only touch an address that is already ours
  useEffect(() => { if (location.pathname.startsWith('/signs')) history.replaceState(null, '', open ? `/signs/${open.code}` : '/signs'); }, [open]);
  const list = useMemo(() => {
    const n = norm(q);
    return signs.filter((s) => (cat === 'همه' || s.category === cat) && (!n || norm(s.name_fa).includes(n) || String(s.code).includes(n)));
  }, [signs, q, cat]);
  const close = useRef(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(null);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <section className="x-page">
      <Top title="کلکسیون تابلوها" onBack={onBack} />
      {(() => { const n = signs.filter((s) => seen[s.code]).length; return (
        <div className="collect">
          <p><b>{fa(n)} از {fa(signs.length)}</b> تابلو جمع کردی. هر تابلو اولین باری که درست جوابش رو بدی رنگی می‌شه؛ اونایی که «مرور» دارن رو یادت رفته.</p>
          <div className="bar-track"><i style={{ width: `${(n / signs.length) * 100}%` }} /></div>
        </div>); })()}
      <input className="x-search" type="search" placeholder="جستجو: ایست، سبقت، پارک…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="جستجوی تابلو" />
      <div className="x-chips" role="tablist">
        {CATS.map((c) => <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <p className="x-hint">{fa(list.length)} تابلو</p>
      <ul className="lib">
        {list.map((s) => (
          <li key={s.code} className={!seen[s.code] ? 'not-yet' : dueSigns.includes(s.code) ? 'fading' : ''}>
            <button onClick={() => setOpen(s)} aria-label={`${s.name_fa}${!seen[s.code] ? '، هنوز جمع نشده' : dueSigns.includes(s.code) ? '، نیاز به مرور' : ''}`}>
              <img src={img(s)} alt="" loading="lazy" /><span>{s.name_fa}</span>{dueSigns.includes(s.code) && seen[s.code] && <em>مرور</em>}
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="x-hint">تابلویی با این اسم پیدا نشد.</p>}
      {open && (
        <div className="x-sheet" role="dialog" aria-modal="true" aria-label={open.name_fa} onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="x-sheet-in">
            <md-icon-button ref={close} aria-label="بستن" onClick={() => setOpen(null)}><svg viewBox="0 0 24 24"><path d="M6.4 19 5 17.6 10.6 12 5 6.4 6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4Z" /></svg></md-icon-button>
            <img src={img(open)} alt="" />
            <h2>{open.name_fa}</h2>
            <small>تابلوی {open.category}، شماره {fa(open.code)} در استاندارد ملی ۱۴۸۱۵-۱</small>
            {explain(open).split(/\n+/).map((p, k) => <p key={k}>{p}</p>)}
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- readiness: accuracy by topic ----------
export function Ready({ topics, onBack, onStart, onTopic, onReset }) {
  const { score, rows } = readiness(topics);
  const pct = Math.round(score * 100);
  const msg = pct >= 85 ? 'آماده آزمون واقعی هستی.' : pct >= 60 ? 'داری خوب پیش می‌ری. موضوع‌های قرمز رو بیشتر تمرین کن.' : 'هنوز راه داری. از مسیر گواهی‌نامه ادامه بده.';
  const sorted = [...rows].sort((a, b) => (!a.total - !b.total) || a.acc - b.acc); // practised first, weakest on top
  return (
    <section className="x-page">
      <Top title="چقدر آماده‌ای؟" onBack={onBack} />
      <div className="ready-head">
        <div className="ring" style={{ '--p': pct }}><b>{fa(pct)}٪</b></div>
        <p>{msg}</p>
      </div>
      <ul className="ready-list">
        {sorted.map((r) => {
          const p = Math.round(r.acc * 100);
          return (
            <li key={r.name} className={!r.total ? 'none' : p >= 85 ? 'good' : p >= 60 ? 'mid' : 'low'}>
              <button onClick={() => onTopic(r.name)} aria-label={`تمرین ${r.name}`}>
                <div><b>{r.name}</b><span>{r.total ? `${fa(r.right)} از ${fa(r.total)} درست` : 'هنوز تمرین نکردی'}</span></div>
                <div className="bar-track"><i style={{ width: `${r.total ? p : 0}%` }} /></div>
                <small>تمرین</small>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="x-hint">روی هر موضوع بزن تا ۱۲ سؤال فقط از همون تمرین کنی. هر موضوع بعد از {fa(FULL)} جواب کامل حساب می‌شه. موضوع‌هایی که تمرین نکردی، درصد کل رو پایین میارن.</p>
      <div className="x-row">
        <md-filled-tonal-button onClick={() => onStart('quick')}>آزمون سریع</md-filled-tonal-button>
        <md-filled-button onClick={() => onStart('exam')}>آزمون کامل</md-filled-button>
      </div>
      <button className="x-danger" onClick={async () => (await ask('ستاره‌ها، مرور امروز، کلکسیون و آمار موضوع‌ها پاک می‌شن. تا بعدی می‌تونی از «پشتیبانی و بازیابی» برش گردونی.', { title: 'همه‌ی پیشرفتت پاک بشه؟', ok: 'پاک کن', cancel: 'نه', danger: true })) && onReset()}>پاک کردن همه‌ی پیشرفت</button>
    </section>
  );
}

// ---------- licence: a keepsake card for finishing the road ----------
const NAME_KEY = 'ghabooli.name';
function drawCard(cv, name) {
  const W = 1080, H = 680, x = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const round = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ffe066'); g.addColorStop(1, '#ffb300');
  round(0, 0, W, H, 48); x.fillStyle = g; x.fill();
  round(0, 0, W, 150, [48, 48, 0, 0]); x.fillStyle = '#23262c'; x.fill();
  x.direction = 'rtl'; x.textAlign = 'right';
  x.fillStyle = '#ffd23f'; x.font = '900 64px Vazirmatn'; x.fillText('گواهی‌نامه قبولی', W - 60, 96);
  x.fillStyle = '#ffffffb0'; x.font = '600 26px Vazirmatn'; x.fillText('کارت یادگاری، مدرک رسمی نیست', W - 60, 132);
  // the app logo (wheel with a tick) as the "photo"
  x.save(); x.translate(200, 400);
  x.fillStyle = '#fff8e1'; round(-130, -150, 260, 300, 28); x.fill();
  const disc = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); };
  disc(100, '#23262c');
  x.strokeStyle = '#3b3f48'; x.lineWidth = 13; x.setLineDash([8, 7]); x.beginPath(); x.arc(0, 0, 84, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
  disc(66, '#efe9da');
  x.strokeStyle = '#23262c'; x.lineWidth = 21; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(-31, 1); x.lineTo(-8, 24); x.lineTo(33, -19); x.stroke();
  x.restore();
  const row = (label, value, y) => {
    x.fillStyle = '#5c4a12'; x.font = '600 30px Vazirmatn'; x.fillText(label, W - 60, y);
    x.fillStyle = '#23262c'; x.font = '800 46px Vazirmatn'; x.fillText(value, W - 60, y + 56);
  };
  row('نام', name || 'راننده قبولی', 240);
  row('تاریخ', new Date().toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }), 380);
  row('مسیر', 'همه مراحل جاده با موفقیت', 520);
  x.fillStyle = '#23262c'; x.font = '800 28px Vazirmatn'; x.textAlign = 'left'; x.direction = 'rtl';
  x.fillText('قبولی، از همون بار اول.', 60, H - 40);
}
export function Licence({ left, onBack, onRoad }) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) || '');
  const cv = useRef(null);
  useEffect(() => {
    if (left > 0 || !cv.current) return;
    localStorage.setItem(NAME_KEY, name);
    document.fonts.load('800 46px Vazirmatn').then(() => cv.current && drawCard(cv.current, name.trim()));
  }, [name, left]);
  const save = async () => {
    const blob = await new Promise((r) => cv.current.toBlob(r, 'image/png'));
    const file = new File([blob], 'ghabooli-licence.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'گواهی‌نامه قبولی' }); return; } catch { /* closed: fall back to download */ } }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <section className="x-page">
      <Top title="گواهی‌نامه من" onBack={onBack} />
      {left > 0 ? (
        <div className="x-done">
          <h2>هنوز {fa(left)} مرحله مونده</h2>
          <p>وقتی همه مراحل مسیر گواهی‌نامه رو رد کنی، اینجا یه کارت گواهی‌نامه یادگاری با اسم خودت می‌گیری که می‌تونی ذخیره‌ش کنی یا برای دوستات بفرستی.</p>
          <md-filled-button onClick={onRoad}>برو به جاده</md-filled-button>
        </div>
      ) : (
        <>
          <label className="x-field">اسمت روی کارت<input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder="مثلاً سارا محمدی" /></label>
          <canvas ref={cv} className="licence-card" aria-label="کارت گواهی‌نامه یادگاری" />
          <p className="x-hint">این کارت فقط یادگاریه و جای گواهی‌نامه واقعی رو نمی‌گیره.</p>
          <div className="x-row"><md-filled-button onClick={save}>ذخیره یا اشتراک‌گذاری عکس</md-filled-button></div>
        </>
      )}
    </section>
  );
}

// ---------- right-of-way stages: four short rounds of drawn junctions ----------
export function Junction({ stages, best, signUrl, onPlay, onBack }) {
  return (
    <section className="x-page">
      <Top title="حق تقدم" onBack={onBack} />
      <p className="x-lead">هر مرحله چند موقعیت کوتاهه. از اول شروع کن تا قانون‌ها روی هم سوار بشن.</p>
      <ol className="stages">
        {stages.map((st, n) => {
          const b = best[n] || 0, next = n === stages.findIndex((_, k) => !best[k]);
          return (
            <li key={st.name}>
              <button className="stage" onClick={() => onPlay(n)}>
                <span className="stage-pic"><Scene scene={st.scenes[0]} label="" signUrl={signUrl} decorative /></span>
                <span className="stage-text">
                  <small>مرحله {fa(n + 1)}{next && <em className="next-tag">بعدی</em>}</small>
                  <strong>{st.name}</strong>
                  <span>{fa(st.scenes.length)} موقعیت</span>
                </span>
                <span className="stage-stars" aria-label={`${fa(b)} ستاره`}>{[0, 1, 2].map((k) => <i key={k} className={k < b ? 'on' : ''}>★</i>)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ---------- support and recovery: where progress lives, backups, undo, fixing a stuck app, questions ----------
const FAQ = [
  ['پیشرفتم کجا ذخیره می‌شه؟', 'فقط روی همین مرورگر و همین دستگاه. هیچ حسابی نمی‌سازیم و چیزی به سرور فرستاده نمی‌شه. اگه داده‌های مرورگر رو پاک کنی یا حالت ناشناس باشی، پیشرفت هم پاک می‌شه؛ برای همین گاهی پشتیبان بگیر.'],
  ['چطور پیشرفتم رو به گوشی دیگه ببرم؟', 'اینجا «فرستادن فایل پشتیبان» رو بزن و فایل رو برای خودت بفرست، مثلاً در تلگرام یا ایمیل. روی دستگاه دیگه فایل رو دانلود کن، همین صفحه رو باز کن و با «انتخاب فایل پشتیبان» بازش کن.'],
  ['«مرور امروز» چطور کار می‌کنه؟', 'سؤالی که غلط بزنی همون روز برمی‌گرده. هر بار درست بزنیش، دیرتر می‌بینیش: ۱، ۳، ۷ و ۱۴ روز بعد. بعد از اون یعنی یادش گرفتی.'],
  ['آزمون کامل چقدر شبیه آزمون واقعیه؟', '۳۰ سؤال در ۲۰ دقیقه، قبولی با حداقل ۲۶ جواب درست؛ اینها عددهایی‌اند که منابع آموزشی برای ۱۴۰۵ گزارش کردن. تا آخر آزمون درست و غلط نشون داده نمی‌شه و می‌تونی بین سؤال‌ها جابه‌جا بشی. بانک سؤال رسمی منتشر نشده، پس سؤال‌های ما از متن آیین‌نامه و تابلوهای استاندارد ساخته شدن.'],
  ['بدون اینترنت کار می‌کنه؟', 'بعد از اولین بار باز کردن، بله. تصویر تابلوهایی که هنوز ندیدی ممکنه بدون اینترنت نیان.'],
  ['اپ قفل کرده یا نسخه‌ی جدید نمیاد', 'دکمه‌ی «به‌روزرسانی کامل اپ» رو بزن. فایل‌های ذخیره‌شده‌ی اپ پاک و دوباره گرفته می‌شن؛ پیشرفتت دست نمی‌خوره.'],
];

export function Support({ onBack }) {
  const [msg, setMsg] = useState('');
  const [kept, setKept] = useState(null);
  const [undoAt, setUndoAt] = useState(undoInfo);
  const file = useRef(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setKept).catch(() => {}); }, []);
  const say = (t) => setMsg(t);
  const reloadHome = () => location.assign('/');

  // on phones the share sheet sends the file straight to a chat; elsewhere it downloads
  const saveFile = async () => {
    const name = `ghabooli-${new Date().toLocaleDateString('en-CA')}.json`;
    const blob = new Blob([JSON.stringify(backup())], { type: 'application/json' });
    const f = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f], title: 'پشتیبان قبولی' }); say('فایل پشتیبان فرستاده شد.'); return; }
      catch (e) { if (e.name === 'AbortError') return; } // closed the share sheet
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    a.click(); URL.revokeObjectURL(a.href);
    say(`فایل ${name} دانلود شد.`);
  };
  const loadFile = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { restore(JSON.parse(await f.text())); reloadHome(); }
    catch { say('این فایل پشتیبان قبولی نیست. فایلی رو انتخاب کن که از بخش «پشتیبان‌گیری» گرفتی.'); }
  };
  const doUndo = async () => {
    if (!(await ask('پیشرفت فعلی جای خودش رو به نسخه‌ی قبلی می‌ده.', { title: 'برگرده به قبل؟', ok: 'برگرد', cancel: 'نه' }))) return;
    try { undo(); reloadHome(); } catch { setUndoAt(null); say('نسخه‌ی قبلی قابل خوندن نبود.'); }
  };
  const keep = async () => {
    const ok = await navigator.storage?.persist?.().catch(() => false);
    setKept(!!ok);
    say(ok ? 'مرورگر قول داد داده‌های قبولی رو خودکار پاک نکنه.' : 'مرورگر اجازه نداد. اپ رو نصب کن یا گاهی پشتیبان بگیر.');
  };
  const refresh = async () => {
    say('در حال به‌روزرسانی…');
    try {
      for (const r of (await navigator.serviceWorker?.getRegistrations?.()) || []) await r.unregister();
      for (const k of (await caches?.keys?.()) || []) await caches.delete(k);
    } catch { /* nothing cached */ }
    location.reload();
  };

  return (
    <section className="x-page support">
      <Top title="پشتیبانی و بازیابی" onBack={onBack} />
      {msg && <p className="sup-msg" role="status">{msg}</p>}

      <div className="sup-card">
        <h2>پشتیبان‌گیری</h2>
        <p>پیشرفتت فقط روی همین دستگاهه. یک فایل کوچیک ازش بگیر و برای خودت بفرست تا هم امن بمونه، هم بتونی روی دستگاه دیگه ادامه بدی.</p>
        <div className="sup-row">
          <md-filled-button onClick={saveFile}>{navigator.canShare ? 'فرستادن فایل پشتیبان' : 'دانلود فایل پشتیبان'}</md-filled-button>
        </div>
      </div>

      <div className="sup-card">
        <h2>برگردوندن پیشرفت</h2>
        <p>فایلی که از بخش «پشتیبان‌گیری» گرفتی رو اینجا باز کن. اسمش با ghabooli شروع می‌شه.</p>
        <div className="sup-row">
          <md-filled-button onClick={() => file.current.click()}>انتخاب فایل پشتیبان</md-filled-button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={loadFile} />
        </div>
        <p className="sup-note">پیشرفت فعلی این دستگاه جایگزین می‌شه، ولی تا بعدی می‌تونی با «برگرد به قبل» پسش بگیری.</p>
      </div>

      <div className="sup-card">
        <h2>بازیابی</h2>
        {undoAt
          ? <><p>پیشرفتت از {new Date(undoAt).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })} نگه داشته شده؛ یعنی قبل از آخرین پاک کردن یا برگردوندن.</p>
            <md-filled-tonal-button onClick={doUndo}>برگرد به قبل</md-filled-tonal-button></>
          : <p>اگه پیشرفتت رو پاک کنی یا از پشتیبان برگردونی، نسخه‌ی قبلیش اینجا می‌مونه تا بتونی برگردی.</p>}
        <hr />
        <p>{kept ? 'مرورگر داده‌های قبولی رو دائمی نگه می‌داره.' : 'مرورگر ممکنه وقتی فضا کم باشه داده‌ها رو پاک کنه.'}</p>
        {kept === false && <md-filled-tonal-button onClick={keep}>نگه داشتن دائمی داده‌ها</md-filled-tonal-button>}
        <hr />
        <p>اپ گیر کرده یا تغییرات جدید رو نمی‌بینی؟</p>
        <md-filled-tonal-button onClick={refresh}>به‌روزرسانی کامل اپ</md-filled-tonal-button>
      </div>

      <div className="sup-card">
        <h2>پرسش‌های پرتکرار</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>)}
      </div>

      <div className="sup-card">
        <h2>تماس و گزارش اشکال</h2>
        <p>سؤالی غلط بود، توضیحی گنگ بود یا چیزی کار نمی‌کرد؟ در GitHub بنویس. گزارش‌ها عمومی‌ان، پس اطلاعات شخصی ننویس.</p>
        <a className="sup-link" href="https://github.com/s7net/Ghabooli/issues/new" target="_blank" rel="noopener">نوشتن گزارش در GitHub</a>
        <p className="sup-note">نسخه‌ی {__BUILD__.replace(/-/g, '/').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])}</p>
      </div>
    </section>
  );
}

// ---------- badges and cars ----------
const CAR_IMG = { red: carRed, blue: carBlue, green: carGreen, yellow: carYellow };
export function Rewards({ badges, cars, ctx, carOpen, car, onCar, signUrl, onBack }) {
  const [tab, setTab] = useState('badges'), [mine, setMine] = useState(car);
  const got = badges.filter((b) => b.got).length;
  return (
    <section className="x-page">
      <Top title="نشان‌ها و ماشین‌ها" onBack={onBack} />
      <div className="x-chips" role="tablist">
        <button role="tab" aria-selected={tab === 'badges'} className={tab === 'badges' ? 'on' : ''} onClick={() => setTab('badges')}>نشان‌ها ({fa(got)} از {fa(badges.length)})</button>
        <button role="tab" aria-selected={tab === 'cars'} className={tab === 'cars' ? 'on' : ''} onClick={() => setTab('cars')}>ماشین‌ها</button>
      </div>
      {tab === 'badges' ? (
        <ul className="badges">
          {badges.map((b) => (
            <li key={b.id} className={b.got ? 'got' : ''}>
              <span className="b-medal"><img src={signUrl(b.icon)} alt="" /></span>
              <b>{b.name}</b><small>{b.got ? 'گرفتی' : b.how}</small>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="x-hint">ستاره‌هات: {fa(ctx.stars)}. با ستاره‌های جاده و حق تقدم ماشین‌های تازه باز می‌شه.</p>
          <ul className="garage">
            {cars.map((c) => {
              const open = carOpen(c, ctx);
              return (
                <li key={c.id}>
                  <button className={`${mine === c.id ? 'mine' : ''} ${open ? '' : 'shut'}`} disabled={!open} aria-pressed={mine === c.id}
                    onClick={() => { onCar(c.id); setMine(c.id); }}>
                    <span className="g-car">{c.id === 'amb' ? <svg viewBox="-20 -30 40 60"><Ambulance /></svg> : <img src={CAR_IMG[c.id]} alt="" />}</span>
                    <b>{c.name}</b>
                    <small>{mine === c.id ? 'ماشین الانت' : open ? 'انتخاب' : c.hint || `${fa(c.need)} ستاره لازمه`}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
