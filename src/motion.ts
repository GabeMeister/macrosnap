// Spring motion that the browser runs off the main thread, so it stays smooth while a photo uploads.
const STIFFNESS = 260, DAMPING = 28, MASS = 0.9, FRAME = 1000 / 60;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Every position a spring passes through on its way from one place to another, one per frame. */
function path(from: number, to: number, velocity: number): number[] {
  const out = [from], step = 1 / 240;
  let x = from, v = velocity;
  while (out.length < 180 && (Math.abs(x - to) > 0.0005 || Math.abs(v) > 0.005)) {
    for (let i = 0; i < 4; i++) { v += (-STIFFNESS * (x - to) - DAMPING * v) / MASS * step; x += v * step; }
    // The sheet stops at the edge of the screen instead of bouncing past it.
    out.push(Math.min(Math.max(x, 0), 1));
  }
  out.push(to);
  return out;
}

type Part = { el: HTMLElement; look: (at: number) => { transform: string; opacity?: string } };

/** Something that slides between 0 and 1. A finger can grab it at any moment, even mid-flight. */
export class Slider {
  #at = 0; #path: number[] = []; #running: Animation[] = [];
  parts: Part[] = [];

  get at() {
    const time = this.#running[0]?.playState === 'running' ? Number(this.#running[0].currentTime ?? 0) : null;
    return time === null ? this.#at : this.#path[Math.min(Math.round(time / FRAME), this.#path.length - 1)] ?? this.#at;
  }
  #paint(at: number) { this.#at = at; for (const { el, look } of this.parts) Object.assign(el.style, look(at)); }
  /** Puts it exactly here. */
  set(at: number) { this.#running.forEach(a => a.cancel()); this.#running = []; this.#paint(at); }
  /** Lets it spring there. Velocity is in lengths per second. */
  go(to: number, velocity = 0) {
    const from = this.at;
    this.set(to);
    if (calm() || (from === to && !velocity)) return;
    this.#path = path(from, to, velocity);
    this.#running = this.parts.map(({ el, look }) => el.animate(this.#path.map(look), { duration: (this.#path.length - 1) * FRAME }));
  }
}

/** Follows a finger that pulls up or down. */
export function pull(el: HTMLElement, way: 'up' | 'down', slider: Slider, done: (open: boolean, velocity: number) => void) {
  let id: number | null = null, active = false, x = 0, y = 0, start = 0, trail: { y: number; t: number }[] = [];
  const stop = new AbortController(), on = { signal: stop.signal };
  el.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    id = e.pointerId; active = false; x = e.clientX; y = e.clientY; trail = [];
  }, on);
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const dy = e.clientY - y;
    if (!active) {
      if (Math.abs(e.clientX - x) > 24) { id = null; return; }
      if (way === 'up' ? dy > -10 : dy < 10) return;
      active = true; y = e.clientY; start = slider.at;
      el.setPointerCapture(e.pointerId);
    }
    trail = [...trail.filter(p => e.timeStamp - p.t < 80), { y: e.clientY, t: e.timeStamp }];
    slider.set(Math.min(Math.max(start - (e.clientY - y) / innerHeight, 0), 1));
  }, on);
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (!active) return;
    active = false;
    const first = trail[0], last = trail.at(-1);
    // A finger that rests before letting go isn't flicking.
    const speed = first && last && last.t > first.t && e.timeStamp - last.t < 60 ? (last.y - first.y) / (last.t - first.t) * 1000 : 0;
    // A flick decides it. Otherwise a short pull is enough in either direction.
    done(Math.abs(speed) > 500 ? speed < 0 : start < 0.5 ? slider.at > 0.06 : slider.at > 0.94, -speed / innerHeight);
  };
  el.addEventListener('pointerup', end, on);
  el.addEventListener('pointercancel', end, on);
  return () => stop.abort();
}
