import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CONFIG,
  advisoryGreens,
  approachState,
  buildPlan,
  countsAt,
  lightOf,
  mapApproaches,
  pcuOf,
  pcuTotalAt,
  phaseAt,
  seriesAt,
  vehiclesTotalAt,
  type Approach,
  type Mode,
} from '../data/simulation';

const TICK_MS = 250; // one simulation second per tick = 4x real time

export function useTrafficSimulation() {
  const [t, setT] = useState(0);
  const [running, setRunning] = useState(true);
  const [mode, setMode] = useState<Mode>('advisory');
  const [selected, setSelected] = useState<Approach>('S');

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setT((x) => x + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  const reset = useCallback(() => {
    setT(0);
    setRunning(true);
    setMode('advisory');
    setSelected('S');
  }, []);

  const states = useMemo(() => mapApproaches((a) => approachState(a, t)), [t]);

  // Greens are re-planned once per cycle block from a queue snapshot, so the signal clock stays stable.
  const planT = Math.floor(t / CONFIG.cycle) * CONFIG.cycle;
  const planQ = useMemo(() => mapApproaches((a) => pcuOf(countsAt(a, planT))), [planT]);
  const advisory = useMemo(() => advisoryGreens(planQ), [planQ]);
  const plan = useMemo(() => buildPlan(planQ, mode), [planQ, mode]);
  const phase = phaseAt(t - planT, plan.greens);
  const lights = mapApproaches((a) => lightOf(a, phase));

  const vehSeries = useMemo(() => seriesAt(t, 30, 5, vehiclesTotalAt), [t]);
  const pcuSeries = useMemo(() => seriesAt(t, 30, 5, pcuTotalAt), [t]);

  return { t, running, setRunning, reset, mode, setMode, selected, setSelected, states, planQ, advisory, plan, phase, lights, vehSeries, pcuSeries };
}
