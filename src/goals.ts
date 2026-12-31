// A full bar is one day's worth, using the Daily Values the FDA prints on nutrition labels.
export const GOALS = { calories: 2000, carbs: 275, protein: 50, fat: 78 };

export type Macro = keyof typeof GOALS;
export const MACROS: { key: Macro; label: string; unit: string; color: string }[] = [
  { key: 'calories', label: 'Calories', unit: '', color: '#f4f4f5' },
  { key: 'carbs', label: 'Carbs', unit: 'g', color: '#e3b567' },
  { key: 'protein', label: 'Protein', unit: 'g', color: '#7fc8a0' },
  { key: 'fat', label: 'Fat', unit: 'g', color: '#8fa8e8' },
];
