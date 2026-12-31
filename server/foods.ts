// Looks up what the AI saw in the USDA's public nutrition tables.
import data from './data/foods.json' with { type: 'json' };

export type Macros = { calories: number; carbs: number; protein: number; fat: number };
type Food = { name: string; words: Set<string>; per100g: Macros };

const STOP = new Set(['and', 'with', 'or', 'of', 'the', 'in', 'as', 'to', 'ns', 'nfs', 'from', 'made', 'type', 'eaten']);
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z]+|\d+%?/g) ?? [])
  .filter(w => w.length > 1 && !STOP.has(w))
  .map(w => w.replace(/ies$/, 'y').replace(/(o|sh|ch|x|ss)es$/, '$1').replace(/([^s])s$/, '$1')));

const foods: Food[] = (data as [string, number, number, number, number][])
  .map(([name, calories, carbs, protein, fat]) => ({ name, words: words(name), per100g: { calories, carbs, protein, fat } }));

// Rare words say more about a food than common ones like "cooked".
const seen = new Map<string, number>();
for (const f of foods) for (const w of f.words) seen.set(w, (seen.get(w) ?? 0) + 1);
const weight = (w: string) => Math.log(1 + foods.length / (1 + (seen.get(w) ?? 0)));
const total = (ws: Iterable<string>) => { let n = 0; for (const w of ws) n += weight(w); return n; };

// How far a record is from what the AI expected: 0 is identical, 1 is a different food.
export function distance(a: Macros, b: Macros) {
  const calories = Math.abs(a.calories - b.calories) / Math.max(a.calories, b.calories, 25);
  const grams = (Math.abs(a.carbs - b.carbs) * 4 + Math.abs(a.protein - b.protein) * 4 + Math.abs(a.fat - b.fat) * 9) / Math.max(a.calories, b.calories, 40);
  return Math.max(calories, grams / 2);
}

export const TOO_FAR = 0.15;

/** The best USDA match, or null when nothing has both a similar name and similar nutrition. */
export function findFood(name: string, expected: Macros): { name: string; per100g: Macros } | null {
  const q = words(name), size = total(q);
  if (!size) return null;
  // USDA names put the food first and the details after a comma. The food itself has to match.
  const main = [...words(name.split(',')[0]!)];
  let best: Food | null = null, top = 0;
  for (const f of foods) {
    if (!main.every(w => f.words.has(w))) continue;
    let hit = 0;
    for (const w of q) if (f.words.has(w)) hit += weight(w);
    const found = hit / size;
    if (found < 0.3) continue;
    const off = distance(f.per100g, expected);
    if (off > TOO_FAR) continue;
    const score = found * 0.7 + (hit / total(f.words)) * 0.3 - off * 0.5;
    if (score > top) { top = score; best = f; }
  }
  return best && { name: best.name, per100g: best.per100g };
}
