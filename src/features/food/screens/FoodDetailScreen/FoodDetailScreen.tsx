import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Animated,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Heart, Minus, Plus, ChevronDown, Flame, Dumbbell, Wheat, Edit2, Check, Trash2 } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import { ScannedIngredient } from '../../../../services/AiScannerService';
import { foodLocalService } from '../../services/foodLocalService';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Extract scanned image URI and ingredients from the searchTerms field */
const parseAiData = (food: FoodItem, isHistory: boolean): { imageUri: string | null; ingredients: ScannedIngredient[] } => {
  const isAiScanned = food.tags?.includes('ai_scanned') || food.id?.startsWith('ai_');
  if (!isAiScanned || !food.searchTerms || food.searchTerms.length < 2) {
    return { imageUri: null, ingredients: [] };
  }
  let ingredients: ScannedIngredient[] = [];
  try {
    ingredients = JSON.parse(food.searchTerms[0] as string);
  } catch {
    ingredients = [];
  }
  const imageUri = (food.searchTerms[1] as string) || null;

  // ⚡ Auto-scale DB ingredients if this is a historical log that has a custom manual override,
  // OR if the logged portion (item.gramsEaten) differs from the original DB base portion.
  if (isHistory && ingredients.length > 0 && food.nutrition.calories > 0) {
    const sumCals = ingredients.reduce((acc, ing) => acc + (ing.calories || 0), 0);
    if (sumCals > 0 && Math.abs(sumCals - food.nutrition.calories) > 2) {
      const scale = food.nutrition.calories / sumCals;
      ingredients = ingredients.map(ing => ({
        ...ing,
        calories: Math.round((ing.calories || 0) * scale),
        protein: Math.round((ing.protein || 0) * scale),
        carbs: Math.round((ing.carbs || 0) * scale),
        fat: Math.round((ing.fat || 0) * scale),
        grams: Math.round((ing.grams || 0) * scale),
      }));
    }
  }

  return { imageUri, ingredients };
};

// ─── MacroChip ────────────────────────────────────────────────────────────────

const MacroChip = ({
  icon,
  label,
  value,
  color,
  isEditing,
  onChangeText,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
  isEditing?: boolean;
  onChangeText?: (val: string) => void;
}) => (
  <View style={[chipStyles.chip, { borderColor: color + '33', backgroundColor: color + '12' }]}>
    {icon}
    <Text style={[chipStyles.label, { color: color + 'bb' }]}>{label}</Text>
    {isEditing ? (
      <TextInput
        style={[chipStyles.value, { color, padding: 0, margin: 0, textAlign: 'center' }]}
        value={value.replace(/[^0-9.]/g, '')}
        onChangeText={onChangeText}
        keyboardType="numeric"
        selectTextOnFocus
      />
    ) : (
      <Text style={[chipStyles.value, { color }]}>{value}</Text>
    )}
  </View>
);

