export const NutritionCalculator = {
  calculateMacros: (user: any) => {
    // 1. Calculate Age (Safely handles Date objects or DB strings)
    const birthDate = new Date(user.birthday);
    let age = new Date().getFullYear() - birthDate.getFullYear();
    const m = new Date().getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && new Date().getDate() < birthDate.getDate())) {
      age--;
    }

    // 2. Basal Metabolic Rate (BMR) - Mifflin-St Jeor Equation
    // Uses Metric: 10 x weight(kg) + 6.25 x height(cm) - 5 x age(y)
    let bmr = 10 * user.currentWeight + 6.25 * user.height - 5 * age;
    bmr = user.gender === 'male' ? bmr + 5 : bmr - 161;

    // 3. Total Daily Energy Expenditure (TDEE) Multipliers
    const activityMultipliers: Record<string, number> = {
      sedentary: 1.2,
      lightly_active: 1.375,
      moderately_active: 1.55,
      very_active: 1.725,
      super_active: 1.9,
    };

    // Fallback to 1.2 if something goes wrong
    const tdee = bmr * (activityMultipliers[user.activityLevel] || 1.2);

    // 4. Adjust for Goals
    let targetCalories = tdee;
    const goalsString = user.goals || '[]';

    // 🚨 ADDED: Both Lose Weight AND Lose Fat trigger the 500 calorie deficit
    if (
      goalsString.includes('lose_weight') ||
      goalsString.includes('lose_fat')
    ) {
      targetCalories -= 500; // Roughly 1lb loss per week
    }

    // Gaining weight or muscle triggers a 300 calorie surplus
    if (
      goalsString.includes('gain_weight') ||
      goalsString.includes('gain_muscle')
    ) {
      targetCalories += 300;
    }

    // 5. Macro Splits based on Diet Type
    let proteinPct = 0.3,
      carbPct = 0.4,
      fatPct = 0.3; // Default Balanced Diet

    switch (user.dietType) {
      case 'high_protein':
        proteinPct = 0.4;
        carbPct = 0.3;
        fatPct = 0.3;
        break;
      case 'low_carb':
        proteinPct = 0.35;
        carbPct = 0.2;
        fatPct = 0.45;
        break;
      case 'keto':
        proteinPct = 0.25;
        carbPct = 0.05;
        fatPct = 0.7;
        break;
      case 'vegan':
      case 'vegetarian':
        proteinPct = 0.2;
        carbPct = 0.5;
        fatPct = 0.3;
        break;
    }

    // 6. Final Conversion: Protein/Carbs = 4 kcal/gram, Fat = 9 kcal/gram
    return {
      dailyCalories: Math.round(targetCalories),
      dailyProtein: Math.round((targetCalories * proteinPct) / 4),
      dailyCarbs: Math.round((targetCalories * carbPct) / 4),
      dailyFat: Math.round((targetCalories * fatPct) / 9),
    };
  },
};
