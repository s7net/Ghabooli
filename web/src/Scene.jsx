// Top-down four-way junction for right-of-way questions.
import red from './assets/kenney/scene_red.png';
import blue from './assets/kenney/scene_blue.png';
import green from './assets/kenney/scene_green.png';
import yellow from './assets/kenney/scene_yellow.png';
import walker from './assets/kenney/walker.png';

const CARS = { red, blue, green, yellow };
const TURN = { S: 0, W: 90, N: 180, E: 270 }; // every arm is the bottom arm, rotated about the centre
// Paths drawn for a car on the bottom arm (centre = 0,0; its lane is x = +25).
const PATH = { straight: 'M25 62 V-40', left: 'M25 62 V20 Q25 -25 -40 -25', right: 'M25 62 V40 Q25 25 60 25' };

function Vehicle({ c }) {
  if (c === 'amb') return (
    <g>
      <rect x="-14" y="-24" width="28" height="48" rx="7" fill="#fff" stroke="#23262c" strokeWidth="2.5" />
      <rect x="-10" y="-17" width="20" height="8" rx="2" fill="#9cc8e8" stroke="#23262c" strokeWidth="1.5" />
      <path d="M-3 0h6v4h4v6h-4v4h-6v-4h-4v-6h4Z" transform="translate(0 -1)" fill="#e2483d" />
      <rect className="sc-siren" x="-9" y="-6" width="8" height="4" rx="1.5" fill="#e2483d" /><rect className="sc-siren b" x="1" y="-6" width="8" height="4" rx="1.5" fill="#3d7be2" />
    </g>
  );
  return <image href={CARS[c]} x="-14" y="-25" width="28" height="50" />;
}

export default function Scene({ scene, label, signUrl }) {
  return (
    <svg className="scene" viewBox="0 0 300 300" role="img" aria-label={label}>
      <defs>
        <marker id="sc-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#ffd23f" /></marker>
      </defs>
      <rect width="300" height="300" fill="#a9cf6a" />
      {[[0, 0], [200, 0], [0, 200], [200, 200]].map(([x, y]) => <rect key={`${x}${y}`} x={x + 6} y={y + 6} width="88" height="88" rx="14" fill="#93bb58" />)}
      <rect x="100" y="0" width="100" height="300" fill="#4a4f58" /><rect x="0" y="100" width="300" height="100" fill="#4a4f58" />
      <g stroke="#fff" strokeWidth="3" strokeDasharray="14 12">
        <path d="M150 0V100M150 200V300M0 150H100M200 150H300" />
      </g>
      <g stroke="#fff" strokeWidth="4"><path d="M150 200H200M100 100H150M100 150V200M200 100V150" /></g>

      <g transform="translate(150 150)">
        {scene.walker && (
          <g>
            {[0, 1, 2, 3, 4, 5, 6].map((k) => <rect key={k} x="58" y={-48 + k * 14} width="26" height="8" fill="#fff" opacity=".9" />)}
            <image href={walker} x="58" y="-4" width="26" height="18" transform="rotate(90 71 5)" />
          </g>
        )}
        {scene.cars.map((car, k) => (
          <g key={k} transform={`rotate(${TURN[car.from]})`}>
            <path d={PATH[car.go]} fill="none" stroke="#ffd23f" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" markerEnd="url(#sc-arrow)" opacity=".95" />
            <g transform="translate(25 95)"><ellipse cx="2" cy="4" rx="13" ry="22" fill="#00000030" /><Vehicle c={car.c} /></g>
            {car.sign && (
              <g transform={`translate(66 78) rotate(${-TURN[car.from]})`}>
                <circle r="17" fill="#fff" stroke="#23262c" strokeWidth="2" />
                <image href={signUrl(car.sign)} x="-14" y="-14" width="28" height="28" />
              </g>
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
