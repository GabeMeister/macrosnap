import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bars } from './Bars';
import { useCamera } from './camera';
import { Calendar, Day } from './History';
import { dayKey, sum, useMeals } from './meals';
import { calm, pull, Slider } from './motion';
import { Passcode } from './Passcode';
import { Photo } from './Photo';
import { sendWaiting, track, useSignedIn, type Result } from './scan';

function Main() {
  const [today, setToday] = useState(dayKey()), [open, setOpen] = useState(false), [day, setDay] = useState<string | null>(null);
  const [flying, setFlying] = useState<string | null>(null), [note, setNote] = useState<{ text: string; key: number } | null>(null);
  const main = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), header = useRef<HTMLElement>(null), blink = useRef<HTMLDivElement>(null), album = useRef<HTMLButtonElement>(null);
  const busy = useRef(false), noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined), slider = useRef(new Slider()).current;
  const { video, state, start } = useCamera(!open);

  const meals = useMeals(), totals = useMemo(() => sum(meals.filter(m => m.day === today)), [meals, today]), last = meals.at(-1);
  // The day stays on screen while it slides away.
  const lastDay = useRef<string | null>(null);
  if (day) lastDay.current = day;

  const say = useCallback((text: string) => { setNote({ text, key: Date.now() }); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(null), 2600); }, []);
  const onResult = useCallback((r: Result) => {
    if ('problem' in r) return say(r.problem);
    navigator.vibrate?.([10, 60, 10]);
    say(`${r.items.map(i => i.name).slice(0, 3).join(', ')}  +${sum(r.items).calories}`);
  }, [say]);

  useEffect(() => {
    // Ask the browser never to clear the photos to save space.
    void navigator.storage?.persist?.().catch(() => false);
    const wake = () => { if (!document.hidden) { setToday(dayKey()); sendWaiting(onResult); } };
    wake();
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
    const clock = setInterval(() => setToday(dayKey()), 30_000);
    return () => { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); clearInterval(clock); };
  }, [onResult]);

  const slide = useCallback((up: boolean, velocity = 0) => { setOpen(up); if (!up) setDay(null); slider.go(up ? 1 : 0, velocity); }, [slider]);
  useEffect(() => {
    slider.parts = [
      { el: sheet.current!, look: at => ({ transform: `translateY(${(1 - at) * 100}%)` }) },
      { el: main.current!, look: at => ({ transform: `scale(${1 - at * 0.06})`, opacity: String(1 - at * 0.5) }) },
    ];
    slider.set(0);
    const stops = [pull(main.current!, 'up', slider, slide), pull(header.current!, 'down', slider, slide)];
    return () => stops.forEach(f => f());
  }, [slider, slide]);

  async function snap(source: HTMLVideoElement | ImageBitmap) {
    if (busy.current) return;
    busy.current = true;
    navigator.vibrate?.(15);
    blink.current!.animate({ opacity: [0, 1, 0], offset: [0, 0.2, 1] }, 270);
    try {
      const { photo } = await track(source);
      if (!calm()) setFlying(URL.createObjectURL(photo));
      sendWaiting(onResult);
    } catch (e) { say((e as Error | null)?.name === 'QuotaExceededError' ? 'The phone is out of space' : "Couldn't take the photo"); } finally { busy.current = false; }
  }
  async function choose(file: File | undefined) {
    if (!file) return;
    try { const image = await createImageBitmap(file); await snap(image); image.close(); } catch { say("Couldn't open that photo"); }
  }

  // The photo drops from the viewfinder into the album button.
  function takeOff(img: HTMLImageElement) {
    const from = img.getBoundingClientRect(), to = album.current!.getBoundingClientRect(), scale = to.width / from.width;
    const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
    img.animate([
      { transform: 'none', borderRadius: '28px', opacity: 1 },
      { opacity: 1, offset: 0.85 },
      { transform: `translate(${x}px, ${y}px) scale(${scale})`, borderRadius: `${12 / scale}px`, opacity: 0 },
    ], { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' }).finished.then(land, land);
  }
  const land = () => setFlying(url => { if (url) URL.revokeObjectURL(url); return null; });

  return (
    <>
      <div className="main" ref={main} inert={open}>
        <div className="view">
          <video ref={video} className={state === 'ready' ? 'on' : ''} playsInline muted autoPlay />
          {state === 'denied' && <div className="center">
            <p>MacroSnap needs the camera to see your food.</p>
            <button className="pill" onClick={() => void start()}>Allow camera</button>
            <label className="other">Use a photo instead<input type="file" accept="image/*" onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>}
          <div className="blink" ref={blink} />
          <div className="noteRow" aria-live="polite">{note && <span className="note" key={note.key}>{note.text}</span>}</div>
        </div>
        <div className="panel">
          <Bars totals={totals} waiting={meals.some(m => !m.done)} />
          <div className="controls">
            <button className="album" ref={album} aria-label="Past photos" onClick={() => slide(true)}>{last && <Photo id={last.id} small />}</button>
            <button className="shutter" aria-label="Take photo" disabled={state !== 'ready'} onClick={() => void snap(video.current!)}><span /></button>
            <span className="space" />
          </div>
        </div>
        {flying && <img key={flying} className="flying" src={flying} alt="" onLoad={e => takeOff(e.currentTarget)} onError={land} />}
      </div>
      <div className="sheet" ref={sheet} inert={!open}>
        <header ref={header}>
          <div className="handle" />
          <div className="headerRow">
            <button className="back" onClick={() => day ? setDay(null) : slide(false)}>{day ? '‹ Calendar' : 'Camera'}</button>
            {day && <h1>{new Date(`${day}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</h1>}
          </div>
        </header>
        <div className="pages">
          {/* The calendar loads after the camera, so it never slows down opening the app. */}
          {(state !== 'starting' || open) && <div className="page" inert={!!day}><Calendar today={today} onPick={setDay} /></div>}
          <div className={`page day ${day ? 'in' : ''}`} inert={!day}>{lastDay.current && <Day key={lastDay.current} day={lastDay.current} />}</div>
        </div>
      </div>
    </>
  );
}

export function App() { return useSignedIn() ? <Main /> : <Passcode />; }
