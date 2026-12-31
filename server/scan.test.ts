import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findFood } from './foods.ts';
import { measure } from './scan.ts';

const m = (calories: number, carbs: number, protein: number, fat: number) => ({ calories, carbs, protein, fat });
const item = (o: object) => ({ name: 'x', usda_name: 'zzzz', brand: null, grams: 100, per100g: m(100, 10, 5, 4), label: null, ...o });

test('finds everyday foods in the USDA tables', () => {
  for (const [name, near, want] of [
    ['Rice, white, cooked', m(130, 28, 2.7, 0.3), /rice.*white/i],
    ['Chicken breast, grilled without sauce, skin not eaten', m(165, 0, 31, 3.6), /chicken breast/i],
    ['Banana, raw', m(89, 23, 1.1, 0.3), /banana/i],
    ['Egg, whole, fried', m(196, 1, 13.6, 15), /egg.*fried/i],
    ['Broccoli, cooked, steamed', m(40, 7, 2.5, 0.6), /broccoli/i],
    ['Avocado, raw', m(160, 8.5, 2, 14.7), /avocado/i],
    ['Pizza, cheese, regular crust', m(266, 33, 11, 10), /pizza.*cheese/i],
    ['Salmon, grilled', m(206, 0, 22, 12), /salmon/i],
    ['French fries, fast food', m(312, 41, 3.4, 15), /french fr/i],
    ['Milk, whole', m(61, 4.8, 3.2, 3.3), /milk.*whole/i],
  ] as const) {
    const f = findFood(name, near);
    assert.ok(f && want.test(f.name), `${name} -> ${f?.name}`);
    console.log(`${name} -> ${f.name} (${f.per100g.calories})`);
  }
});
test('rejects a record whose nutrition does not fit', () => assert.equal(findFood('Banana, raw', m(250, 0, 26, 16)), null));
test('a readable label beats everything', async () => {
  const [i] = await measure({ items: [item({ usda_name: 'Banana, raw', label: m(210, 25, 20, 7) })] });
  assert.deepEqual([i!.source, i!.calories, i!.protein], ['label', 210, 20]);
});
test('falls back to the estimate, scaled by weight', async () => {
  const [i] = await measure({ items: [item({ grams: 250 })] });
  assert.deepEqual([i!.source, i!.calories, i!.carbs], ['estimate', 250, 25]);
});
test('ignores nonsense numbers', async () => {
  assert.equal((await measure({ items: [item({ grams: -5 }), item({ grams: NaN })] })).length, 0);
});
test('butter on toast is not lost to a plain toast record', () => {
  const f = findFood('Bread, white, toasted, with butter', m(355, 44, 8, 16));
  assert.ok(!f || f.per100g.fat > 10, f?.name);
});
