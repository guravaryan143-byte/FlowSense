export type Approach = 'N' | 'E' | 'S' | 'W';
export type VehicleType = 'car' | 'twoWheeler' | 'auto' | 'bus';
export type Mode = 'fixed' | 'advisory';
export type Light = 'green' | 'yellow' | 'red';
export type Stage = 'green' | 'yellow' | 'allRed';
export type Level = 'Low' | 'Moderate' | 'High' | 'Severe';
export type Counts = Record<VehicleType, number>;

export const APPROACHES: Approach[] = ['N', 'E', 'S', 'W'];
export const APPROACH_NAME: Record<Approach, string> = { N: 'North', E: 'East', S: 'South', W: 'West' };
export const VEHICLE_TYPES: VehicleType[] = ['car', 'twoWheeler', 'auto', 'bus'];
export const VEHICLE_LABEL: Record<VehicleType, string> = {
  car: 'Car',
  twoWheeler: 'Two-wheeler',
  auto: 'Auto-rickshaw',
  bus: 'Bus',
};
// Illustrative PCU weights from the advisory prototype (not calibrated field values).
export const PCU: Record<VehicleType, number> = { car: 1, twoWheeler: 0.75, auto: 2, bus: 3.7 };

// Illustrative simulation assumptions, not calibrated field parameters.
export const CONFIG = {
  cycle: 120,
  yellow: 3,
  allRed: 2,
  clearanceRequired: 5,
  gMin: 10,
  gMax: 60,
  pedestrian: 12,
  maxCycle: 120,
  qRef: 60,
};
export const LOST = APPROACHES.length * (CONFIG.yellow + CONFIG.allRed);

export function mapApproaches<T>(f: (a: Approach) => T): Record<Approach, T> {
  return { N: f('N'), E: f('E'), S: f('S'), W: f('W') };
}

const BASE: Record<Approach, Counts> = {
  N: { car: 14, twoWheeler: 22, auto: 6, bus: 2 },
  E: { car: 9, twoWheeler: 14, auto: 4, bus: 1 },
  S: { car: 18, twoWheeler: 26, auto: 8, bus: 3 },
  W: { car: 6, twoWheeler: 10, auto: 3, bus: 1 },
};
const OFFSET: Record<Approach, number> = { N: 0, E: 1.7, S: 3.1, W: 4.6 };

// Deterministic simulated demand: t is simulation seconds.
export function countsAt(a: Approach, t: number): Counts {
  const k = 0.88 + 0.12 * Math.sin(t / 40 + OFFSET[a]);
  const out: Counts = { car: 0, twoWheeler: 0, auto: 0, bus: 0 };
  for (const v of VEHICLE_TYPES) out[v] = Math.max(0, Math.round(BASE[a][v] * k));
  return out;
}

export const totalCount = (c: Counts) => VEHICLE_TYPES.reduce((s, v) => s + c[v], 0);
// Qi = sum over k of wk * nik
export const pcuOf = (c: Counts) => VEHICLE_TYPES.reduce((s, v) => s + PCU[v] * c[v], 0);

export interface ApproachState {
  id: Approach;
  counts: Counts;
  vehicles: number;
  pcu: number;
  arrivalPerMin: number;
  congestion: number;
  level: Level;
}

export const levelOf = (i: number): Level => (i < 0.4 ? 'Low' : i < 0.7 ? 'Moderate' : i < 0.9 ? 'High' : 'Severe');

export function approachState(id: Approach, t: number): ApproachState {
  const counts = countsAt(id, t);
  const vehicles = totalCount(counts);
  const pcu = pcuOf(counts);
  const congestion = Math.min(1, pcu / CONFIG.qRef);
  return { id, counts, vehicles, pcu, arrivalPerMin: (vehicles * 60) / CONFIG.cycle, congestion, level: levelOf(congestion) };
}

export interface SafetyCheck {
  id: string;
  label: string;
  rule: string;
  measured: string;
  pass: boolean;
}

export interface Plan {
  requested: Mode;
  effective: Mode;
  fellBack: boolean;
  greens: Record<Approach, number>;
  cycle: number;
  checks: SafetyCheck[];
}

