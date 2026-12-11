import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
// Kenney Racing Pack sprites (CC0), see assets/kenney/LICENSE.txt
import carPng from './assets/kenney/car.png';
import carBlue from './assets/kenney/scene_blue.png';
import carGreen from './assets/kenney/scene_green.png';
import carYellow from './assets/kenney/scene_yellow.png';
import { Ambulance } from './Scene.jsx';
const CAR_IMG = { red: carPng, blue: carBlue, green: carGreen, yellow: carYellow };
// each topic is its own region of the map, in turn
const REGIONS = [
  { id: 'meadow', name: 'چمنزار' },
  { id: 'autumn', name: 'پاییز', tint: '#e8902f', op: .32 },
  { id: 'desert', name: 'کویر', tint: '#ecd08a', op: .7 },
  { id: 'snow', name: 'برف', tint: '#ffffff', op: .72 },
];
import treeLg from './assets/kenney/tree_large.png';
import treeSm from './assets/kenney/tree_small.png';
import rock1 from './assets/kenney/rock1.png';
import rock2 from './assets/kenney/rock2.png';
import rock3 from './assets/kenney/rock3.png';
const ROCKS = [rock1, rock2, rock3];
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

function Car({ x, y, deg, id }) {
  return (
    <g className="rm-car" transform={`translate(${x} ${y}) rotate(${deg})`}>
      <ellipse cx="3" cy="5" rx="17" ry="30" fill="#00000038" filter="url(#rm-blur)" />
      {id === 'amb' ? <g transform="scale(1.3)"><Ambulance /></g> : <image href={CAR_IMG[id] || carPng} x="-19" y="-33" width="38" height="66" />}
    </g>
  );
}

function Tree({ x, y, r, big, rot, region }) {
  const sz = r * 2.3;
  return (
    <g className={`rm-plant ${region}`} transform={`translate(${x} ${y}) rotate(${rot})`}>
      <circle cx={r * .3} cy={r * .4} r={r} fill="#00000022" />
      <image href={big ? treeLg : treeSm} x={-sz / 2} y={-sz / 2} width={sz} height={sz} />
    </g>
  );
}

function Pond({ x, y, rx, ry, rot }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <ellipse rx={rx + 7} ry={ry + 6} fill="#cdbd8f" />
      <ellipse rx={rx + 3} ry={ry + 2} fill="#8f7f58" opacity=".35" />
      <ellipse rx={rx} ry={ry} fill="url(#rm-pond)" />
      <path d={`M${-rx * .45} ${-ry * .25} q${rx * .2} -5 ${rx * .4} 0 M${rx * .05} ${ry * .3} q${rx * .15} -4 ${rx * .3} 0`} stroke="#ffffffaa" strokeWidth="2" fill="none" strokeLinecap="round" />
      {[[.35, .2, 7], [.5, -.05, 5], [-.3, .35, 6]].map(([u, v, r], k) => (
        <g key={k} transform={`translate(${u * rx} ${v * ry}) rotate(${k * 120})`}>
          <path d={`M0 0 L${r} -2 A${r} ${r} 0 1 1 ${r} 2Z`} fill="#4f9a3c" stroke="#2e5f24" strokeWidth="1" />
          {k === 0 && <circle cx="-2" cy="-2" r="2.4" fill="#ff8fb8" />}
        </g>
      ))}
      {[-.85, -.75, .8].map((u, k) => <path key={k} d={`M${u * rx} ${ry * .6} l-2 -12 M${u * rx + 4} ${ry * .62} l1 -14 M${u * rx + 8} ${ry * .55} l3 -10`} stroke="#3f7a2f" strokeWidth="2" strokeLinecap="round" />)}
    </g>
  );
}

function Bush({ x, y, r, rot, region }) {
  return (
    <g className={`rm-plant ${region}`} transform={`translate(${x} ${y}) rotate(${rot})`}>
      <circle cx={r * .3} cy={r * .5} r={r * 1.1} fill="#00000022" />
      <circle cx={-r * .55} cy="0" r={r * .75} fill="#3f8a34" stroke="#2e5f24" strokeWidth="1.5" />
      <circle cx={r * .55} cy={r * .1} r={r * .7} fill="#3f8a34" stroke="#2e5f24" strokeWidth="1.5" />
      <circle cx="0" cy={-r * .3} r={r * .8} fill="#4f9f3f" stroke="#2e5f24" strokeWidth="1.5" />
      <circle cx={-r * .2} cy={-r * .5} r={r * .28} fill="#7cc35c" />
      <circle cx={r * .45} cy={r * .25} r="1.6" fill="#ff5a6a" /><circle cx={-r * .6} cy={r * .15} r="1.6" fill="#ff5a6a" />
    </g>
  );
}

