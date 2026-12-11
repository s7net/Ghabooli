// Top-down road scenes for right-of-way questions (300×300 units, centre 150,150).
// Layouts: cross (4-way), tee (3-way, no north arm), alley (3-way whose south arm is a narrow lane),
// round (roundabout), narrow (one-lane bridge), straight (a plain two-way street).
import red from './assets/kenney/scene_red.png';
import blue from './assets/kenney/scene_blue.png';
import green from './assets/kenney/scene_green.png';
import yellow from './assets/kenney/scene_yellow.png';
import walker from './assets/kenney/walker.png';

const CARS = { red, blue, green, yellow };
const TURN = { S: 0, W: 90, N: 180, E: 270 }; // every arm is the bottom arm, rotated about the centre
const APPROACH = { cross: 95, tee: 95, round: 122, narrow: 108 }; // how far down its arm a waiting car sits
// Paths for a car on the bottom arm (centre = 0,0; its lane is x = +25), by layout.
const PATHS = {
  straight: 'M25 62 V-40', left: 'M25 62 V20 Q25 -25 -40 -25', right: 'M25 62 V40 Q25 25 60 25',
  enter: 'M25 92 V74', bridge: 'M25 80 V64 Q25 50 0 42 V-60',
};
const rot = (x, y, deg) => { const a = (deg * Math.PI) / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };

export const Ambulance = () => (
  <g>
    <rect x="-14" y="-24" width="28" height="48" rx="7" fill="#fff" stroke="#23262c" strokeWidth="2.5" />
    <rect x="-10" y="-17" width="20" height="8" rx="2" fill="#9cc8e8" stroke="#23262c" strokeWidth="1.5" />
    <path d="M-3 0h6v4h4v6h-4v4h-6v-4h-4v-6h4Z" transform="translate(0 -1)" fill="#e2483d" />
    <rect className="sc-siren" x="-9" y="-6" width="8" height="4" rx="1.5" fill="#e2483d" /><rect className="sc-siren b" x="1" y="-6" width="8" height="4" rx="1.5" fill="#3d7be2" />
  </g>
);
function Vehicle({ c }) {
  if (c === 'amb') return <Ambulance />;
  if (c === 'bus') return (
    <g>
      <rect x="-16" y="-38" width="32" height="76" rx="6" fill="#ffc21a" stroke="#23262c" strokeWidth="2.5" />
      <rect x="-12" y="-32" width="24" height="9" rx="2" fill="#9cc8e8" stroke="#23262c" strokeWidth="1.5" />
      <path d="M-16 -6H16M-16 6H16" stroke="#23262c" strokeWidth="2" />
      <rect className="sc-siren" x="-14" y="30" width="6" height="5" rx="1" fill="#e2483d" /><rect className="sc-siren" x="8" y="30" width="6" height="5" rx="1" fill="#e2483d" />
    </g>
  );
  return <image href={CARS[c]} x="-14" y="-25" width="28" height="50" />;
}

function Light({ on }) {
  return (
    <g>
      <rect x="-9" y="-22" width="18" height="44" rx="6" fill="#23262c" />
      {['red', 'yellow', 'green'].map((k, i) => (
        <circle key={k} cy={-12 + i * 12} r="4.6" fill={on === k ? { red: '#ff4d3d', yellow: '#ffc21a', green: '#3ddc6b' }[k] : '#4a4f58'} />
      ))}
    </g>
  );
}

