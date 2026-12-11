// Iranian landmarks drawn flat with a dark outline, to match the Kenney sprites.
// Each drawing sits on its base at (0,0) and rises to about y = -95, within x = ±52.
const O = { stroke: '#23262c', strokeWidth: 2.5, strokeLinejoin: 'round' };
const sky = '#cfe9f5', stone = '#efe6d0', brick = '#d39a5f', turq = '#2fa3a8';

const Azadi = () => (
  <g {...O}>
    <path d="M-46 0 C-32 -30 -16 -62 -11 -92 L11 -92 C16 -62 32 -30 46 0Z" fill={stone} />
    <path d="M-25 0 C-23 -28 -9 -46 0 -52 C9 -46 23 -28 25 0Z" fill={sky} />
    <path d="M-7 -60 Q0 -70 7 -60 V-52 H-7Z" fill={turq} />
    <path d="M-5 -82 H5 V-74 H-5Z" fill={turq} />
    <rect x="-13" y="-98" width="26" height="6" rx="2" fill={stone} />
    <path d="M-30 -24 C-22 -44 -14 -62 -9 -88 M30 -24 C22 -44 14 -62 9 -88" fill="none" strokeWidth="1.5" />
  </g>
);

const Persepolis = () => (
  <g {...O}>
    <rect x="-52" y="-12" width="104" height="12" fill="#d9c49b" />
    {[[-38, 78, 1], [-19, 58, 0], [0, 84, 1], [19, 40, 0], [38, 72, 1]].map(([x, h, cap]) => (
      <g key={x}>
        <rect x={x - 4} y={-12 - h} width="8" height={h} fill={stone} />
        {cap && <path d={`M${x - 11} ${-12 - h} h22 l3 -6 h-5 l-2 4 h-14 l-2 -4 h-5Z`} fill={stone} />}
        {!cap && <path d={`M${x - 4} ${-12 - h} l3 -4 l3 3 l2 -2 v3`} fill="none" strokeWidth="1.8" />}
      </g>
    ))}
  </g>
);

const Cyrus = () => (
  <g {...O}>
    {[96, 82, 68, 56, 46, 38].map((w, k) => <rect key={w} x={-w / 2} y={-9 * (k + 1)} width={w} height="9" fill={stone} />)}
    <rect x="-15" y="-78" width="30" height="24" fill={stone} />
    <path d="M-19 -78 L0 -94 L19 -78Z" fill={stone} />
    <rect x="-4" y="-70" width="8" height="16" fill="#8a7a5c" />
  </g>
);

const SiOSe = () => (
  <g {...O}>
    <rect x="-54" y="-10" width="108" height="10" fill="#7cc6e6" />
    <path d="M-54 -36 H54 V-10 H-54Z" fill={brick} />
    {[-40, -24, -8, 8, 24, 40].map((x) => <path key={x} d={`M${x - 6} -10 V-20 Q${x} -28 ${x + 6} -20 V-10Z`} fill="#6b3f1f" />)}
    {[-44, -33, -22, -11, 0, 11, 22, 33, 44].map((x) => <path key={x} d={`M${x - 3} -26 V-31 Q${x} -35 ${x + 3} -31 V-26Z`} fill="#6b3f1f" strokeWidth="1.5" />)}
    <path d="M-54 -36 H54" strokeWidth="3" />
  </g>
);

const ImamMosque = () => (
  <g {...O}>
    <rect x="-46" y="-90" width="9" height="90" fill={turq} /><rect x="37" y="-90" width="9" height="90" fill={turq} />
    <path d="M-47 -90 h11 l-1 -6 h-9Z M36 -90 h11 l-1 -6 h-9Z" fill={stone} />
    <rect x="-26" y="-40" width="52" height="40" fill="#e8d6ae" />
    <path d="M-28 -40 C-28 -72 -10 -84 0 -88 C10 -84 28 -72 28 -40Z" fill={turq} />
    <path d="M-18 -50 Q0 -60 18 -50 M-22 -62 Q0 -74 22 -62" fill="none" stroke="#bfe7e4" strokeWidth="1.8" />
    <path d="M0 -88 V-97" />
    <path d="M-12 0 V-22 Q0 -34 12 -22 V0Z" fill={turq} />
  </g>
);