const chipStyles = StyleSheet.create({
  chip: { flex: 1, alignItems: 'center', paddingVertical: hp('1%'), borderRadius: wp('3%'), borderWidth: 1, gap: 2 },
  label: { fontSize: wp('2.8%'), fontWeight: '500' },
  value: { fontSize: wp('4%'), fontWeight: '800' },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

const FoodDetailScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const { addToBasket, favorites, toggleFavorite: toggleGlobalFavorite } = useFoodStore();

  const food: FoodItem = route.params?.food || {
    id: 'unknown',
    name: 'Unknown Food',
    emoji: '🍽️',
    base: { qty: 100, unit: 'g' },
    nutrition: { calories: 0, carbs: 0, protein: 0, fat: 0 },
    micros: { cholesterol: 0, sodium: 0, calcium: 0, iron: 0, potassium: 0 },
    default_serving: { name: '1 serving', grams: 100 },
    is_verified: false,
  };

  const isHistory = route.params?.isHistory || false;
  const loggedGrams = route.params?.loggedGrams || null;
  const logId = route.params?.logId || null;

  const isFavorite = favorites.some((f) => f.id === food.id);
  const isAiScanned = food.tags?.includes('ai_scanned') || food.id?.startsWith('ai_');
  const { imageUri, ingredients: rawIngredients } = useMemo(() => parseAiData(food, isHistory), [food, isHistory]);

  // Editable copy of ingredients — user can tweak quantity / kcal before adding
  const [editableIngredients, setEditableIngredients] = useState<ScannedIngredient[]>(rawIngredients);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editGrams, setEditGrams] = useState('');
  const [editCals, setEditCals] = useState('');

  const startEdit = (i: number) => {
    setEditingIndex(i);
    setEditGrams(String(editableIngredients[i].grams));
    setEditCals(String(editableIngredients[i].calories));
  };

  const saveEdit = (i: number) => {
    setEditableIngredients(prev => {
      const next = [...prev];
      next[i] = {
        ...next[i],
        grams: parseFloat(editGrams) || next[i].grams,
        calories: parseFloat(editCals) || next[i].calories,
      };
      return next;
    });
    setEditingIndex(null);
  };

  const deleteIngredient = (i: number) => {
    setEditableIngredients(prev => {
      const next = [...prev];
      next.splice(i, 1);
      return next;
    });
    setEditingIndex(null);
  };

  const ingredients = editableIngredients;

  const [quantity, setQuantity] = useState<number>(loggedGrams !== null ? loggedGrams : 1);
  const [unit, setUnit] = useState<'serving' | 'grams'>(loggedGrams !== null ? 'grams' : 'serving');

  // Manual Macro Overrides
  const [macroOverrides, setMacroOverrides] = useState<{ calories: number; protein: number; carbs: number; fat: number } | null>(null);
  const [isEditingMacros, setIsEditingMacros] = useState(false);
  const [macroEditCals, setMacroEditCals] = useState('');
  const [macroEditPro, setMacroEditPro] = useState('');
  const [macroEditCarb, setMacroEditCarb] = useState('');
  const [macroEditFat, setMacroEditFat] = useState('');

  // ⚡ Animated scale for +/− buttons — gives instant tactile bounce feedback
  const plusScale = useRef(new Animated.Value(1)).current;
  const minusScale = useRef(new Animated.Value(1)).current;

  const springBtn = (anim: Animated.Value) => {
    Animated.sequence([
      Animated.spring(anim, { toValue: 0.82, useNativeDriver: true, speed: 100, bounciness: 0 }),
      Animated.spring(anim, { toValue: 1,    useNativeDriver: true, speed: 20,  bounciness: 12 }),
    ]).start();
  };

  const updateQuantity = useCallback((val: string) => {
    const num = parseFloat(val);
    setQuantity(isNaN(num) ? 0 : num);
  }, []);

  const adjustQuantity = useCallback((amount: number, anim: Animated.Value) => {
    springBtn(anim);
    setQuantity((prev) => Math.max(0, parseFloat((prev + amount).toFixed(2))));
  }, []);

  const toggleUnit = useCallback(() => {
    if (food.default_serving.name === food.base.unit) return;
    if (unit === 'serving') {
      setUnit('grams');
      setQuantity((q) => food.default_serving.grams * q);
    } else {
      setUnit('serving');
      setQuantity((q) => parseFloat((q / food.default_serving.grams).toFixed(2)));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit]);

  const handleAddToCart = () => {
    if (quantity <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Quantity', text2: 'Please enter a quantity greater than zero.' });
      return;
    }
    addToBasket({ food: effectiveFood, quantity, unit });
    Toast.show({ type: 'success', text1: 'Added!', text2: `${effectiveFood.name} added to your log list.`, visibilityTime: 2000 });
    navigation.goBack();
  };

  const handleUpdateLog = async () => {
    if (quantity <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Quantity', text2: 'Please enter a quantity greater than zero.' });
      return;
    }
    if (!logId) return;

    const success = await foodLocalService.updateDailyFoodLog(logId, effectiveFood, quantity, unit);
    if (success) {
      Toast.show({ type: 'success', text1: 'Updated!', text2: `${effectiveFood.name} has been updated.`, visibilityTime: 2000 });
      navigation.goBack();
    } else {
      Toast.show({ type: 'error', text1: 'Error', text2: `Failed to update ${effectiveFood.name}.` });
    }
  };

  // ⚡ Calculate base macros dynamically (if AI scanned, sum the ingredients as the new base)
  const baseNutrition = useMemo(() => {
    if (isAiScanned && editableIngredients.length > 0) {
      let cal = 0, pro = 0, carb = 0, fat = 0;
      editableIngredients.forEach(ing => {
        cal += ing.calories || 0;
        pro += ing.protein || 0;
        carb += ing.carbs || 0;
        fat += ing.fat || 0;
      });
      return { calories: cal, protein: pro, carbs: carb, fat: fat };
    }
    return food.nutrition;
  }, [food.nutrition, isAiScanned, editableIngredients]);

  const activeBaseNutrition = macroOverrides || baseNutrition;

  // ⚡ useMemo: recalculates ONLY when quantity or unit changes, not on every render
  const { currentCalories, currentProtein, currentCarbs, currentFat, totalGrams, multiplier, effectiveFood } = useMemo(() => {
    const tg = unit === 'serving' ? quantity * food.default_serving.grams : quantity;
    const m = tg / food.base.qty;

    // Create an updated food object with the new base nutrition and updated ingredients JSON
    const updatedFood = { ...food, nutrition: activeBaseNutrition };
    if (isAiScanned) {
      const newSearchTerms = [...(food.searchTerms || [])];
      newSearchTerms[0] = JSON.stringify(editableIngredients);
      updatedFood.searchTerms = newSearchTerms;
    }

    return {
      totalGrams: tg,
      multiplier: m,
      currentCalories: Math.round(activeBaseNutrition.calories * m),
      currentProtein: Math.round(activeBaseNutrition.protein * m),
      currentCarbs: Math.round(activeBaseNutrition.carbs * m),
      currentFat: Math.round(activeBaseNutrition.fat * m),
      effectiveFood: updatedFood,
    };
  }, [quantity, unit, food, activeBaseNutrition, isAiScanned, editableIngredients]);

  const saveMacros = () => {
    setMacroOverrides({
      calories: (parseFloat(macroEditCals) || 0) / multiplier,
      protein: (parseFloat(macroEditPro) || 0) / multiplier,
      carbs: (parseFloat(macroEditCarb) || 0) / multiplier,
      fat: (parseFloat(macroEditFat) || 0) / multiplier,
    });
    setIsEditingMacros(false);
  };

  const cardBorder = theme.colors.inputBorder;
  const cardBg = theme.colors.card;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('3%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <X color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]} numberOfLines={1}>
          {food.name}
        </Text>
        <TouchableOpacity onPress={() => toggleGlobalFavorite(food)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Heart
            color={isFavorite ? '#ef4444' : theme.colors.subText}
            fill={isFavorite ? '#ef4444' : 'transparent'}
            size={wp('6.5%')}
          />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { paddingBottom: hp('22%') }]}>

        {/* ── AI SCANNED: Dish Hero ── */}
        {isAiScanned ? (
          <>
            {/* Dish card with real photo */}
            <View style={[styles.dishHero, { backgroundColor: cardBg, borderColor: cardBorder }]}>
              <View style={styles.dishHeroTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dishTime, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                    AI Scanned
                  </Text>
                  <Text style={[styles.dishHeroName, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                    {food.name}
                  </Text>
                </View>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.dishHeroThumb} resizeMode="cover" />
                ) : (
                  <Text style={{ fontSize: wp('10%') }}>{food.emoji}</Text>
                )}
              </View>

              {/* Calories big */}
              <View style={[styles.calRow, { borderTopColor: cardBorder, justifyContent: 'space-between' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%') }}>
                  <Flame color="#f97316" size={wp('6%')} />
                  {isEditingMacros ? (
                    <TextInput
                      style={[styles.calBig, { color: theme.colors.text, padding: 0, margin: 0, width: wp('20%') }]}
                      value={macroEditCals}
                      onChangeText={setMacroEditCals}
                      keyboardType="numeric"
                      selectTextOnFocus
                    />
                  ) : (
                    <Text style={[styles.calBig, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                      {currentCalories}
                    </Text>
                  )}
                  <Text style={[styles.calUnit, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                    kcal
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingMacros) {
                      saveMacros();
                    } else {
                      setMacroEditCals(String(currentCalories));
                      setMacroEditPro(String(currentProtein));
                      setMacroEditCarb(String(currentCarbs));
                      setMacroEditFat(String(currentFat));
                      setIsEditingMacros(true);
                    }
                  }}
                  style={{ padding: wp('2%') }}
                >
                  {isEditingMacros ? <Check color={theme.colors.primary} size={wp('6%')} /> : <Edit2 color={theme.colors.subText} size={wp('5%')} />}
                </TouchableOpacity>
              </View>

              {/* Macro chips */}
              <View style={styles.macroChipsRow}>
                <MacroChip
                  icon={<Dumbbell color="#6366f1" size={wp('4%')} />}
                  label="Protein"
                  value={`${currentProtein}g`}
                  color="#6366f1"
                  isEditing={isEditingMacros}
                  onChangeText={setMacroEditPro}
                />
                <MacroChip
                  icon={<Wheat color="#f59e0b" size={wp('4%')} />}
                  label="Carbs"
                  value={`${currentCarbs}g`}
                  color="#f59e0b"
                  isEditing={isEditingMacros}
                  onChangeText={setMacroEditCarb}
                />
                <MacroChip
                  icon={<Text style={{ fontSize: wp('4%') }}>🥑</Text>}
                  label="Fat"
                  value={`${currentFat}g`}
                  color="#ec4899"
                  isEditing={isEditingMacros}
                  onChangeText={setMacroEditFat}
                />
              </View>
            </View>

            {/* Ingredients section */}
            {ingredients.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                  Foods
                </Text>

                {ingredients.map((ing: ScannedIngredient, i: number) => {
                  const isEditing = editingIndex === i;
                  return (
                    <View key={i} style={[styles.ingCard, { backgroundColor: cardBg, borderColor: isEditing ? theme.colors.primary : cardBorder, borderWidth: isEditing ? 1.5 : 1 }]}>
                      <View style={[styles.ingEmojiCircle, { backgroundColor: theme.colors.background }]}>
                        <Text style={{ fontSize: wp('7%') }}>{ing.emoji || '🥗'}</Text>
                      </View>

                      <View style={styles.ingInfo}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={[styles.ingName, { color: theme.colors.text, fontFamily: theme.fonts?.bold, flex: 1 }]} numberOfLines={1}>
                            {ing.name}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%') }}>
                            {isEditing ? (
                              <TouchableOpacity onPress={() => saveEdit(i)} style={styles.editSaveBtn}>
                                <Check color={theme.colors.primary} size={wp('4.5%')} />
                              </TouchableOpacity>
                            ) : (
                              <>
                                <TouchableOpacity onPress={() => startEdit(i)} style={styles.editSaveBtn}>
                                  <Edit2 color={theme.colors.subText} size={wp('4%')} />
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => deleteIngredient(i)} style={[styles.editSaveBtn, { backgroundColor: '#ef444415' }]}>
                                  <Trash2 color="#ef4444" size={wp('4%')} />
                                </TouchableOpacity>
                              </>
                            )}
                          </View>
                        </View>

                        {isEditing ? (
                          <View style={styles.editRow}>
                            <View style={styles.editField}>
                              <Text style={[styles.editLabel, { color: theme.colors.subText }]}>Grams</Text>
                              <TextInput
                                style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.primary, fontFamily: theme.fonts?.bold }]}
                                keyboardType="numeric"
                                value={editGrams}
                                onChangeText={setEditGrams}
                              />
                            </View>
                            <View style={styles.editField}>
                              <Text style={[styles.editLabel, { color: theme.colors.subText }]}>Calories</Text>
                              <TextInput
                                style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.primary, fontFamily: theme.fonts?.bold }]}
                                keyboardType="numeric"
                                value={editCals}
                                onChangeText={setEditCals}
                              />
                            </View>
                          </View>
                        ) : (
                          <View style={styles.ingMetaRow}>
                            <Text style={[styles.ingMetaBadge, { backgroundColor: '#f9731615', color: '#f97316' }]}>
                              🔥 {ing.calories} kcal
                            </Text>
                            <Text style={[styles.ingMetaBadge, { backgroundColor: '#6366f115', color: '#6366f1' }]}>
                              💪 {ing.protein}g
                            </Text>
                            <Text style={[styles.ingMetaBadge, { backgroundColor: '#f59e0b15', color: '#f59e0b' }]}>
                              🌾 {ing.carbs}g
                            </Text>
                            <Text style={[styles.ingMetaBadge, { backgroundColor: '#ec489915', color: '#ec4899' }]}>
                              🥑 {ing.fat}g
                            </Text>
                          </View>
                        )}
                        {!isEditing && (
                          <Text style={[styles.ingQty, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                            {ing.quantity} · {ing.grams}g
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </>
        ) : (
          /* ── REGULAR FOOD: Premium Layout ── */
          <>
            <View style={[styles.dishHero, { backgroundColor: cardBg, borderColor: cardBorder, padding: wp('5%'), alignItems: 'center' }]}>
              <View style={[styles.ingEmojiCircle, { width: wp('20%'), height: wp('20%'), borderRadius: wp('10%'), backgroundColor: theme.colors.primary + '15', marginBottom: hp('2%') }]}>
                <Text style={{ fontSize: wp('10%') }}>{food.emoji}</Text>
              </View>
              <Text style={[styles.foodTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black, textAlign: 'center' }]}>
                {food.name}
              </Text>
              
              <View style={[styles.calRow, { borderTopWidth: 0, justifyContent: 'space-between', marginTop: hp('1%'), paddingBottom: 0, width: '100%' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%'), flex: 1, justifyContent: 'center' }}>
                  <Flame color="#f97316" size={wp('6%')} />
                  {isEditingMacros ? (
                    <TextInput
                      style={[styles.calBig, { color: theme.colors.text, padding: 0, margin: 0, width: wp('20%'), textAlign: 'center' }]}
                      value={macroEditCals}
                      onChangeText={setMacroEditCals}
                      keyboardType="numeric"
                      selectTextOnFocus
                    />
                  ) : (
                    <Text style={[styles.calBig, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                      {currentCalories}
                    </Text>
                  )}
                  <Text style={[styles.calUnit, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                    kcal
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    if (isEditingMacros) {
                      saveMacros();
                    } else {
                      setMacroEditCals(String(currentCalories));
                      setMacroEditPro(String(currentProtein));
                      setMacroEditCarb(String(currentCarbs));
                      setMacroEditFat(String(currentFat));
                      setIsEditingMacros(true);
                    }
                  }}
                  style={{ position: 'absolute', right: 0 }}
                >
                  {isEditingMacros ? <Check color={theme.colors.primary} size={wp('6%')} /> : <Edit2 color={theme.colors.subText} size={wp('5%')} />}
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.macroChipsRow, { paddingHorizontal: 0, marginBottom: hp('2%') }]}>
              <MacroChip
                icon={<Dumbbell color="#6366f1" size={wp('4%')} />}
                label="Protein"
                value={`${currentProtein}g`}
                color="#6366f1"
                isEditing={isEditingMacros}
                onChangeText={setMacroEditPro}
              />
              <MacroChip
                icon={<Wheat color="#f59e0b" size={wp('4%')} />}
                label="Carbs"
                value={`${currentCarbs}g`}
                color="#f59e0b"
                isEditing={isEditingMacros}
                onChangeText={setMacroEditCarb}
              />
              <MacroChip
                icon={<Text style={{ fontSize: wp('4%') }}>🥑</Text>}
                label="Fat"
                value={`${currentFat}g`}
                color="#ec4899"
                isEditing={isEditingMacros}
                onChangeText={setMacroEditFat}
              />
            </View>

            <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black, marginBottom: hp('1.5%') }]}>
              Micronutrients
            </Text>
            <View style={[styles.microsSection, { backgroundColor: cardBg, borderRadius: wp('4%'), paddingHorizontal: wp('4%'), borderWidth: 1, borderColor: cardBorder }]}>
              {[
                { label: 'Cholesterol', val: food.micros?.cholesterol, unit: 'mg' },
                { label: 'Sodium', val: food.micros?.sodium, unit: 'mg' },
                { label: 'Calcium', val: food.micros?.calcium, unit: 'mg' },
                { label: 'Iron', val: food.micros?.iron, unit: 'mg' },
                { label: 'Potassium', val: food.micros?.potassium, unit: 'mg' },
              ].map((m, idx, arr) => (
                <View key={m.label} style={[styles.microRow, { borderBottomWidth: idx === arr.length - 1 ? 0 : 1, borderBottomColor: theme.colors.inputBorder }]}>
                  <Text style={{ color: theme.colors.subText, fontFamily: theme.fonts?.medium }}>{m.label}</Text>
                  <Text style={{ color: theme.colors.text, fontFamily: theme.fonts?.bold }}>
                    {Math.round((m.val || 0) * multiplier)} {m.unit}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* BOTTOM BAR */}
      <View style={[styles.bottomBar, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.inputBorder, paddingBottom: Math.max(insets.bottom + hp('1%'), hp('3%')) }]}>
        <View style={styles.weightAdjusterRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.subText, fontSize: wp('3%'), marginBottom: hp('0.5%') }}>Amount</Text>
            <TouchableOpacity
              style={[styles.unitSelector, { backgroundColor: cardBg }]}
              onPress={toggleUnit}
              disabled={food.default_serving.name === food.base.unit}
            >
              <Text style={[styles.unitText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
                {unit === 'serving' ? food.default_serving.name : food.base.unit}
              </Text>
              {food.default_serving.name !== food.base.unit && (
                <ChevronDown color={theme.colors.subText} size={wp('4%')} style={{ marginLeft: wp('1%') }} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.stepperContainer}>
            <View style={[styles.stepper, { backgroundColor: cardBg }]}>
              <TouchableOpacity
                onPress={() => adjustQuantity(unit === 'serving' ? -1 : -10, minusScale)}
                style={styles.stepBtn}
                activeOpacity={1}
              >
                <Animated.View style={{ transform: [{ scale: minusScale }] }}>
                  <Minus color={theme.colors.primary} size={wp('5%')} />
                </Animated.View>
              </TouchableOpacity>
              <TextInput
                style={[styles.stepInput, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}
                keyboardType="numeric"
                value={quantity === 0 ? '' : quantity.toString()}
                onChangeText={updateQuantity}
              />
              <TouchableOpacity
                onPress={() => adjustQuantity(unit === 'serving' ? 1 : 10, plusScale)}
                style={styles.stepBtn}
                activeOpacity={1}
              >
                <Animated.View style={{ transform: [{ scale: plusScale }] }}>
                  <Plus color={theme.colors.primary} size={wp('5%')} />
                </Animated.View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {isHistory ? (
          <TouchableOpacity onPress={handleUpdateLog} style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}>
            <Edit2 color="#FFF" size={wp('5%')} />
            <Text style={[styles.addBtnText, { fontFamily: theme.fonts?.bold }]}>Update Log</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={handleAddToCart} style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}>
            <Plus color="#FFF" size={wp('5%')} />
            <Text style={[styles.addBtnText, { fontFamily: theme.fonts?.bold }]}>Add to Basket</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('1%'),
  },
  headerTitle: { fontSize: wp('5%'), flex: 1, textAlign: 'center', marginHorizontal: wp('2%') },

  scrollContent: { paddingHorizontal: wp('5%'), paddingTop: hp('1%') },

  // ── AI Scanned ──
  dishHero: {
    borderRadius: wp('5%'),
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: hp('2%'),
  },
  dishHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
  },
  dishTime: { fontSize: wp('3.2%'), marginBottom: 4 },
  dishHeroName: { fontSize: wp('6%'), letterSpacing: -0.5 },
  dishHeroThumb: {
    width: wp('20%'),
    height: wp('20%'),
    borderRadius: wp('4%'),
    marginLeft: wp('3%'),
  },
  calRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: wp('2%'),
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.2%'),
    borderTopWidth: 1,
  },
  calBig: { fontSize: wp('10%'), letterSpacing: -1 },
  calUnit: { fontSize: wp('4.5%') },
  macroChipsRow: {
    flexDirection: 'row',
    gap: wp('2%'),
    paddingHorizontal: wp('4%'),
    paddingBottom: wp('4%'),
  },

  sectionTitle: { fontSize: wp('5%'), marginBottom: hp('1.5%'), marginTop: hp('0.5%') },

  ingCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('1%'),
    gap: wp('3%'),
  },
  ingEmojiCircle: {
    width: wp('13%'),
    height: wp('13%'),
    borderRadius: wp('6.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingInfo: { flex: 1 },
  ingName: { fontSize: wp('4.3%'), marginBottom: hp('0.6%') },
  ingMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: wp('1.5%'), marginBottom: hp('0.5%') },
  ingMetaBadge: {
    fontSize: wp('3%'),
    paddingHorizontal: wp('2%'),
    paddingVertical: 2,
    borderRadius: 20,
    fontWeight: '600',
  },
  ingQty: { fontSize: wp('3.3%') },
  editSaveBtn: { padding: wp('2%'), marginLeft: wp('1%') },
  editRow: { flexDirection: 'row', gap: wp('3%'), marginTop: hp('0.8%'), marginBottom: hp('0.5%') },
  editField: { flex: 1 },
  editLabel: { fontSize: wp('3%'), marginBottom: hp('0.4%') },
  editInput: {
    borderWidth: 1.5,
    borderRadius: wp('2%'),
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.8%'),
    fontSize: wp('4%'),
  },

  // ── Regular Food ──
  titleSection: { alignItems: 'center', marginTop: hp('2%'), marginBottom: hp('4%') },
  foodTitle: { fontSize: wp('6%'), textAlign: 'center' },
  macroSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('8%'),
    marginBottom: hp('4%'),
  },
  circlePlaceholder: {
    width: wp('30%'),
    height: wp('30%'),
    borderRadius: wp('15%'),
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleKcal: { fontSize: wp('8%') },
  circleLabel: { fontSize: wp('3%') },
  macroList: { gap: hp('1%') },
  microsSection: { paddingHorizontal: wp('2%') },
  microRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: hp('2%'),
    borderBottomWidth: 1,
  },

  // ── Bottom Bar ──
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    borderTopWidth: 1,
  },
  weightAdjusterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('2%'),
    gap: wp('4%'),
  },
  unitSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('1.5%'),
    borderRadius: wp('2%'),
  },
  unitText: { fontSize: wp('4%'), flexShrink: 1 },
  stepperContainer: { flex: 1.2, alignItems: 'flex-end' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: wp('3%'),
    paddingHorizontal: wp('1%'),
    paddingVertical: hp('0.5%'),
  },
  stepBtn: { padding: wp('3%') },
  stepInput: {
    width: wp('15%'),
    textAlign: 'center',
    fontSize: wp('5%'),
    paddingVertical: 0,
  },
  addBtn: {
    flexDirection: 'row',
    height: hp('6.5%'),
    borderRadius: hp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
  },
  addBtnText: { color: '#FFF', fontSize: wp('4.5%') },
});

export default FoodDetailScreen;
