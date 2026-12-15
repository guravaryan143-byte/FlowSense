import { APPROACHES, APPROACH_NAME, VEHICLE_TYPES } from '../data/simulation';
import type { Approach, ApproachState, Counts, Light, VehicleType } from '../data/simulation';

const DIM: Record<VehicleType, { w: number; l: number }> = {
  car: { w: 14, l: 26 },
  twoWheeler: { w: 6, l: 14 },
  auto: { w: 13, l: 19 },
  bus: { w: 17, l: 48 },
};
const COLOR: Record<VehicleType, string> = { car: '#35C6F4', twoWheeler: '#B8C7D6', auto: '#F5B942', bus: '#48D6A0' };
const LIGHT_COLOR: Record<Light, string> = { red: '#FF626B', yellow: '#F5B942', green: '#48D6A0' };
const COLS = [-30, -10, 10, 30];
const GAP = 3;
const MAX_Q = 180;

// Local frame per approach: origin on the stop line, -y faces the junction, +y runs back along the queue.
const GEOM: Record<Approach, { x: number; y: number; rot: number; sx: number; sy: number; lx: number; ly: number }> = {
  N: { x: 440, y: 320, rot: 180, sx: 498, sy: 318, lx: 440, ly: 28 },
  E: { x: 480, y: 440, rot: -90, sx: 498, sy: 498, lx: 730, ly: 440 },
  S: { x: 360, y: 480, rot: 0, sx: 302, sy: 482, lx: 360, ly: 772 },
  W: { x: 320, y: 360, rot: 90, sx: 302, sy: 302, lx: 70, ly: 360 },
};

function Vehicle({ type }: { type: VehicleType }) {
  const { w, l } = DIM[type];
  return (
    <g>
      <rect x={-w / 2} y={-l / 2} width={w} height={l} rx={type === 'twoWheeler' ? 3 : 4} fill={COLOR[type]} opacity={0.92} />
      {type !== 'twoWheeler' && (
        <rect x={-w / 2 + 2} y={-l / 2 + 4} width={w - 4} height={type === 'bus' ? l - 14 : 7} rx={1.5} fill="#071426" opacity={0.55} />
      )}
      {type === 'twoWheeler' && <circle cx={0} cy={-1} r={2.2} fill="#071426" opacity={0.6} />}
      {type === 'auto' && <rect x={-w / 2} y={l / 2 - 6} width={w} height={2} fill="#071426" opacity={0.5} />}
    </g>
  );
}

interface Slot {
  key: string;
  type: VehicleType;
  x: number;
  y: number;
}

function layoutQueue(counts: Counts): Slot[] {
  const items: { type: VehicleType; r: number }[] = [];
  for (const v of VEHICLE_TYPES) for (let i = 0; i < counts[v]; i++) items.push({ type: v, r: (i + 0.5) / counts[v] });
  items.sort((a, b) => a.r - b.r);
  const offsets = COLS.map(() => 6);
  const used = COLS.map(() => 0);
  const slots: Slot[] = [];
  for (const it of items) {
    const len = DIM[it.type].l;
    let c = 0;
    for (let k = 1; k < COLS.length; k++) if (offsets[k] < offsets[c]) c = k;
    if (offsets[c] + len > MAX_Q) continue;
    slots.push({ key: `${c}-${used[c]}`, type: it.type, x: COLS[c], y: offsets[c] + len / 2 });
    offsets[c] += len + GAP;
    used[c] += 1;
  }
  return slots;
}

const STREAM: VehicleType[] = ['car', 'twoWheeler', 'auto', 'bus', 'car', 'twoWheeler'];

function Stream() {
  return (
    <>
      {STREAM.map((type, i) => {
        const x = COLS[i % COLS.length];
        return (
          <g key={i}>
            <animateMotion path={`M ${x} 0 L ${x} -540`} dur="5.4s" begin={`${-i * 0.9}s`} repeatCount="indefinite" />
            <Vehicle type={type} />
          </g>
        );
      })}
    </>
  );
}

function SignalHead({ x, y, light }: { x: number; y: number; light: Light }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-9} y={-24} width={18} height={48} rx={5} fill="#071426" stroke="#2A4666" />
      {(['red', 'yellow', 'green'] as Light[]).map((l, i) => (
        <circle
          key={l}
          cx={0}
          cy={-14 + i * 14}
          r={5}
          fill={LIGHT_COLOR[l]}
          opacity={light === l ? 1 : 0.16}
          style={light === l ? { filter: `drop-shadow(0 0 5px ${LIGHT_COLOR[l]})` } : undefined}
        />
      ))}
    </g>
  );
}

