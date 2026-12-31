// Looks up packaged foods in the USDA's collection of real nutrition labels.
import { distance, TOO_FAR, type Macros } from './foods.ts';

const IDS: Record<number, keyof Macros> = { 1008: 'calories', 1005: 'carbs', 1003: 'protein', 1004: 'fat' };

export async function findBranded(brand: string, name: string, expected: Macros): Promise<{ name: string; per100g: Macros } | null> {
  const q = new URLSearchParams({ api_key: process.env.FDC_API_KEY || 'DEMO_KEY', query: `${brand} ${name}`, dataType: 'Branded', pageSize: '10' });
  try {
    // A slow lookup isn't worth the wait. The AI's own estimate is close enough.
    const res = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?${q}`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return null;
    const { foods = [] } = await res.json() as { foods?: any[] };
    const first = brand.toLowerCase().split(/\W+/).filter(Boolean)[0];
    let best = null, top = TOO_FAR;
    for (const f of foods) {
      if (first && !`${f.brandName} ${f.brandOwner} ${f.description}`.toLowerCase().includes(first)) continue;
      const m: Partial<Macros> = {};
      for (const n of f.foodNutrients ?? []) if (IDS[n.nutrientId]) m[IDS[n.nutrientId]!] = Number(n.value);
      if (m.calories === undefined || m.carbs === undefined || m.protein === undefined || m.fat === undefined) continue;
      const off = distance(m as Macros, expected);
      if (off < top) { top = off; best = { name: String(f.description), per100g: m as Macros }; }
    }
    return best;
  } catch { return null; }
}
