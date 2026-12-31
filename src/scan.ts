// Saves a photo, sends it off, and fills in the meal when the answer comes back.
import { useSyncExternalStore } from 'react';
import { addMeal, finishMeal, getMeals, getPhoto, removeMeal, type Item } from './meals';

// The passcode itself is never kept. This only remembers which screen to show.
let signedIn = localStorage.getItem('signedIn') === 'yes';
const listeners = new Set<() => void>();
function setSignedIn(yes: boolean) { signedIn = yes; localStorage.setItem('signedIn', yes ? 'yes' : 'no'); listeners.forEach(f => f()); }
export const useSignedIn = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => signedIn);

/** Returns what went wrong, or null once signed in. */
export async function signIn(passcode: string): Promise<string | null> {
  try {
    const res = await fetch('/api/login', { method: 'POST', body: passcode });
    if (res.ok) { setSignedIn(true); return null; }
    return res.status === 401 ? 'Wrong passcode' : res.status === 429 ? 'Too many tries. Try again tomorrow' : 'Something went wrong';
  } catch { return 'No connection'; }
}

async function shrink(source: CanvasImageSource, width: number, height: number, to: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas'), scale = Math.min(1, to / width);
  canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/jpeg', quality));
  canvas.width = canvas.height = 0; // iPhones are slow to give this memory back
  if (!blob) throw new Error('No photo');
  return blob;
}

/** Stores the photo and starts tracking it. Returns as soon as the photo is safe on the phone. */
export async function track(source: HTMLVideoElement | ImageBitmap): Promise<{ id: string; photo: Blob }> {
  const at = new Date(), id = `${at.getTime()}-${crypto.randomUUID().slice(0, 8)}`;
  const [w, h] = source instanceof HTMLVideoElement ? [source.videoWidth, source.videoHeight] : [source.width, source.height];
  if (!w || !h) throw new Error('No photo');
  // Big enough to read a nutrition label, small enough to upload quickly.
  const [photo, thumb] = await Promise.all([shrink(source, w, h, 1080, 0.75), shrink(source, w, h, 240, 0.7)]);
  await addMeal(id, at, photo, thumb);
  return { id, photo };
}

export type Result = { id: string; items: Item[] } | { problem: string };
const sending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined, wait = 15_000;

/** Sends every photo that has no numbers yet. Photos taken offline get their turn later. */
export function sendWaiting(onResult: (r: Result) => void, fresh = true) {
  if (fresh) wait = 15_000;
  clearTimeout(timer);
  for (const meal of getMeals()) if (!meal.done && !sending.has(meal.id)) void send(meal.id, onResult);
}

async function send(id: string, onResult: (r: Result) => void) {
  sending.add(id);
  const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 60_000);
  try {
    const photo = await getPhoto(id);
    if (!photo) return void await removeMeal(id);
    const res = await fetch('/api/scan', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: photo, signal: stop.signal });
    if (res.status === 401) return setSignedIn(false); // photos wait until the passcode is typed again
    if (!res.ok) throw new Error(res.status === 429 ? 'Daily limit reached' : 'Will try again');
    const { items } = await res.json() as { items: Item[] };
    if (!getMeals().some(m => m.id === id)) return; // deleted while we waited
    if (items.length) { await finishMeal(id, items); onResult({ id, items }); }
    else { await removeMeal(id); onResult({ problem: 'No food found' }); }
  } catch (e) {
    const known = e instanceof Error && /^(Daily limit|Will try)/.test(e.message);
    onResult({ problem: known ? (e as Error).message : 'Offline. Will try again' });
    clearTimeout(timer);
    timer = setTimeout(() => sendWaiting(onResult, false), wait);
    wait = Math.min(wait * 2, 600_000);
  } finally { clearTimeout(limit); sending.delete(id); }
}
