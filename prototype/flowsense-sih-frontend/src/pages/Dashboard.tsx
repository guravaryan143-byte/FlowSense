import { Activity, Car, Layers, Pause, Play, RotateCcw, ShieldAlert, ShieldCheck, Timer, TrendingUp } from 'lucide-react';
import MetricCard from '../components/MetricCard';
import TrafficJunction from '../components/TrafficJunction';
import { useTrafficSimulation } from '../hooks/useTrafficSimulation';
import {
  APPROACHES,
  APPROACH_NAME,
  CONFIG,
  LOST,
  PCU,
  VEHICLE_LABEL,
  VEHICLE_TYPES,
  trendOf,
  type Level,
  type Mode,
} from '../data/simulation';

const LEVEL_CLASS: Record<Level, string> = { Low: 'text-mint', Moderate: 'text-accent', High: 'text-warn', Severe: 'text-alert' };
const MODES: { id: Mode; label: string }[] = [
  { id: 'fixed', label: 'Fixed-Time Plan' },
  { id: 'advisory', label: 'FlowSense Advisory' },
];

export default function Dashboard() {
  const sim = useTrafficSimulation();
  const { states, plan, advisory, planQ, phase, lights, selected, mode } = sim;
  const sel = states[selected];
  const sum = (f: (a: (typeof APPROACHES)[number]) => number) => APPROACHES.reduce((s, a) => s + f(a), 0);
  const totalVeh = sum((a) => states[a].vehicles);
  const totalPcu = sum((a) => states[a].pcu);
  const avgCong = (sum((a) => states[a].congestion) / APPROACHES.length) * 100;
  const planTotal = sum((a) => planQ[a]) || 1;
  const advCycle = sum((a) => advisory[a]) + LOST;
  const trend = trendOf(sim.pcuSeries);
  const stageWord = { green: 'Green', yellow: 'Yellow', allRed: 'All red' }[phase.stage];
  const recommended = advisory[selected];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink sm:text-4xl">Traffic Operations Center</h1>
          <p className="mt-1 text-mute">AI-assisted junction intelligence and adaptive signal planning.</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-warn/40 bg-warn/10 px-3 py-1.5 text-xs font-medium text-warn">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-warn" />
          SIMULATED DEMO — NOT CONNECTED TO LIVE SIGNALS
        </div>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Signal plan" className="inline-flex rounded-lg border border-white/10 bg-night2 p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => sim.setMode(m.id)}
              className={`rounded-md px-4 py-2 text-sm transition-colors ${mode === m.id ? 'bg-accent font-semibold text-night' : 'text-mute hover:text-ink'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => sim.setRunning(!sim.running)} className="flex items-center gap-2 rounded-lg border border-white/10 bg-night2 px-3 py-2 text-sm text-ink hover:bg-elev">
            {sim.running ? <Pause size={15} /> : <Play size={15} />}
            {sim.running ? 'Pause' : 'Resume'}
          </button>
          <button type="button" onClick={sim.reset} className="flex items-center gap-2 rounded-lg border border-white/10 bg-night2 px-3 py-2 text-sm text-ink hover:bg-elev">
            <RotateCcw size={15} />
            Reset simulation
          </button>
        </div>
      </section>
      <p className="max-w-3xl text-sm text-mute">
        {plan.fellBack
          ? 'A safety check failed, so the existing fixed-time plan is shown instead of the advisory.'
          : mode === 'fixed'
            ? `The fixed-time plan splits the ${CONFIG.cycle - LOST} s of effective green equally, ${(CONFIG.cycle - LOST) / 4} s per approach, whatever the demand.`
            : 'FlowSense Advisory shares effective green in proportion to each approach’s PCU-weighted queue, then checks every safety constraint before recommending it.'}
      </p>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard icon={Car} label="Vehicles detected" value={totalVeh} note="Across four approaches, simulated counts" spark={sim.vehSeries} />
        <MetricCard icon={Layers} label="Total queue load" value={totalPcu} decimals={1} unit="PCU" note="Sum of Qi over all approaches" spark={sim.pcuSeries} color="#48D6A0" />
        <MetricCard icon={Activity} label="Avg approach congestion" value={avgCong} decimals={0} unit="%" note={`Illustrative index vs ${CONFIG.qRef} PCU reference`} spark={sim.pcuSeries} color="#F5B942" />
        <MetricCard icon={Timer} label="Current signal cycle" value={plan.cycle} unit="s" note={`${APPROACH_NAME[phase.active]} ${stageWord.toLowerCase()} · ${Math.ceil(phase.remaining)} s left`} />
        <MetricCard icon={TrendingUp} label="Forecast queue load" value={totalPcu} decimals={1} unit="PCU" note={`Persistence baseline · recent trend ${trend.toLowerCase()}`} spark={sim.pcuSeries} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="glass p-3 sm:p-5">
          <TrafficJunction states={states} lights={lights} selected={selected} onSelect={sim.setSelected} centerTitle={APPROACH_NAME[phase.active]} centerSub={`${stageWord} · ${Math.ceil(phase.remaining)} s`} />
          <p className="mt-3 text-xs text-mute">Simulated junction at 4× speed. Queues are drawn up to the lane length; the PCU label always reflects the full queue. Select an approach for details.</p>
        </div>

        <div className="glass space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">{APPROACH_NAME[selected]} approach</h2>
            <span className={`text-sm font-medium ${LEVEL_CLASS[sel.level]}`}>{sel.level} congestion</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['Vehicle count', `${sel.vehicles}`],
              ['PCU-weighted queue', `${sel.pcu.toFixed(1)} PCU`],
              ['Est. arrival rate', `${sel.arrivalPerMin.toFixed(1)} veh/min`],
              ['Congestion index', `${(sel.congestion * 100).toFixed(0)}%`],
              ['Fixed-time green', `${(CONFIG.cycle - LOST) / 4} s`],
              ['Recommended green', `${recommended} s`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-night2 p-3">
                <dt className="text-xs text-mute">{k}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-2 text-sm text-mute">Queue composition</h3>
            <ul className="space-y-1.5 text-sm">
              {VEHICLE_TYPES.map((v) => (
                <li key={v} className="flex justify-between">
                  <span>{VEHICLE_LABEL[v]}</span>
                  <span className="tabular-nums text-mute">
                    {sel.counts[v]} × {PCU[v]} = <span className="text-ink">{(sel.counts[v] * PCU[v]).toFixed(1)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="glass space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          {plan.checks.map((c) => (
            <span key={c.id} className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${c.pass ? 'border-mint/30 text-mint' : 'border-alert/40 text-alert'}`}>
              {c.pass ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
              {c.label}: {c.pass ? 'PASS' : 'FAIL'}
            </span>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-mute">
              <tr>
                <th className="py-2 pr-3 font-medium">Approach</th>
                <th className="py-2 pr-3 font-medium">Queue Q at planning</th>
                <th className="py-2 pr-3 font-medium">Demand share</th>
                <th className={`px-3 py-2 text-right font-medium ${mode === 'fixed' ? 'bg-accent/10 text-ink' : ''}`}>Fixed-time green</th>
                <th className={`px-3 py-2 text-right font-medium ${mode === 'advisory' ? 'bg-accent/10 text-ink' : ''}`}>FlowSense green</th>
              </tr>
            </thead>
            <tbody>
              {APPROACHES.map((a) => {
                const share = (planQ[a] / planTotal) * 100;
                return (
                  <tr key={a} onClick={() => sim.setSelected(a)} className={`cursor-pointer border-t border-white/5 ${a === selected ? 'bg-white/5' : ''}`}>
                    <td className="py-2.5 pr-3">{APPROACH_NAME[a]}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{planQ[a].toFixed(1)} PCU</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 rounded bg-night2">
                          <div className="h-full rounded bg-accent" style={{ width: `${share}%` }} />
                        </div>
                        <span className="tabular-nums text-mute">{share.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${mode === 'fixed' ? 'bg-accent/10' : ''}`}>{(CONFIG.cycle - LOST) / 4} s</td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${mode === 'advisory' ? 'bg-accent/10' : ''}`}>{advisory[a]} s</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="text-mute">
              <tr className="border-t border-white/10">
                <td className="py-2.5 pr-3" colSpan={3}>Cycle (green + {LOST} s lost time)</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{CONFIG.cycle} s</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{advCycle} s</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="space-y-1 rounded-lg bg-night2 p-4 font-mono text-sm text-ink">
          <div>Qi = Σk wk × nik</div>
          <div>gi = clip((C − L) × Pi / ΣPj, gmin, gmax)</div>
        </div>
        <p className="text-xs text-mute">
          Illustrative simulation assumptions, not calibrated field parameters: Pi = Qi, C = {CONFIG.cycle} s, L = {LOST} s, gmin = {CONFIG.gMin} s, gmax = {CONFIG.gMax} s, PCU weights from the advisory prototype. Greens are re-planned at the start of each cycle from a queue snapshot and rounded down to whole seconds. The prototype has not been validated on real traffic.
        </p>
      </section>
    </div>
  );
}
