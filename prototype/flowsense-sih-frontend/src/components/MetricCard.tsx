import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

function AnimatedNumber({ value, decimals }: { value: number; decimals: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: 0.6,
      ease: 'easeOut',
      onUpdate: (v) => {
        from.current = v;
        setShown(v);
      },
    });
    return () => controls.stop();
  }, [value]);
  return <>{shown.toFixed(decimals)}</>;
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const min = Math.min(...data);
  const span = Math.max(...data) - min || 1;
  const pts = data.map((d, i) => `${(i / (data.length - 1)) * 100},${26 - ((d - min) / span) * 22}`).join(' ');
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

interface Props {
  icon: LucideIcon;
  label: string;
  value: number;
  decimals?: number;
  unit?: string;
  note: string;
  spark?: number[];
  color?: string;
}

export default function MetricCard({ icon: Icon, label, value, decimals = 0, unit, note, spark, color = '#35C6F4' }: Props) {
  return (
    <div className="glass p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm text-mute">
          <Icon size={16} color={color} />
          {label}
        </span>
        <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-mute">Simulated</span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tabular-nums text-ink">
          <AnimatedNumber value={value} decimals={decimals} />
        </span>
        {unit && <span className="text-sm text-mute">{unit}</span>}
      </div>
      <div className="mt-2 h-7">{spark && <Sparkline data={spark} color={color} />}</div>
      <p className="mt-2 text-xs text-mute">{note}</p>
    </div>
  );
}
