import { useEffect, useRef } from 'react';
import { GOALS, MACROS, type Macro } from './goals';
import type { Totals } from './meals';
import { calm } from './motion';

/** Counts up or down to the new number, at the same pace as the bar. */
function Count({ value, unit }: { value: number; unit: string }) {
  const el = useRef<HTMLSpanElement>(null), shown = useRef(value);
  useEffect(() => {
    const from = shown.current, start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = calm() ? 1 : Math.min(Math.max((now - start) / 900, 0), 1);
      shown.current = from + (value - from) * (1 - (1 - t) ** 4);
      el.current!.textContent = `${Math.round(shown.current)}${unit}`;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick(start);
    if (from !== value) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, unit]);
  return <span className="number" ref={el} />;
}

function Bar({ macro, label, unit, value }: { macro: Macro; label: string; unit: string; value: number }) {
  const goal = GOALS[macro];
  return (
    <div role="img" aria-label={`${label}: ${value}${unit} of ${goal}${unit}`} className={`bar ${macro}`}>
      <div className="row"><span className="label">{label}</span><Count value={value} unit={unit} /></div>
      <div className="track"><div className="glow" /><div className="fill" style={{ transform: `translateX(${(Math.min(value / goal, 1) - 1) * 100}%)` }} /></div>
    </div>
  );
}

export function Bars({ totals, waiting = false }: { totals: Totals; waiting?: boolean }) {
  return <div className={`bars ${waiting ? 'waiting' : ''}`}>{MACROS.map(m => <Bar key={m.key} macro={m.key} label={m.label} unit={m.unit} value={totals[m.key]} />)}</div>;
}