const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const AVAILABLE = CONFIG.cycle - LOST;
export const FIXED_GREENS = mapApproaches(() => AVAILABLE / APPROACHES.length);

// gi = clip((C - L) * Pi / sum(Pj), gmin, gmax), with Pi = Qi, rounded down to whole seconds.
export function advisoryGreens(q: Record<Approach, number>): Record<Approach, number> {
  const total = APPROACHES.reduce((s, a) => s + q[a], 0) || 1;
  return mapApproaches((a) => Math.floor(clip((AVAILABLE * q[a]) / total, CONFIG.gMin, CONFIG.gMax)));
}

export function safetyChecks(g: Record<Approach, number>): SafetyCheck[] {
  const gs = APPROACHES.map((a) => g[a]);
  const minG = Math.min(...gs);
  const cycle = gs.reduce((s, x) => s + x, 0) + LOST;
  const clearance = CONFIG.yellow + CONFIG.allRed;
  return [
    { id: 'min-green', label: 'Minimum green time', rule: `Every green ≥ ${CONFIG.gMin} s`, measured: `Shortest ${minG} s`, pass: minG >= CONFIG.gMin },
    { id: 'clearance', label: 'Yellow + all-red clearance', rule: `${CONFIG.yellow} s + ${CONFIG.allRed} s ≥ ${CONFIG.clearanceRequired} s`, measured: `${clearance} s`, pass: clearance >= CONFIG.clearanceRequired },
    { id: 'pedestrian', label: 'Pedestrian crossing time', rule: `Green + clearance ≥ ${CONFIG.pedestrian} s`, measured: `Shortest ${minG + clearance} s`, pass: minG + clearance >= CONFIG.pedestrian },
    { id: 'max-cycle', label: 'Maximum cycle duration', rule: `Cycle ≤ ${CONFIG.maxCycle} s`, measured: `${cycle} s`, pass: cycle <= CONFIG.maxCycle },
  ];
}

export function buildPlan(q: Record<Approach, number>, requested: Mode): Plan {
  const proposed = requested === 'advisory' ? advisoryGreens(q) : FIXED_GREENS;
  const checks = safetyChecks(proposed);
  const ok = checks.every((c) => c.pass);
  const greens = ok ? proposed : FIXED_GREENS;
  const cycle = APPROACHES.reduce((s, a) => s + greens[a], 0) + LOST;
  return { requested, effective: ok ? requested : 'fixed', fellBack: !ok, greens, cycle, checks };
}

export interface PhaseState {
  active: Approach;
  stage: Stage;
  remaining: number;
  cycle: number;
}

export function phaseAt(t: number, greens: Record<Approach, number>): PhaseState {
  const cycle = APPROACHES.reduce((s, a) => s + greens[a] + CONFIG.yellow + CONFIG.allRed, 0);
  let x = ((t % cycle) + cycle) % cycle;
  for (const a of APPROACHES) {
    if (x < greens[a]) return { active: a, stage: 'green', remaining: greens[a] - x, cycle };
    x -= greens[a];
    if (x < CONFIG.yellow) return { active: a, stage: 'yellow', remaining: CONFIG.yellow - x, cycle };
    x -= CONFIG.yellow;
    if (x < CONFIG.allRed) return { active: a, stage: 'allRed', remaining: CONFIG.allRed - x, cycle };
    x -= CONFIG.allRed;
  }
  return { active: 'N', stage: 'green', remaining: greens.N, cycle };
}

export const lightOf = (a: Approach, p: PhaseState): Light =>
  p.active === a && p.stage !== 'allRed' ? p.stage : 'red';

export const pcuTotalAt = (t: number) => APPROACHES.reduce((s, a) => s + pcuOf(countsAt(a, t)), 0);
export const vehiclesTotalAt = (t: number) => APPROACHES.reduce((s, a) => s + totalCount(countsAt(a, t)), 0);

export function seriesAt(t: number, n: number, step: number, f: (t: number) => number): number[] {
  return Array.from({ length: n }, (_, i) => f(t - (n - 1 - i) * step));
}

export function trendOf(series: number[]): 'Rising' | 'Falling' | 'Steady' {
  const d = series[series.length - 1] - series[series.length - 7];
  return d > 2 ? 'Rising' : d < -2 ? 'Falling' : 'Steady';
}