const Hafez = () => (
  <g {...O}>
    <rect x="-46" y="-10" width="92" height="10" fill={stone} />
    {[-34, -12, 12, 34].map((x) => <rect key={x} x={x - 3} y="-56" width="6" height="46" fill={stone} />)}
    <rect x="-44" y="-62" width="88" height="7" fill={stone} />
    <path d="M-42 -62 C-36 -80 -14 -84 0 -98 C14 -84 36 -80 42 -62Z" fill={turq} />
    <path d="M-30 -66 L0 -92 L30 -66 M-16 -63 L0 -84 L16 -63" fill="none" stroke="#bfe7e4" strokeWidth="1.6" />
    <rect x="-10" y="-26" width="20" height="16" rx="2" fill="#e0d4bb" />
  </g>
);

const Bam = () => (
  <g {...O}>
    <path d="M-54 0 Q-30 -26 0 -28 Q30 -26 54 0Z" fill="#c89a62" />
    <path d="M-40 -14 V-34 h6 v-4 h6 v4 h6 v-4 h6 v4 h6 v-4 h6 V-14Z" fill="#d7aa72" />
    <path d="M10 -18 V-38 h6 v-4 h6 v4 h6 v-4 h6 V-18Z" fill="#d7aa72" />
    <path d="M-12 -28 V-82 h5 v-5 h6 v5 h3 v-5 h6 v5 h4 V-28Z" fill="#d7aa72" />
    <rect x="-5" y="-70" width="5" height="9" fill="#6b4a2a" strokeWidth="1.5" />
  </g>
);

const Qabus = () => (
  <g {...O}>
    <path d="M-40 0 Q0 -22 40 0Z" fill="#8dbf5a" />
    <path d="M-12 -10 V-78 H12 V-10Z" fill="#b88457" />
    {[-6, 0, 6].map((x) => <path key={x} d={`M${x} -12 V-76`} fill="none" strokeWidth="1.4" />)}
    <path d="M-15 -78 L0 -100 L15 -78Z" fill="#9d6c42" />
  </g>
);

const ChoghaZanbil = () => (
  <g {...O}>
    {[[104, 0], [80, 1], [58, 2], [36, 3]].map(([w, k]) => <rect key={w} x={-w / 2} y={-20 * (k + 1)} width={w} height="20" fill={k % 2 ? '#c88f57' : brick} />)}
    <path d="M-6 0 V-60 H6 V0Z" fill="#b07a45" />
    {[-12, -24, -36, -48].map((y) => <path key={y} d={`M-6 ${y} H6`} strokeWidth="1.2" />)}
  </g>
);

export const LANDMARKS = [
  { name: 'برج آزادی', Draw: Azadi },
  { name: 'تخت جمشید', Draw: Persepolis },
  { name: 'آرامگاه کوروش', Draw: Cyrus },
  { name: 'سی‌وسه‌پل', Draw: SiOSe },
  { name: 'مسجد امام اصفهان', Draw: ImamMosque },
  { name: 'آرامگاه حافظ', Draw: Hafez },
  { name: 'ارگ بم', Draw: Bam },
  { name: 'گنبد قابوس', Draw: Qabus },
  { name: 'چغازنبیل', Draw: ChoghaZanbil },
];

export function Landmark({ x, y, scale = 1, name, Draw }) {
  return (
    <g className="rm-landmark" transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="4" cy="2" rx="56" ry="9" fill="#00000026" />
      <Draw />
      <g transform="translate(0 20)">
        <rect x={-name.length * 3.6 - 10} y="-11" width={name.length * 7.2 + 20} height="22" rx="11" fill="#fff" stroke="#23262c" strokeWidth="2" />
        <text y="4" className="rm-lm-name">{name}</text>
      </g>
    </g>
  );
}
