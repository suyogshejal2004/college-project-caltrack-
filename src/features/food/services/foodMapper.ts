import { FoodItem } from '../store/foodStore';

export const mapApiFoodToAppFood = (apiFood: any): FoodItem => {
  const getNutrient = (name: string) => {
    const nut = apiFood.foodNutrients?.find((n: any) => {
      const nName = n.nutrientName || (n.nutrient && n.nutrient.name) || '';
      return nName.toLowerCase().includes(name);
    });
    return nut ? nut.value : 0;
  };

  return {
    id: `api_${apiFood.fdcId}`,
    name: apiFood.description || 'Unknown Food',
    category: 'other',
    emoji: '🍽️',
    base: { unit: 'g', qty: 100 },
    nutrition: {
      calories: getNutrient('energy'),
      protein: getNutrient('protein'),
      carbs: getNutrient('carbohydrate'),
      fat: getNutrient('total lipid (fat)'),
    },
    micros: {
      cholesterol: getNutrient('cholesterol'),
      sodium: getNutrient('sodium'),
      calcium: getNutrient('calcium'),
      iron: getNutrient('iron'),
      potassium: getNutrient('potassium'),
    },
    default_serving: {
      name: apiFood.householdServingFullText || (apiFood.servingSizeUnit && apiFood.servingSizeUnit.toLowerCase() !== 'g' && apiFood.servingSizeUnit.toLowerCase() !== 'ml' ? `1 ${apiFood.servingSizeUnit}` : '1 serving'),
      grams: apiFood.servingSize || 100,
    },
    is_verified: false,
  };
};
