import { memo, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Bars } from './Bars';
import { MACROS } from './goals';
import { dayKey, removeMeal, sum, useMeals, type Meal } from './meals';
import { calm } from './motion';
import { Photo } from './Photo';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Every month from now back to the first meal, newest first. */
function monthsSince(first: string | undefined) {
  const now = new Date(), out: { key: string; year: number; month: number }[] = [];
  const [y, m] = (first ?? dayKey(now)).split('-').map(Number);
  for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d >= new Date(y!, m! - 1, 1); d.setMonth(d.getMonth() - 1))
    out.push({ key: dayKey(d).slice(0, 7), year: d.getFullYear(), month: d.getMonth() });
  return out;
}

const Cell = memo(function Cell({ day, id, count, today, onPick }: { day: string; id?: string; count: number; today: boolean; onPick: (d: string) => void }) {
  return (
    <button className={`cell ${today ? 'today' : ''} ${id ? 'has' : ''}`} disabled={!id} onClick={() => onPick(day)} aria-label={`${day}, ${count} photo${count === 1 ? '' : 's'}`}>
      {id && <Photo id={id} small />}
      <span>{Number(day.slice(8))}</span>
    </button>
  );
});

export function Calendar({ today, onPick }: { today: string; onPick: (day: string) => void }) {
  const meals = useMeals();
  const { byDay, months } = useMemo(() => {
    const byDay = new Map<string, { id: string; count: number }>();
    for (const m of meals) byDay.set(m.day, { id: m.id, count: (byDay.get(m.day)?.count ?? 0) + 1 });
    return { byDay, months: monthsSince(meals[0]?.day) };
  }, [meals, today]);
  return (
    <div className="calendar">
      {months.map(({ key, year, month }) => (
        <section className="month" key={key}>
          <h2>{new Date(year, month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <div className="grid">
            {WEEK.map((w, i) => <span className="week" key={i} aria-hidden>{w}</span>)}
            {Array.from({ length: new Date(year, month, 1).getDay() }, (_, i) => <span key={`gap${i}`} />)}
            {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
              const day = `${key}-${String(i + 1).padStart(2, '0')}`, has = byDay.get(day);
              return <Cell key={day} day={day} id={has?.id} count={has?.count ?? 0} today={day === today} onPick={onPick} />;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function MealCard({ meal }: { meal: Meal }) {
  const card = useRef<HTMLElement>(null), leaving = useRef(false);
  async function remove() {
    if (leaving.current) return;
    leaving.current = true;
    navigator.vibrate?.(15);
    const el = card.current!, rest: Element[] = [];
    if (!calm()) await el.animate({ opacity: 0, transform: 'scale(0.96)' }, { duration: 150, easing: 'ease-out', fill: 'forwards' }).finished;
    for (let next = el.nextElementSibling; next; next = next.nextElementSibling) rest.push(next);
    const before = rest.map(r => r.getBoundingClientRect().top);
    flushSync(() => { removeMeal(meal.id).catch(() => { /* it comes back next time, and can be deleted again */ }); });
    // The cards below glide up into the gap.
    if (!calm()) rest.forEach((r, i) => r.animate({ transform: [`translateY(${before[i]! - r.getBoundingClientRect().top}px)`, 'none'] }, { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }));
  }
  return (
    <article className="meal" ref={card}>
      <div className="frame"><Photo id={meal.id} /></div>
      <div className="mealText">
        <div className="between">
          <h3>{meal.done ? meal.items.map(i => i.name).join(', ') : 'Waiting to be counted'}</h3>
          <span className="dim">{new Date(meal.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
        </div>
        <div className="between">
          <span className="dim">{MACROS.map(m => m.key === 'calories' ? `${meal.calories} cal` : `${meal[m.key]}g ${m.label.toLowerCase()}`).join('  ·  ')}</span>
          <button className="remove" onClick={remove}>Delete</button>
        </div>
      </div>
    </article>
  );
}

export function Day({ day }: { day: string }) {
  const all = useMeals(), meals = useMemo(() => all.filter(m => m.day === day), [all, day]);
  return <div className="dayScroll"><Bars totals={sum(meals)} />{meals.map(m => <MealCard key={m.id} meal={m} />)}</div>;
}
