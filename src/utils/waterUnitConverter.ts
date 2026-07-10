export type WaterUnit = 'ml' | 'liter' | 'us_oz' | 'uk_oz';

const CONVERSION_RATES = {
  ml: 1,
  liter: 0.001,
  us_oz: 0.033814,
  uk_oz: 0.0351951,
};

export const convertWaterFromMl = (ml: number, targetUnit: WaterUnit): number => {
  return ml * CONVERSION_RATES[targetUnit];
};

export const convertWaterToMl = (amount: number, sourceUnit: WaterUnit): number => {
  return amount / CONVERSION_RATES[sourceUnit];
};

export const formatWaterUnit = (ml: number, unit: WaterUnit): string => {
  const converted = convertWaterFromMl(ml, unit);
  
  switch (unit) {
    case 'ml':
      return `${Math.round(converted)} mL`;
    case 'liter':
      return `${converted.toFixed(2)} L`;
    case 'us_oz':
      return `${converted.toFixed(1)} US fl oz`;
    case 'uk_oz':
      return `${converted.toFixed(1)} UK fl oz`;
    default:
      return `${Math.round(converted)} mL`;
  }
};

export const getUnitLabel = (unit: WaterUnit): string => {
  switch (unit) {
    case 'ml': return 'mL';
    case 'liter': return 'L';
    case 'us_oz': return 'US fl oz';
    case 'uk_oz': return 'UK fl oz';
    default: return 'mL';
  }
};
