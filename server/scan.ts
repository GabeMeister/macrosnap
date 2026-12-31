// Turns what the AI saw into calories and macros, using public records where they fit.
import { findFood, type Macros } from './foods.ts';
import { findBranded } from './brands.ts';
import type { Seen } from './see.ts';

export type Item = Macros & { name: string; grams: number; source: 'label' | 'usda' | 'estimate' };

const clean = (n: number, max: number) => Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;

export async function measure(seen: Seen): Promise<Item[]> {
  const items = await Promise.all(seen.items.slice(0, 20).map(async (s): Promise<Item | null> => {
    const grams = clean(s.grams, 5000);
    const done = (m: Macros, scale: number, source: Item['source']): Item => ({
      name: s.name.slice(0, 80), grams: Math.round(grams), source,
      calories: Math.round(clean(m.calories * scale, 20000)), carbs: Math.round(clean(m.carbs * scale, 5000)),
      protein: Math.round(clean(m.protein * scale, 5000)), fat: Math.round(clean(m.fat * scale, 5000)),
    });
    if (s.label) return done(s.label, 1, 'label');
    if (!grams) return null;
    const record = (s.brand && await findBranded(s.brand, s.name, s.per100g)) || findFood(s.usda_name, s.per100g);
    return record ? done(record.per100g, grams / 100, 'usda') : done(s.per100g, grams / 100, 'estimate');
  }));
  return items.filter(i => i !== null);
}