function Fence({ pts }) {
  const line = pts.map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <g>
      <polyline points={line} fill="none" stroke="#00000026" strokeWidth="4" transform="translate(2 3)" />
      <polyline points={line} fill="none" stroke="#8a5a34" strokeWidth="3.4" strokeLinecap="round" />
      <polyline points={line} fill="none" stroke="#c48a55" strokeWidth="1.6" strokeLinecap="round" />
      {pts.map((p, k) => <rect key={k} x={p.x - 2.6} y={p.y - 2.6} width="5.2" height="5.2" rx="1" fill="#a86f40" stroke="#5c3a1f" strokeWidth="1.2" />)}
    </g>
  );
}

function Lamp({ x, y, deg, dir }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${deg}) scale(1.5)`}>
      <circle cx={-dir * 14} r="22" fill="url(#rm-glow)" className="rm-lamp-glow" />
      <line x1="0" y1="0" x2={-dir * 13} y2="0" stroke="#4a4f58" strokeWidth="3" strokeLinecap="round" />
      <circle r="4" fill="#5b616b" stroke="#23262c" strokeWidth="1.5" />
      <ellipse cx={-dir * 15} rx="5" ry="3.5" fill="#fff4b8" stroke="#23262c" strokeWidth="1.5" />
    </g>
  );
}

function Cloud({ x, y, s, dur, delay }) {
  const puffs = [[0, 0, 26], [24, 6, 20], [-24, 8, 19], [10, -14, 18], [-10, 14, 16]];
  return (
    <g className="rm-cloud" style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
      <g transform={`translate(${x + 60} ${y + 90}) scale(${s})`} opacity=".14">{puffs.map(([a, b, r], k) => <circle key={k} cx={a} cy={b} r={r} fill="#1f3a12" />)}</g>
      <g transform={`translate(${x} ${y}) scale(${s})`} opacity=".88">{puffs.map(([a, b, r], k) => <circle key={k} cx={a} cy={b} r={r} fill="#fff" />)}
        <circle cx="-6" cy="-6" r="14" fill="#ffffff" /><circle cx="14" cy="12" r="12" fill="#e8eef5" /></g>
    </g>
  );
}

function Birds({ x, y, dur, delay, flip }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <g className="rm-birds" style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
        {[[0, 0], [16, 10], [-14, 12]].map(([a, b], k) => (
          <g key={k} transform={`translate(${a} ${b})`}>
            <ellipse cx="3" cy="22" rx="6" ry="2" fill="#00000020" />
            <path className="rm-wing" d="M-8 -3 Q-4 -7 0 0 Q4 -7 8 -3" fill="none" stroke="#2b2f36" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${k * .15}s` }} />
          </g>
        ))}
      </g>
    </g>
  );
}

