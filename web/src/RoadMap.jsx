import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const W = 400, SP = 150, BOTTOM = 230, TOP = 330, X0 = 700, ROAD_PX = 500; // map units; the SVG scales to the screen width
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // same scenery every visit

// Point and heading on the smooth road through pts at fractional index t (Catmull-Rom as cubic Bézier).
function roadAt(pts, t) {
  const i = Math.min(Math.max(Math.floor(t), 0), pts.length - 2), u = Math.min(Math.max(t - i, 0), 1);
  const [a, b, c, d] = [pts[Math.max(i - 1, 0)], pts[i], pts[i + 1], pts[Math.min(i + 2, pts.length - 1)]];
  const c1 = { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 }, c2 = { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 };
  const m = 1 - u;
  const x = m * m * m * b.x + 3 * m * m * u * c1.x + 3 * m * u * u * c2.x + u * u * u * c.x;
  const y = m * m * m * b.y + 3 * m * m * u * c1.y + 3 * m * u * u * c2.y + u * u * u * c.y;
  const dx = 3 * m * m * (c1.x - b.x) + 6 * m * u * (c2.x - c1.x) + 3 * u * u * (c.x - c2.x);
  const dy = 3 * m * m * (c1.y - b.y) + 6 * m * u * (c2.y - c1.y) + 3 * u * u * (c.y - c2.y);
  return { x, y, deg: (Math.atan2(dx, -dy) * 180) / Math.PI };
}
function roadPath(pts) {
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, e] = [pts[Math.max(i - 1, 0)], pts[i], pts[i + 1], pts[Math.min(i + 2, pts.length - 1)]];
    d += ` C${b.x + (c.x - a.x) / 6},${b.y + (c.y - a.y) / 6} ${c.x - (e.x - b.x) / 6},${c.y - (e.y - b.y) / 6} ${c.x},${c.y}`;
  }
  return d;
}

