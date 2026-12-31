// Keeps every photo and its numbers on the phone.
import { useSyncExternalStore } from 'react';
import { MACROS, type Macro } from './goals';

export type Totals = Record<Macro, number>;
export type Item = Totals & { name: string; grams: number; source: string };
type Row = { id: string; day: string; at: number; items: Item[] | null };
export type Meal = Totals & { id: string; day: string; at: number; done: boolean; items: Item[] };

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const sum = (list: Totals[]) => Object.fromEntries(MACROS.map(({ key }) => [key, list.reduce((n, x) => n + x[key], 0)])) as Totals;
const toMeal = ({ id, day, at, items }: Row): Meal => ({ id, day, at, done: items !== null, items: items ?? [], ...sum(items ?? []) });

let db: Promise<IDBDatabase> | undefined;
const open = () => db ??= new Promise<IDBDatabase>((ok, fail) => {
  const req = indexedDB.open('macrosnap', 1);
  req.onupgradeneeded = () => { req.result.createObjectStore('meals', { keyPath: 'id' }); req.result.createObjectStore('photos'); };
  req.onsuccess = () => { req.result.onclose = () => { db = undefined; }; ok(req.result); };
  req.onerror = () => { db = undefined; fail(req.error); };
});

/** Does everything in `work`, or none of it. */
async function store<T>(mode: IDBTransactionMode, work: (meals: IDBObjectStore, photos: IDBObjectStore) => IDBRequest<T> | void, again = true): Promise<T> {
  try {
    const tx = (await open()).transaction(['meals', 'photos'], mode);
    return await new Promise<T>((ok, fail) => {
      const req = work(tx.objectStore('meals'), tx.objectStore('photos'));
      tx.oncomplete = () => ok(req?.result as T);
      tx.onabort = () => fail(tx.error);
    });
  } catch (e) {
    // iPhones sometimes drop the connection while the app is in the background.
    if (!again || (e as Error | null)?.name === 'QuotaExceededError') throw e;
    db = undefined;
    return store(mode, work, false);
  }
}

let meals: Meal[] = [];
const listeners = new Set<() => void>();
const change = (next: Meal[]) => { meals = next; listeners.forEach(f => f()); };
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export const getMeals = () => meals;
export const useMeals = () => useSyncExternalStore(listen, getMeals);

export async function loadMeals() {
  const rows: Row[] = await store('readonly', m => m.getAll());
  change(rows.sort((a, b) => a.at - b.at).map(toMeal));
}

export const getPhoto = (id: string, small = false): Promise<Blob | undefined> => store('readonly', (_, p) => p.get(small ? `${id}-s` : id));

export async function addMeal(id: string, at: Date, photo: Blob, thumb: Blob) {
  const row: Row = { id, day: dayKey(at), at: at.getTime(), items: null };
  await store('readwrite', (m, p) => { m.put(row); p.put(photo, id); p.put(thumb, `${id}-s`); });
  change([...meals, toMeal(row)]);
}

export async function finishMeal(id: string, items: Item[]) {
  const meal = meals.find(m => m.id === id);
  if (!meal) return;
  await store('readwrite', m => { m.put({ id, day: meal.day, at: meal.at, items } satisfies Row); });
  // The meal may have been deleted while we saved.
  if (!meals.some(m => m.id === id)) return void await erase(id);
  change(meals.map(m => m.id === id ? toMeal({ ...meal, items }) : m));
}

const erase = (id: string) => store('readwrite', (m, p) => { m.delete(id); p.delete(id); p.delete(`${id}-s`); });

export async function removeMeal(id: string) {
  change(meals.filter(m => m.id !== id));
  await erase(id);
}
