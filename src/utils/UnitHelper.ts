// src/utils/UnitHelper.ts

export const UnitHelper = {
  weight: {
    // Takes KG from the database and converts to user's preferred unit for UI
    toDisplay: (kg: number, unit: 'kg' | 'lbs') =>
      unit === 'lbs' ? kg * 2.20462 : kg,
      
    // Takes user's input and converts back to KG for the database
    toKg: (displayValue: number, unit: 'kg' | 'lbs') =>
      unit === 'lbs' ? displayValue / 2.20462 : displayValue,
  },
  height: {
    // Takes CM from the database and converts to total inches for UI logic
    toDisplay: (cm: number, unit: 'cm' | 'ft') =>
      unit === 'ft' ? cm / 2.54 : cm,
      
    // Takes total inches or CM from UI and converts back to CM for the database
    toCm: (displayValue: number, unit: 'cm' | 'ft') =>
      unit === 'ft' ? displayValue * 2.54 : displayValue,
  },
};