function Car({ x, y, deg }) {
  return (
    <g className="rm-car" transform={`translate(${x} ${y}) rotate(${deg}) scale(1.25)`}>
      <ellipse cx="3" cy="6" rx="19" ry="33" fill="#00000040" filter="url(#rm-blur)" />
      {[[-18.5, -19], [14.5, -19], [-18.5, 11], [14.5, 11]].map(([wx, wy], k) => <rect key={k} x={wx} y={wy} width="4" height="11" rx="2" fill="#1b1b1f" />)}
      <rect x="-16" y="-31" width="32" height="62" rx="12" fill="url(#rm-paint)" />
      <path d="M-16 -18 Q0 -24 16 -18" fill="none" stroke="#00000022" strokeWidth="1.2" />
      <rect x="-3.2" y="-30" width="2.4" height="60" fill="#ffd23f" opacity=".9" />
      <rect x=".8" y="-30" width="2.4" height="60" fill="#ffd23f" opacity=".9" />
      <path d="M-13 -13 Q0 -17 13 -13 L11 -4 Q0 -6 -11 -4Z" fill="url(#rm-glass)" />
      <rect x="-11" y="-4" width="22" height="17" rx="5" fill="url(#rm-roof)" />
      <rect x="-3.2" y="-4" width="2.4" height="17" fill="#ffd23f" opacity=".9" />
      <rect x=".8" y="-4" width="2.4" height="17" fill="#ffd23f" opacity=".9" />
      <path d="M-11 15 Q0 13 11 15 L12 21 Q0 23 -12 21Z" fill="url(#rm-glass)" />
      <ellipse cx="-18" cy="-8" rx="3" ry="1.8" fill="#c9302a" />
      <ellipse cx="18" cy="-8" rx="3" ry="1.8" fill="#c9302a" />
      <ellipse cx="-9.5" cy="-29" rx="4" ry="2" fill="#fff6c8" />
      <ellipse cx="9.5" cy="-29" rx="4" ry="2" fill="#fff6c8" />
      <rect x="-13" y="28.5" width="6" height="2" rx="1" fill="#ff2d2d" />
      <rect x="7" y="28.5" width="6" height="2" rx="1" fill="#ff2d2d" />
      <path d="M-9 -12 L-4 -15" stroke="#ffffff99" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Tree({ x, y, r, c }) {
  return (
    <g>
      <circle cx={x + r * .35} cy={y + r * .45} r={r} fill="#00000026" />
      <circle cx={x} cy={y} r={r} fill={c[0]} />
      <circle cx={x - r * .25} cy={y - r * .25} r={r * .62} fill={c[1]} />
      <circle cx={x - r * .38} cy={y - r * .4} r={r * .25} fill={c[2]} />
    </g>
  );
}

export default function RoadMap({ topics, progress, driveFrom, iconUrl, onPlay, onBack }) {
  const levels = useMemo(() => topics.flatMap((t) => t.levels.map((l, k) => ({ ...l, topic: t, k }))), [topics]);
  const L = levels.length;
  const current = Math.min(levels.findIndex((l) => !(progress[l.id] >= 1)) >>> 0, L);
  const H = BOTTOM + TOP + (L + 1) * SP;
  // pts[0] = start, pts[i+1] = level i, pts[L+1] = finish
  const pts = useMemo(() => Array.from({ length: L + 2 }, (_, i) => ({
    x: W / 2 + Math.sin(i * .85) * 92 + Math.sin(i * .31) * 30, y: H - BOTTOM - i * SP,
  })), [L, H]);
  const d = useMemo(() => roadPath(pts), [pts]);

  const scenery = useMemo(() => {
    const R = rand(11), samples = [];
    for (let t = 0; t <= L + 1; t += .05) samples.push(roadAt(pts, t));
    const clear = (x, y, gap) => samples.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > gap * gap);
    const trees = [], flowers = [], ponds = [], rocks = [];
    const greens = [['#3f7a3a', '#4f8d3f', '#6aa64f'], ['#2f6b3a', '#3f7d45', '#5b9a5a'], ['#5d9a45', '#76ad4b', '#96c46a']];
    for (let k = 0; k < L * 40; k++) {
      const x = R() * (W + 2 * X0) - X0, y = R() * H, r = 12 + R() * 16;
      if (clear(x, y, 60 + r) && !(Math.abs(y - (H - BOTTOM)) < 40 && Math.abs(x - pts[0].x) < 80)) trees.push({ x, y, r, c: greens[(R() * 3) | 0] });
    }
    const petals = ['#ff7aa8', '#ffffff', '#b07cff', '#ffa23a', '#ffd23f', '#ff5a5a'];
    for (let k = 0; k < L * 26; k++) {
      const x = R() * (W + 2 * X0) - X0, y = R() * H;
      if (clear(x, y, 52)) flowers.push({ x, y, c: petals[(R() * petals.length) | 0], n: 3 + ((R() * 4) | 0) });
    }
    for (let k = 0; k < L / 1.5; k++) {
      const x = R() * (W + 2 * X0) - X0, y = R() * H, rx = 30 + R() * 26;
      if (clear(x, y, 70 + rx)) ponds.push({ x, y, rx, ry: rx * (.55 + R() * .2) });
    }
    for (let k = 0; k < L * 8; k++) { const x = R() * (W + 2 * X0) - X0, y = R() * H; if (clear(x, y, 50)) rocks.push({ x, y, r: 3 + R() * 5 }); }
    return { trees, flowers, ponds, rocks };
  }, [L, H, pts]);

  // Car rests just before the next level; after a fresh pass it drives there from the old spot.
  const carTo = current - .4;
  const fresh = driveFrom === current - 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [carT, setCarT] = useState(fresh ? driveFrom - .4 : carTo);
  const car = roadAt(pts, carT + 1);
  const [sel, setSel] = useState(Math.min(current, L - 1));
  const box = useRef(null), svg = useRef(null);
  const [pad, setPad] = useState(0); // extra map units shown left and right on wide screens
  const padRef = useRef(0);
  useLayoutEffect(() => {
    const fit = () => {
      const cw = box.current.clientWidth;
      padRef.current = Math.min(X0, Math.max(0, (cw * W / Math.min(cw, ROAD_PX) - W) / 2));
      setPad(padRef.current);
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  const scrollTo = (y, smooth) => {
    const el = box.current, s = el.clientWidth / (W + 2 * padRef.current);
    el.scrollTo({ top: y * s - el.clientHeight * .5, behavior: smooth ? 'smooth' : 'auto' });
  };
  useLayoutEffect(() => { scrollTo(roadAt(pts, carT + 1).y, false); }, [pad]); // eslint-disable-line react-hooks/exhaustive-deps -- re-centre once the width is known
  useEffect(() => {
    if (!fresh) return;
    let raf, t0;
    const from = driveFrom - .4;
    const step = (now) => {
      t0 ??= now;
      const k = Math.min((now - t0) / 1800, 1), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const t = from + (carTo - from) * e;
      setCarT(t);
      scrollTo(roadAt(pts, t + 1).y, false);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (i) => { setSel(i); scrollTo(pts[i + 1].y, true); };
  const l = levels[sel], st = progress[l.id] || 0, locked = sel > current;
  const fin = roadAt(pts, L + .55), lic = pts[L + 1];

  return (
    <div className="roadmap">
      <div className="rm-scroll" ref={box}>
        <svg ref={svg} className="rm-svg" viewBox={`${-pad} 0 ${W + 2 * pad} ${H}`} role="img" aria-label="نقشه مرحله‌ها">
          <defs>
            <linearGradient id="rm-paint" x1="0" x2="1"><stop offset="0" stopColor="#c9302a" /><stop offset=".35" stopColor="#ff5a4e" /><stop offset=".65" stopColor="#ff5a4e" /><stop offset="1" stopColor="#c9302a" /></linearGradient>
            <linearGradient id="rm-roof" x1="0" x2="1"><stop offset="0" stopColor="#d9362f" /><stop offset=".5" stopColor="#ff6b5f" /><stop offset="1" stopColor="#d9362f" /></linearGradient>
            <linearGradient id="rm-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5b7894" /><stop offset=".5" stopColor="#1d2b3a" /><stop offset="1" stopColor="#13202c" /></linearGradient>
            <radialGradient id="rm-pond"><stop offset=".6" stopColor="#5fb3d9" /><stop offset="1" stopColor="#3f8fbf" /></radialGradient>
            <filter id="rm-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
            <pattern id="rm-check" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#fff" /><rect width="6" height="6" fill="#23262c" /><rect x="6" y="6" width="6" height="6" fill="#23262c" /></pattern>
          </defs>

          {scenery.ponds.map((p, k) => (
            <g key={k}><ellipse cx={p.x} cy={p.y} rx={p.rx + 5} ry={p.ry + 5} fill="#d9c9a0" /><ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="url(#rm-pond)" />
              <path d={`M${p.x - p.rx * .4} ${p.y - p.ry * .2} q${p.rx * .2} -4 ${p.rx * .4} 0`} stroke="#ffffff99" strokeWidth="2" fill="none" strokeLinecap="round" /></g>
          ))}
          {scenery.flowers.map((f, k) => (
            <g key={k}>{Array.from({ length: f.n }, (_, j) => <circle key={j} cx={f.x + Math.cos(j * 2.2) * 6} cy={f.y + Math.sin(j * 2.2) * 6} r="2.6" fill={f.c} />)}</g>
          ))}
          {scenery.rocks.map((r, k) => <circle key={k} cx={r.x} cy={r.y} r={r.r} fill="#c4baa6" stroke="#a89e8a" strokeWidth="1" />)}

          <path d={d} className="rm-shoulder" />
          <path d={d} className="rm-edge" />
          <path d={d} className="rm-asphalt" />
          <path d={d} className="rm-dash" />

          <g transform={`translate(${fin.x} ${fin.y}) rotate(${fin.deg})`}><rect x="-31" y="-9" width="62" height="18" fill="url(#rm-check)" /></g>

          {levels.map((lv, i) => lv.k === 0 && i > 0 && (() => {
            const p = roadAt(pts, i + .2);
            return <g key={`t${i}`} className="rm-topic"><rect x={p.x - 78} y={p.y - 13} width="156" height="26" rx="13" /><text x={p.x} y={p.y + 5}>{lv.topic.name}</text></g>;
          })())}
          {(() => { const p = roadAt(pts, .2); return <g className="rm-topic"><rect x={p.x - 78} y={p.y - 13} width="156" height="26" rx="13" /><text x={p.x} y={p.y + 5}>{levels[0].topic.name}</text></g>; })()}

          {scenery.trees.map((t, k) => <Tree key={k} {...t} />)}

          {levels.map((lv, i) => {
            // sign goes on the roomier side of the road
            const p = pts[i + 1], side = p.x < W / 2 ? 1 : -1, sx = p.x + side * 78, lockedL = i > current, s = progress[lv.id] || 0;
            return (
              <g key={lv.id} className={`rm-stop ${lockedL ? 'locked' : ''} ${i === current ? 'now' : ''} ${i === sel ? 'sel' : ''} ${s ? 'done' : ''}`}
                role="button" tabIndex={0} aria-label={`مرحله ${fa(i + 1)}${lockedL ? '، قفل' : ''}`}
                onClick={() => pick(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(i)}>
                <line x1={p.x + side * 30} y1={p.y} x2={sx} y2={p.y + 18} className="rm-post" />
                <circle cx={p.x} cy={p.y} r="21" className="rm-pad" />
                <text x={p.x} y={p.y + 7} className="rm-num">{fa(i + 1)}</text>
                <g transform={`translate(${sx} ${p.y - 16})`}>
                  <rect x="-29" y="-29" width="58" height="58" rx="14" className="rm-plate" />
                  <image href={iconUrl(lv.icon)} x="-23" y="-23" width="46" height="46" opacity={lockedL ? .45 : 1} />
                  <text y="46" className="rm-name">{lv.name}</text>
                  {lockedL
                    ? <g transform="translate(0 62)"><circle r="10" className="rm-lockbg" /><rect x="-4.5" y="-1" width="9" height="7" rx="1.5" fill="#ffd23f" /><path d="M-2.8 -1 v-2.3 a2.8 2.8 0 0 1 5.6 0 v2.3" fill="none" stroke="#ffd23f" strokeWidth="1.8" /></g>
                    : <text y="68" className="rm-stars">{[0, 1, 2].map((k) => <tspan key={k} className={k < s ? 'on' : ''}>★</tspan>)}</text>}
                </g>
              </g>
            );
          })}

          <g transform={`translate(${lic.x} ${lic.y - 40})`} className="rm-licence">
            <rect x="-70" y="-44" width="140" height="88" rx="12" fill="#ffd23f" stroke="#23262c" strokeWidth="3" />
            <path d="M-70 -32 a12 12 0 0 1 12 -12 h116 a12 12 0 0 1 12 12 v6 h-140z" fill="#23262c" />
            <text y="-29" className="rm-lic-title">گواهی‌نامه رانندگی</text>
            <rect x="26" y="-14" width="34" height="44" rx="6" fill="#ffffffaa" />
            <circle cx="43" cy="1" r="8" fill="#23262c" /><rect x="31" y="12" width="24" height="14" rx="7" fill="#23262c" />
            {[0, 1, 2].map((k) => <rect key={k} x={-58 + (k % 2) * 14} y={-10 + k * 12} width={k % 2 ? 60 : 74} height="5" rx="2.5" fill="#23262c66" />)}
            <text x="-20" y="36" className="rm-lic-pass">قبولی!</text>
          </g>

          <Car {...car} />
        </svg>
      </div>

      <header className="r3-top">
        <md-icon-button aria-label="بازگشت" onClick={onBack}>
          <svg viewBox="0 0 24 24"><path d="M10 6 8.6 7.4 13.2 12l-4.6 4.6L10 18l6-6Z" /></svg>
        </md-icon-button>
        <b>مسیر گواهی‌نامه</b>
        <span className="r3-count">{fa(Math.min(current, L))} از {fa(L)}</span>
      </header>
      <section className="r3-card" aria-live="polite">
        <md-icon-button aria-label="مرحله قبل" disabled={sel === 0} onClick={() => pick(sel - 1)}>
          <svg viewBox="0 0 24 24"><path d="M10 6 8.6 7.4 13.2 12l-4.6 4.6L10 18l6-6Z" /></svg>
        </md-icon-button>
        <div className="r3-info">
          <small>مرحله {fa(sel + 1)}، {fa(l.items.length)} سؤال</small>
          <b>{l.name}</b>
          <span className="r3-stars" aria-label={`${fa(st)} ستاره`}>{[0, 1, 2].map((k) => <i key={k} className={k < st ? 'on' : ''}>★</i>)}</span>
        </div>
        <md-icon-button aria-label="مرحله بعد" disabled={sel >= L - 1} onClick={() => pick(sel + 1)}>
          <svg viewBox="0 0 24 24"><path d="m14 18-6-6 6-6 1.4 1.4-4.6 4.6 4.6 4.6Z" /></svg>
        </md-icon-button>
        {locked
          ? <p className="r3-lock">اول مرحله {fa(current + 1)} رو رد کن تا این باز بشه.</p>
          : <md-filled-button onClick={() => onPlay(l)}>{st ? 'دوباره بازی کن' : 'شروع مرحله'}</md-filled-button>}
      </section>
    </div>
  );
}