function Ground({ layout }) {
  const road = '#4a4f58';
  const patches = [[0, 0], [200, 0], [0, 200], [200, 200]].map(([x, y]) => <rect key={`${x}${y}`} x={x + 6} y={y + 6} width="88" height="88" rx="14" fill="#93bb58" />);
  if (layout === 'straight') return (
    <g>
      <rect x="88" y="0" width="124" height="300" fill="#cfc8b4" />
      <rect x="100" y="0" width="100" height="300" fill={road} />
      <path d="M150 0V300" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" />
    </g>
  );
  if (layout === 'narrow') return (
    <g>
      <rect y="108" width="300" height="84" fill="#5fb3d9" />
      <path d="M0 122q20 -6 40 0t40 0 M200 172q20 -6 40 0t40 0" stroke="#ffffff88" strokeWidth="2" fill="none" />
      <rect x="100" y="0" width="100" height="112" fill={road} /><rect x="100" y="188" width="100" height="112" fill={road} />
      <rect x="122" y="104" width="56" height="92" fill="#8a7a64" /><rect x="125" y="104" width="50" height="92" fill={road} />
      <path d="M122 104V196M178 104V196" stroke="#23262c" strokeWidth="3" />
      <path d="M150 0V100M150 200V300" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" />
    </g>
  );
  const tee = layout === 'tee' || layout === 'alley';
  return (
    <g>
      {tee ? <rect x="6" y="6" width="288" height="88" rx="14" fill="#93bb58" /> : patches.slice(0, 2)}
      {patches.slice(2)}
      {layout === 'alley'
        ? <><rect x="112" y="200" width="76" height="100" fill="#cfc8b4" /><rect x="120" y="190" width="60" height="110" fill={road} /></>
        : <rect x="100" y={tee ? 100 : 0} width="100" height={tee ? 200 : 300} fill={road} />}
      <rect x="0" y="100" width="300" height="100" fill={road} />
      <g stroke="#fff" strokeWidth="3" strokeDasharray="14 12">
        <path d={tee ? 'M0 150H300' : 'M150 0V100M150 200V300M0 150H100M200 150H300'} />
        {layout === 'cross' && null}
      </g>
      {layout === 'cross' && <path d="M150 200H200M100 100H150M100 150V200M200 100V150" stroke="#fff" strokeWidth="4" />}
      {layout === 'tee' && <path d="M150 200H200M150 200V300" stroke="#fff" strokeWidth="4" strokeDasharray="0" />}
      {layout === 'tee' && <path d="M150 210V300" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" />}
      {layout === 'alley' && <path d="M120 200H180" stroke="#fff" strokeWidth="4" strokeDasharray="8 6" />}
      {layout === 'round' && (
        <g>
          <circle cx="150" cy="150" r="96" fill={road} />
          <circle cx="150" cy="150" r="46" fill="#93bb58" stroke="#fff" strokeWidth="4" />
          <circle cx="150" cy="150" r="30" fill="#7fb04a" />
          {[45, 135, 225, 315].map((a) => (
            <path key={a} d="M-6 -4 L4 0 L-6 4" transform={`translate(150 150) rotate(${-a}) translate(71 0) rotate(-90)`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
          ))}
        </g>
      )}
    </g>
  );
}

export default function Scene({ scene, label, signUrl, decorative }) {
  const layout = scene.layout || 'cross', dy = APPROACH[layout] ?? 95;
  return (
    <svg className="scene" viewBox="0 0 300 300" {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}>
      <defs>
        <marker id="sc-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#ffd23f" /></marker>
      </defs>
      <rect width="300" height="300" fill="#a9cf6a" />
      <Ground layout={layout} />
      {layout === 'alley' && <text x="150" y="288" className="sc-label" textAnchor="middle">کوچه</text>}

      {(scene.crosswalks || []).map((z, k) => (
        <g key={k}>{Array.from({ length: Math.floor((z.dir === 'h' ? z.h : z.w) / 14) }, (_, j) => (
          z.dir === 'h' ? <rect key={j} x={z.x} y={z.y + j * 14} width={z.w} height="8" fill="#fff" opacity=".92" />
            : <rect key={j} x={z.x + j * 14} y={z.y} width="8" height={z.h} fill="#fff" opacity=".92" />
        ))}</g>
      ))}

      {scene.cars.map((car, k) => {
        const signal = car.sign || car.light;
        if (car.pos) { // placed directly (parked, inside a roundabout, following another car…)
          return (
            <g key={k}>
              {car.path && <path d={car.path} fill="none" stroke="#ffd23f" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" markerEnd="url(#sc-arrow)" />}
              <g transform={`translate(${car.pos.x} ${car.pos.y}) rotate(${car.pos.deg || 0})`}><ellipse cx="2" cy="4" rx="13" ry="22" fill="#00000030" /><Vehicle c={car.c} /></g>
            </g>
          );
        }
        const t = TURN[car.from], x0 = layout === 'alley' && car.from === 'S' ? 0 : 25;
        const path = car.go && (layout === 'alley' && car.from === 'S' ? car.go === 'right' ? 'M0 92 V50 Q0 25 60 25' : 'M0 92 V50 Q0 -25 -60 -25' : PATHS[car.go]);
        return (
          <g key={k} transform={`translate(150 150) rotate(${t})`}>
            {path && <path d={path} fill="none" stroke="#ffd23f" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" markerEnd="url(#sc-arrow)" opacity=".95" />}
            <g transform={`translate(${x0} ${dy})`}><ellipse cx="2" cy="4" rx="13" ry="22" fill="#00000030" /><Vehicle c={car.c} /></g>
            {signal && (
              <g transform={`translate(${x0 + 42} ${dy - 18}) rotate(${-t})`}>
                {car.sign ? <><circle r="17" fill="#fff" stroke="#23262c" strokeWidth="2" /><image href={signUrl(car.sign)} x="-14" y="-14" width="28" height="28" /></> : <Light on={car.light} />}
              </g>
            )}
          </g>
        );
      })}

      {(scene.walkers || []).map((w, k) => (
        <g key={k} transform={`translate(${w.x} ${w.y}) rotate(${w.deg || 0})`}><ellipse cx="1" cy="3" rx="12" ry="8" fill="#00000026" /><image href={walker} x="-13" y="-9" width="26" height="18" /></g>
      ))}
      {scene.cars.filter((c) => c.label).map((car, k) => {
        const [x, y] = car.pos ? [car.pos.x, car.pos.y] : rot(layout === 'alley' && car.from === 'S' ? 0 : 25, dy, TURN[car.from]).map((v) => v + 150);
        return <g key={`l${k}`} transform={`translate(${x} ${y - 44})`}><rect x={-car.label.length * 3.4 - 8} y="-10" width={car.label.length * 6.8 + 16} height="20" rx="10" fill="#23262c" /><text y="4" className="sc-label light" textAnchor="middle">{car.label}</text></g>;
      })}
    </svg>
  );
}