export default function RoadMap({ topics, progress, partial = {}, driveFrom, iconUrl, onPlay, onBack, car: carId = 'red' }) {
  const levels = useMemo(() => topics.flatMap((t) => t.levels.map((l, k) => ({ ...l, topic: t, k }))), [topics]);
  const L = levels.length;
  const current = Math.min(levels.findIndex((l) => !(progress[l.id] >= 1)) >>> 0, L);
  const H = BOTTOM + TOP + (L + 1) * SP;
  // pts[0] = start, pts[i+1] = level i, pts[L+1] = finish
  const pts = useMemo(() => Array.from({ length: L + 2 }, (_, i) => ({
    x: W / 2 + Math.sin(i * .85) * 92 + Math.sin(i * .31) * 30, y: H - BOTTOM - i * SP,
  })), [L, H]);
  const d = useMemo(() => roadPath(pts), [pts]);
  // a band of the map per topic, in that topic's region; edges overlap so regions blend
  const bands = useMemo(() => {
    let i = 0;
    return topics.map((t, k) => {
      const first = i, last = i + t.levels.length - 1; i = last + 1;
      const reg = REGIONS[k % REGIONS.length];
      return { reg, top: pts[last + 1].y - SP * .8, bottom: pts[first + 1].y + SP * .8 };
    });
  }, [topics, pts]);
  const regionAt = (y) => (bands.find((b) => y >= b.top + SP * .3 && y <= b.bottom - SP * .3) || bands.find((b) => y >= b.top && y <= b.bottom))?.reg.id || 'meadow';

  const scenery = useMemo(() => {
    const R = rand(11), samples = [], taken = [];
    for (let t = 0; t <= L + 1; t += .05) samples.push(roadAt(pts, t));
    const clear = (x, y, gap) => samples.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > gap * gap);
    // keeps big props (ponds, trees, bushes) from piling on each other
    const free = (x, y, gap, r) => clear(x, y, gap) && taken.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 > (o.r + r) ** 2);
    const take = (o, r) => (taken.push({ x: o.x, y: o.y, r }), o);
    const rx = () => R() * (W + 2 * X0) - X0;
    const nearStart = (x, y) => Math.abs(y - (H - BOTTOM)) < 40 && Math.abs(x - pts[0].x) < 80;

    // side of the road with no signs, between stops i and i+1 (0 if the signs are on both sides)
    const signSide = (i) => (pts[i + 1].x < W / 2 ? 1 : -1);
    const quiet = (i) => (i + 1 < L && signSide(i) === signSide(i + 1) ? -signSide(i) : 0);
    // a point `off` units beside the road at t, on screen side `dir` (+1 right, -1 left)
    const beside = (t, off, dir) => {
      const p = roadAt(pts, t), a = (p.deg * Math.PI) / 180, nx = Math.cos(a), ny = Math.sin(a), k = Math.sign(nx || 1) === dir ? 1 : -1;
      return { x: p.x + nx * off * k, y: p.y + ny * off * k, deg: p.deg };
    };
    const fences = [], lamps = [];
    for (let i = 0; i < L; i++) {
      const dir = quiet(i);
      if (!dir) continue;
      if (i % 2 === 0) lamps.push({ ...beside(i + 1.5, 47, dir), dir });
      else fences.push(Array.from({ length: 9 }, (_, j) => beside(i + 1.25 + j * .0625, 50, dir)));
    }

    const ponds = [], trees = [], bushes = [], flowers = [], rocks = [], patches = [], clouds = [], birds = [];
    for (let k = 0; k < L / 1.2; k++) {
      const x = rx(), y = R() * H, r = 30 + R() * 26;
      if (free(x, y, 70 + r, r)) ponds.push(take({ x, y, rx: r, ry: r * (.55 + R() * .2), rot: R() * 40 - 20 }, r));
    }
    for (let k = 0; k < L * 40; k++) {
      const x = rx(), y = R() * H, r = 12 + R() * 16;
      if (free(x, y, 60 + r, r * .8) && !nearStart(x, y)) trees.push(take({ x, y, r, big: R() < .5, rot: R() * 360 }, r * .8));
    }
    for (let k = 0; k < L * 14; k++) {
      const x = rx(), y = R() * H, r = 7 + R() * 5;
      if (free(x, y, 48 + r, r)) bushes.push(take({ x, y, r, rot: R() * 360 }, r));
    }
    const petals = ['#ff7aa8', '#ffffff', '#b07cff', '#ffa23a', '#ffd23f', '#ff5a5a'];
    for (let k = 0; k < L * 26; k++) {
      const x = rx(), y = R() * H;
      if (free(x, y, 50, 6)) flowers.push({ x, y, c: petals[(R() * petals.length) | 0], n: 2 + ((R() * 4) | 0) });
    }
    for (let k = 0; k < L * 8; k++) { const x = rx(), y = R() * H; if (free(x, y, 50, 6)) rocks.push({ x, y, r: 3 + R() * 5 }); }
    for (let k = 0; k < L * 5; k++) patches.push({ x: rx(), y: R() * H, rx: 50 + R() * 90, ry: 30 + R() * 50, rot: R() * 180, light: R() < .5 });
    for (let k = 0; k < L / 2.5; k++) clouds.push({ x: rx(), y: R() * H, s: .8 + R() * .7, dur: 50 + R() * 40, delay: -R() * 60 });
    for (let k = 0; k < L / 3; k++) birds.push({ x: rx(), y: R() * H, dur: 18 + R() * 14, delay: -R() * 30, flip: R() < .5 });
    return { trees, flowers, ponds, rocks, bushes, patches, fences, lamps, clouds, birds };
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
    sound.engine();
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
            <pattern id="rm-grass" width="120" height="120" patternUnits="userSpaceOnUse">
              <rect width="120" height="120" fill="#a9cf6a" />
              <circle cx="30" cy="34" r="22" fill="#b3d673" /><circle cx="92" cy="88" r="26" fill="#a0c662" /><circle cx="88" cy="20" r="12" fill="#b3d673" />
              <path d="M14 84l2-7 2 7 2-6 2 6M60 52l2-7 2 7 2-6 2 6M98 50l2-6 2 6 2-5 2 5M40 108l2-7 2 7 2-6 2 6M74 10l2-6 2 6 2-5 2 5" fill="none" stroke="#86b04c" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </pattern>
            <pattern id="rm-asph" width="22" height="22" patternUnits="userSpaceOnUse">
              <rect width="22" height="22" fill="#3b3f47" /><circle cx="4" cy="5" r="1.2" fill="#4a4f59" /><circle cx="15" cy="12" r="1" fill="#30333a" /><circle cx="9" cy="18" r="1.3" fill="#474c55" /><circle cx="19" cy="3" r=".9" fill="#30333a" />
            </pattern>
            <radialGradient id="rm-glow"><stop offset="0" stopColor="#fff3b0" stopOpacity=".75" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></radialGradient>
            {REGIONS.filter((g) => g.tint).map((g) => (
              <linearGradient key={g.id} id={`rm-band-${g.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={g.tint} stopOpacity="0" /><stop offset=".22" stopColor={g.tint} stopOpacity={g.op} />
                <stop offset=".78" stopColor={g.tint} stopOpacity={g.op} /><stop offset="1" stopColor={g.tint} stopOpacity="0" />
              </linearGradient>
            ))}
            <pattern id="rm-check" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#fff" /><rect width="6" height="6" fill="#23262c" /><rect x="6" y="6" width="6" height="6" fill="#23262c" /></pattern>
          </defs>

          <rect x={-pad} y="0" width={W + 2 * pad} height={H} fill="url(#rm-grass)" />
          {scenery.patches.map((p, k) => <ellipse key={k} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} transform={`rotate(${p.rot} ${p.x} ${p.y})`} fill={p.light ? '#bcdc7d' : '#93bb58'} opacity=".45" />)}

          {bands.map((b, k) => b.reg.tint && (
            <rect key={`b${k}`} x={-pad} y={b.top} width={W + 2 * pad} height={b.bottom - b.top} fill={`url(#rm-band-${b.reg.id})`} />
          ))}
          {scenery.ponds.map((p, k) => <Pond key={k} {...p} />)}
          {scenery.flowers.map((f, k) => (
            <g key={k}>{Array.from({ length: f.n }, (_, j) => {
              const cx = f.x + Math.cos(j * 2.2) * 7, cy = f.y + Math.sin(j * 2.2) * 7;
              return <g key={j}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={cx + Math.cos(a * Math.PI / 180) * 2.2} cy={cy + Math.sin(a * Math.PI / 180) * 2.2} r="1.8" fill={f.c} />)}<circle cx={cx} cy={cy} r="1.3" fill="#ffcf3a" /></g>;
            })}</g>
          ))}
          {scenery.rocks.map((r, k) => <image key={k} href={ROCKS[k % 3]} x={r.x - r.r * 1.6} y={r.y - r.r * 1.3} width={r.r * 3.2} height={r.r * 2.6} />)}

          <path d={d} className="rm-roadshadow" transform="translate(4 7)" />
          <path d={d} className="rm-shoulder-out" />
          <path d={d} className="rm-shoulder" />
          <path d={d} className="rm-edge" />
          <path d={d} className="rm-curb" />
          <path d={d} className="rm-asphalt" stroke="url(#rm-asph)" />
          <path d={d} className="rm-dash" />

          <g transform={`translate(${fin.x} ${fin.y}) rotate(${fin.deg})`}><rect x="-31" y="-9" width="62" height="18" fill="url(#rm-check)" /></g>

          {levels.map((lv, i) => lv.k === 0 && (() => {
            // topic name painted on the asphalt, sized to fit between the edge lines
            const p = roadAt(pts, i + .25), w = Math.min(100, lv.topic.base.length * 6.4 + 18);
            return <g key={`t${i}`} className="rm-topic" transform={`translate(${p.x} ${p.y})`}>
              <rect x={-w / 2} y="-11" width={w} height="22" rx="11" /><text y="4" textLength={lv.topic.base.length * 6.4 > 82 ? 82 : undefined} lengthAdjust="spacingAndGlyphs">{lv.topic.base}</text></g>;
          })())}

          {scenery.fences.map((f, k) => <Fence key={k} pts={f} />)}
          {scenery.bushes.map((b, k) => <Bush key={k} {...b} region={regionAt(b.y)} />)}
          {scenery.trees.map((t, k) => <Tree key={k} {...t} region={regionAt(t.y)} />)}
          {scenery.lamps.map((l, k) => <Lamp key={k} {...l} />)}

          {levels.map((lv, i) => {
            // sign goes on the roomier side of the road
            const p = pts[i + 1], side = p.x < W / 2 ? 1 : -1, sx = p.x + side * 78, lockedL = i > current, s = progress[lv.id] || 0;
            return (
              <g key={lv.id} className={`rm-stop ${lv.boss ? 'boss' : ''} ${lockedL ? 'locked' : ''} ${i === current ? 'now' : ''} ${i === sel ? 'sel' : ''} ${s ? 'done' : ''}`}
                role="button" tabIndex={0} aria-label={`مرحله ${fa(i + 1)}${lockedL ? '، قفل' : ''}`}
                onClick={() => pick(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(i)}>
                <line x1={p.x + side * 30} y1={p.y} x2={sx} y2={p.y + 18} className="rm-post" />
                <circle cx={p.x} cy={p.y} r="21" className="rm-pad" />
                <text x={p.x} y={p.y + 7} className="rm-num">{fa(i + 1)}</text>
                <g transform={`translate(${sx} ${p.y - 16})`}>
                  <rect x="-29" y="-29" width="58" height="58" rx="14" className="rm-plate" />
                  {lv.boss && <path className="rm-crown" d="M-14 -30 l-4 -14 9 7 9 -12 9 12 9 -7 -4 14Z" />}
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

          <Car {...car} id={carId} />
          <g className="rm-sky" aria-hidden="true">
            {scenery.clouds.map((c, k) => <Cloud key={k} {...c} />)}
            {scenery.birds.map((b, k) => <Birds key={k} {...b} />)}
          </g>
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
          <small>{l.boss ? 'امتحان آخر این موضوع' : `مرحله ${fa(sel + 1)}`}، {fa(l.items.length + (l.review?.length || 0))} سؤال</small>
          <b>{l.name}</b>
          <span className="r3-stars" aria-label={`${fa(st)} ستاره`}>{[0, 1, 2].map((k) => <i key={k} className={k < st ? 'on' : ''}>★</i>)}</span>
        </div>
        <md-icon-button aria-label="مرحله بعد" disabled={sel >= L - 1} onClick={() => pick(sel + 1)}>
          <svg viewBox="0 0 24 24"><path d="m14 18-6-6 6-6 1.4 1.4-4.6 4.6 4.6 4.6Z" /></svg>
        </md-icon-button>
        {locked
          ? <p className="r3-lock">اول مرحله {fa(current + 1)} رو رد کن تا این باز بشه.</p>
          : partial[l.id] ? (
            <div className="r3-actions">
              <md-filled-button onClick={() => onPlay(l)}>ادامه از سؤال {fa(partial[l.id].run.i + 1)} از {fa(partial[l.id].run.qs.length)}</md-filled-button>
              <md-outlined-button onClick={() => onPlay(l, true)}>از اول</md-outlined-button>
            </div>
          )
          : <md-filled-button onClick={() => onPlay(l)}>{st ? 'دوباره بازی کن' : 'شروع مرحله'}</md-filled-button>}
      </section>
    </div>
  );
}
