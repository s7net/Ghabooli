import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
// Kenney Racing Pack sprites (CC0), see assets/kenney/LICENSE.txt
import carPng from './assets/kenney/car.png';
import treeLg from './assets/kenney/tree_large.png';
import treeSm from './assets/kenney/tree_small.png';
import rock1 from './assets/kenney/rock1.png';
import rock2 from './assets/kenney/rock2.png';
import rock3 from './assets/kenney/rock3.png';
const ROCKS = [rock1, rock2, rock3];
import { LANDMARKS, Landmark } from './landmarks.jsx';
import * as sound from './sound.js';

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
    <g className="rm-car" transform={`translate(${x} ${y}) rotate(${deg})`}>
      <ellipse cx="3" cy="5" rx="17" ry="30" fill="#00000038" filter="url(#rm-blur)" />
      <image href={carPng} x="-19" y="-33" width="38" height="66" />
    </g>
  );
}

function Tree({ x, y, r, big, rot }) {
  const sz = r * 2.3;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <circle cx={r * .3} cy={r * .4} r={r} fill="#00000022" />
      <image href={big ? treeLg : treeSm} x={-sz / 2} y={-sz / 2} width={sz} height={sz} />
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
    // landmarks go between two stops whose signs share a side, on the other side, scaled to the room left
    const signSide = (i) => (pts[i + 1].x < W / 2 ? 1 : -1), spots = [];
    for (let j = 0; j < L - 1; j++) {
      if (signSide(j) !== signSide(j + 1)) continue;
      const dir = -signSide(j), a = pts[j + 1], b = pts[j + 2], lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x);
      const room = dir > 0 ? W - hi - 30 : lo - 30;
      if (room >= 68) spots.push({ x: dir > 0 ? hi + 30 + room / 2 : lo - 30 - room / 2, y: (a.y + b.y) / 2 + 40, scale: Math.min(1, room / 116) });
    }
    const marks = LANDMARKS.map((m, k) => ({ ...m, ...spots[Math.floor((k + .5) * spots.length / LANDMARKS.length)] })).filter((m) => m.x != null);
    const free = (x, y, gap) => clear(x, y, gap) && marks.every((m) => (m.x - x) ** 2 + (m.y - 40 - y) ** 2 > (75 * m.scale) ** 2);
    for (let k = 0; k < L * 40; k++) {
      const x = R() * (W + 2 * X0) - X0, y = R() * H, r = 12 + R() * 16;
      if (free(x, y, 60 + r) && !(Math.abs(y - (H - BOTTOM)) < 40 && Math.abs(x - pts[0].x) < 80)) trees.push({ x, y, r, big: R() < .5, rot: R() * 360 });
    }
    const petals = ['#ff7aa8', '#ffffff', '#b07cff', '#ffa23a', '#ffd23f', '#ff5a5a'];
    for (let k = 0; k < L * 26; k++) {
      const x = R() * (W + 2 * X0) - X0, y = R() * H;
      if (free(x, y, 52)) flowers.push({ x, y, c: petals[(R() * petals.length) | 0], n: 3 + ((R() * 4) | 0) });
    }
    for (let k = 0; k < L / 1.5; k++) {
      const x = R() * (W + 2 * X0) - X0, y = R() * H, rx = 30 + R() * 26;
      if (free(x, y, 70 + rx)) ponds.push({ x, y, rx, ry: rx * (.55 + R() * .2) });
    }
    for (let k = 0; k < L * 8; k++) { const x = R() * (W + 2 * X0) - X0, y = R() * H; if (free(x, y, 50)) rocks.push({ x, y, r: 3 + R() * 5 }); }
    return { trees, flowers, ponds, rocks, marks };
  }, [L, H, pts]);

  // Car rests just before the next level; after a fresh pass it drives there from the old spot.
  const carTo = current - .45;
  const fresh = driveFrom === current - 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [carT, setCarT] = useState(fresh ? driveFrom - .45 : carTo);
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
    const from = driveFrom - .45;
    sound.engine(1800);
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
          {scenery.rocks.map((r, k) => <image key={k} href={ROCKS[k % 3]} x={r.x - r.r * 1.6} y={r.y - r.r * 1.3} width={r.r * 3.2} height={r.r * 2.6} />)}

          <path d={d} className="rm-shoulder" />
          <path d={d} className="rm-edge" />
          <path d={d} className="rm-asphalt" />
          <path d={d} className="rm-dash" />

          <g transform={`translate(${fin.x} ${fin.y}) rotate(${fin.deg})`}><rect x="-31" y="-9" width="62" height="18" fill="url(#rm-check)" /></g>

          {levels.map((lv, i) => lv.k === 0 && (() => {
            // topic name painted on the asphalt, sized to fit between the edge lines
            const p = roadAt(pts, i + .25), w = Math.min(100, lv.topic.base.length * 6.4 + 18);
            return <g key={`t${i}`} className="rm-topic" transform={`translate(${p.x} ${p.y})`}>
              <rect x={-w / 2} y="-11" width={w} height="22" rx="11" /><text y="4" textLength={lv.topic.base.length * 6.4 > 82 ? 82 : undefined} lengthAdjust="spacingAndGlyphs">{lv.topic.base}</text></g>;
          })())}

          {scenery.trees.map((t, k) => <Tree key={k} {...t} />)}
          {scenery.marks.map((m) => <Landmark key={m.name} {...m} />)}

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
