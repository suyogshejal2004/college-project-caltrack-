export interface DrinkType {
  id: string;
  name: string;       // English fallback — stored to DB
  nameKey: string;    // i18n key e.g. 'WaterTracker.drinks.water'
  emoji: string;
  defaultMl: number;
  hydrationPct: number;
  color: string;
}

export const DRINK_TYPES: DrinkType[] = [
  { id: 'water',     name: 'Water',      nameKey: 'WaterTracker.drinks.water',     emoji: '💧', defaultMl: 250, hydrationPct: 100, color: '#3B82F6' },
  { id: 'sparkling', name: 'Sparkling',  nameKey: 'WaterTracker.drinks.sparkling',  emoji: '🫧', defaultMl: 330, hydrationPct: 100, color: '#60A5FA' },
  { id: 'coconut',   name: 'Coconut W.', nameKey: 'WaterTracker.drinks.coconut',   emoji: '🥥', defaultMl: 300, hydrationPct: 95,  color: '#34D399' },
  { id: 'sports',    name: 'Sports D.',  nameKey: 'WaterTracker.drinks.sports',    emoji: '⚡', defaultMl: 350, hydrationPct: 90,  color: '#F59E0B' },
  { id: 'juice',     name: 'Juice',      nameKey: 'WaterTracker.drinks.juice',     emoji: '🧃', defaultMl: 250, hydrationPct: 85,  color: '#F97316' },
  { id: 'smoothie',  name: 'Smoothie',   nameKey: 'WaterTracker.drinks.smoothie',  emoji: '🥤', defaultMl: 300, hydrationPct: 80,  color: '#A78BFA' },
  { id: 'milk',      name: 'Milk',       nameKey: 'WaterTracker.drinks.milk',      emoji: '🥛', defaultMl: 250, hydrationPct: 87,  color: '#F3F4F6' },
  { id: 'tea',       name: 'Tea',        nameKey: 'WaterTracker.drinks.tea',       emoji: '🍵', defaultMl: 200, hydrationPct: 95,  color: '#6EE7B7' },
  { id: 'coffee',    name: 'Coffee',     nameKey: 'WaterTracker.drinks.coffee',    emoji: '☕', defaultMl: 150, hydrationPct: 90,  color: '#78350F' },
  { id: 'matcha',    name: 'Matcha',     nameKey: 'WaterTracker.drinks.matcha',    emoji: '🍃', defaultMl: 200, hydrationPct: 90,  color: '#4ADE80' },
  { id: 'soda',      name: 'Soda',       nameKey: 'WaterTracker.drinks.soda',      emoji: '🍾', defaultMl: 330, hydrationPct: 70,  color: '#F87171' },
  { id: 'beer',      name: 'Beer',       nameKey: 'WaterTracker.drinks.beer',      emoji: '🍺', defaultMl: 330, hydrationPct: 90,  color: '#D97706' },
];

export interface CupSize {
  ml: number;
  emoji: string;
  label: string;    // English fallback
  cupKey: string;   // i18n key e.g. 'WaterTracker.cups.small'
}

export const CUP_SIZES: CupSize[] = [
  { ml: 100,  emoji: '🥣', label: 'Espresso',   cupKey: 'WaterTracker.cups.espresso'  },
  { ml: 150,  emoji: '☕', label: 'Small',       cupKey: 'WaterTracker.cups.small'     },
  { ml: 200,  emoji: '🫙', label: 'Medium',      cupKey: 'WaterTracker.cups.medium'    },
  { ml: 250,  emoji: '🥤', label: 'Regular',     cupKey: 'WaterTracker.cups.regular'   },
  { ml: 300,  emoji: '🧃', label: 'Large',       cupKey: 'WaterTracker.cups.large'     },
  { ml: 350,  emoji: '🍶', label: 'XL',          cupKey: 'WaterTracker.cups.xl'        },
  { ml: 400,  emoji: '🫗', label: 'Big Cup',     cupKey: 'WaterTracker.cups.bigCup'    },
  { ml: 500,  emoji: '💧', label: 'Bottle',      cupKey: 'WaterTracker.cups.bottle'    },
  { ml: 750,  emoji: '🧴', label: 'Big Bottle',  cupKey: 'WaterTracker.cups.bigBottle' },
  { ml: 1000, emoji: '🪣', label: '1 Litre',     cupKey: 'WaterTracker.cups.litre'     },
];