interface Props {
  states: Record<Approach, ApproachState>;
  lights: Record<Approach, Light>;
  selected: Approach;
  onSelect: (a: Approach) => void;
  centerTitle: string;
  centerSub: string;
}

export default function TrafficJunction({ states, lights, selected, onSelect, centerTitle, centerSub }: Props) {
  return (
    <svg viewBox="0 0 800 800" className="mx-auto h-auto w-full max-w-[760px]" role="group" aria-label="Four-way junction, simulated">
      <rect width={800} height={800} fill="#0B1D33" />
      <rect x={320} y={0} width={160} height={800} fill="#112B47" />
      <rect x={0} y={320} width={800} height={160} fill="#112B47" />
      {[
        [0, 0],
        [480, 0],
        [0, 480],
        [480, 480],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={320} height={320} fill="#0B1D33" stroke="#1B3A5C" />
      ))}
      <g stroke="#91A5BA" strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="10 12">
        <line x1={440} y1={0} x2={440} y2={320} />
        <line x1={360} y1={480} x2={360} y2={800} />
        <line x1={480} y1={440} x2={800} y2={440} />
        <line x1={0} y1={360} x2={320} y2={360} />
      </g>
      <g stroke="#F5B942" strokeOpacity={0.5} strokeWidth={1.5}>
        {[398, 402].map((v) => (
          <g key={v}>
            <line x1={v} y1={0} x2={v} y2={320} />
            <line x1={v} y1={480} x2={v} y2={800} />
            <line x1={0} y1={v} x2={320} y2={v} />
            <line x1={480} y1={v} x2={800} y2={v} />
          </g>
        ))}
      </g>
      <g stroke="#F4F8FC" strokeOpacity={0.35} strokeWidth={10} strokeDasharray="5 6">
        <line x1={320} y1={332} x2={480} y2={332} />
        <line x1={320} y1={468} x2={480} y2={468} />
        <line x1={332} y1={320} x2={332} y2={480} />
        <line x1={468} y1={320} x2={468} y2={480} />
      </g>
      <g stroke="#F4F8FC" strokeOpacity={0.85} strokeWidth={3}>
        <line x1={400} y1={320} x2={480} y2={320} />
        <line x1={480} y1={400} x2={480} y2={480} />
        <line x1={320} y1={480} x2={400} y2={480} />
        <line x1={320} y1={320} x2={320} y2={400} />
      </g>

      {APPROACHES.map((a) => {
        const g = GEOM[a];
        const s = states[a];
        const sel = a === selected;
        return (
          <g
            key={a}
            role="button"
            tabIndex={0}
            aria-pressed={sel}
            aria-label={`${APPROACH_NAME[a]} approach, ${s.pcu.toFixed(1)} PCU queue, ${s.level} congestion`}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelect(a)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(a);
              }
            }}
          >
            <g transform={`translate(${g.x} ${g.y}) rotate(${g.rot})`}>
              <rect x={-40} y={0} width={80} height={320} fill={sel ? 'rgba(53,198,244,0.07)' : 'transparent'} stroke={sel ? 'rgba(53,198,244,0.45)' : 'none'} />
              {layoutQueue(s.counts).map((sl) => (
                <g key={sl.key} style={{ transform: `translate(${sl.x}px, ${sl.y}px)`, transition: 'transform 250ms linear' }}>
                  <Vehicle type={sl.type} />
                </g>
              ))}
              {lights[a] !== 'red' && <Stream />}
            </g>
            <g transform={`translate(${g.lx} ${g.ly})`}>
              <rect x={-66} y={-20} width={132} height={40} rx={10} fill="#071426" fillOpacity={0.9} stroke={sel ? '#35C6F4' : '#2A4666'} />
              <text y={-4} textAnchor="middle" fontSize={12} fontWeight={600} fill="#F4F8FC">
                {APPROACH_NAME[a]}
              </text>
              <text y={12} textAnchor="middle" fontSize={11} fill="#35C6F4">
                {s.pcu.toFixed(1)} PCU · {s.vehicles} veh
              </text>
            </g>
          </g>
        );
      })}

      {APPROACHES.map((a) => (
        <SignalHead key={a} x={GEOM[a].sx} y={GEOM[a].sy} light={lights[a]} />
      ))}
      <circle cx={400} cy={400} r={46} fill="#071426" fillOpacity={0.92} stroke="rgba(53,198,244,0.5)" />
      <text x={400} y={396} textAnchor="middle" fontSize={13} fontWeight={600} fill="#F4F8FC">
        {centerTitle}
      </text>
      <text x={400} y={414} textAnchor="middle" fontSize={11} fill="#91A5BA">
        {centerSub}
      </text>
    </svg>
  );
}
