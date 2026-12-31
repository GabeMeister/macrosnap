"""Builds data/foods.json from the USDA's public food tables (nutrients per 100 g).

Download and unzip these from https://fdc.nal.usda.gov/download-datasets, then run
  python3 build-foods.py <SR Legacy folder> <FNDDS folder>
"""
import csv, json, sys
from pathlib import Path

# The two tables use different codes for the same nutrients.
CODES = {'1008': 0, '208': 0, '1005': 1, '205': 1, '1003': 2, '203': 2, '1004': 3, '204': 3}
foods = []
for folder in map(Path, sys.argv[1:3]):
    names = {r['fdc_id']: r['description'] for r in csv.DictReader(open(folder / 'food.csv', encoding='utf-8'))}
    rows = {}
    for r in csv.DictReader(open(folder / 'food_nutrient.csv', encoding='utf-8')):
        if r['nutrient_id'] in CODES and r['fdc_id'] in names:
            rows.setdefault(r['fdc_id'], [None] * 4)[CODES[r['nutrient_id']]] = float(r['amount'])
    foods += [[names[i], *v] for i, v in rows.items() if None not in v]
unique = {f[0].lower(): f for f in foods}  # FNDDS is newer, so it wins when both have a food
out = Path(__file__).parent / 'data/foods.json'
out.write_text('[\n' + ',\n'.join(json.dumps(f, ensure_ascii=False) for f in sorted(unique.values())) + '\n]\n')
print(len(unique), 'foods')
