import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  Image,
  InteractionManager,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, Minus, Plus, CheckCircle, ChevronDown, Flame, Dumbbell, Wheat, Sparkles } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import AppAlert from '../../../../components/AppAlert';
import { adService } from '../../../../services/AdService';
import { database } from '../../../../database';
import { ReviewService } from '../../../../services/ReviewService';
import { getLocalDateString } from '../../../../utils/dateUtils';
import { Q } from '@nozbe/watermelondb';
import DailyLog from '../../../../database/models/DailyLog';
import FoodLog from '../../../../database/models/FoodLog';
import User from '../../../../database/models/User';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import { ScannedIngredient } from '../../../../services/AiScannerService';
import auth from '@react-native-firebase/auth';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const isAiFood = (food: FoodItem) => food.tags?.includes('ai_scanned') ?? false;

const getAiImageUri = (food: FoodItem): string | null => {
  if (!isAiFood(food) || !food.searchTerms || food.searchTerms.length < 2) return null;
  return (food.searchTerms[1] as string) || null;
};

const getAiIngredients = (food: FoodItem): ScannedIngredient[] => {
  if (!isAiFood(food) || !food.searchTerms || food.searchTerms.length < 1) return [];
  try {
    return JSON.parse(food.searchTerms[0] as string);
  } catch {
    return [];
  }
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface ReviewItem {
  food: FoodItem;
  quantity: number;
  unit: 'serving' | 'grams';
}

// ─── Component ────────────────────────────────────────────────────────────────

const AddFoodReviewScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { addRecentFood, basketFoods, clearBasket } = useFoodStore();
  const isProUser = SubscriptionHelper.isPro();

  const mealName = route.params?.mealName || 'Meal';

  const [foods, setFoods] = useState<ReviewItem[]>(
    basketFoods.length > 0 ? basketFoods : []
  );
  const [alertVisible, setAlertVisible] = useState(false);

  // ── Quantity handlers ─────────────────────────────────────────────────────

  const updateQuantity = (index: number, val: string) => {
    const num = parseFloat(val);
    setFoods((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], quantity: isNaN(num) ? 0 : num };
      return next;
    });
  };

  const adjustQuantity = (index: number, amount: number) => {
    setFoods((prev) => {
      const next = [...prev];
      const newQty = Math.max(0, parseFloat((next[index].quantity + amount).toFixed(1)));
      next[index] = { ...next[index], quantity: newQty };
      return next;
    });
  };

  const toggleUnit = (index: number) => {
    setFoods((prev) => {
      const next = [...prev];
      const item = { ...next[index] };
      if (item.unit === 'serving') {
        item.unit = 'grams';
        item.quantity = item.food.default_serving.grams * item.quantity;
      } else {
        item.unit = 'serving';
        item.quantity = parseFloat((item.quantity / item.food.default_serving.grams).toFixed(2));
      }
      next[index] = item;
      return next;
    });
  };

  // ── Totals ────────────────────────────────────────────────────────────────

  const totals = foods.reduce((acc, item) => {
    const totalGrams = item.unit === 'serving'
      ? item.quantity * item.food.default_serving.grams
      : item.quantity;
    const mul = totalGrams / item.food.base.qty;
    acc.calories += Math.round(item.food.nutrition.calories * mul);
    acc.protein += Math.round(item.food.nutrition.protein * mul);
    acc.carbs += Math.round(item.food.nutrition.carbs * mul);
    acc.fat += Math.round(item.food.nutrition.fat * mul);
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

  // ── Logging ───────────────────────────────────────────────────────────────

  const handleConfirmLog = () => setAlertVisible(true);

  const finishLogging = () => {
    // ⚡ Step 1: update recent foods + close alert + navigate IMMEDIATELY
    //    The DB write happens AFTER the screen transition so it never blocks the UI
    foods.forEach((item) => addRecentFood(item.food));
    setAlertVisible(false);
    clearBasket();

    const doNavigate = () => {
      if (!isProUser && Math.random() < 0.33) {
        adService.showInterstitial(() => navigation.replace('MainTabNavigator', { screen: 'Home' }));
      } else {
        navigation.replace('MainTabNavigator', { screen: 'Home' });
      }
    };

    doNavigate();

    // ⚡ Step 2: DB write runs after all interactions (navigation animation) finish
    InteractionManager.runAfterInteractions(async () => {
      try {
        const uid = auth().currentUser?.uid;
        if (!uid) return;

        await database.write(async () => {
          const logDateStr = route.params?.selectedDateStr || getLocalDateString();
          const dailyLogsCollection = database.get<DailyLog>('daily_logs');
          // Scope by user_id so we never pick up another user's daily log
          const existingLogs = await dailyLogsCollection
            .query(Q.where('user_id', uid), Q.where('date', logDateStr))
            .fetch();
          let dailyLog = existingLogs[0];

          if (!dailyLog) {
            dailyLog = await dailyLogsCollection.create((log) => {
              log.userId = uid;  // Firebase UID
              log.date = logDateStr;
              log.caloriesBurned = 0;
              log.waterGlasses = 0;
            });
          }

          const foodLogsCollection = database.get<FoodLog>('food_logs');
          const preparedLogs = foods.map((item) => {
            const totalGrams = item.unit === 'serving'
              ? item.quantity * item.food.default_serving.grams
              : item.quantity;
            const mul = totalGrams / item.food.base.qty;
            return foodLogsCollection.prepareCreate((log: any) => {
              log.userId = uid;        // v17 direct scope
              log.dailyLogId = dailyLog.id;
              log.mealType = mealName;
              log.foodId = item.food.id;
              log.name = item.food.name;
              log.emoji = item.food.emoji;
              log.gramsEaten = totalGrams;
              log.calories = Math.round(item.food.nutrition.calories * mul);
              log.protein = Math.round(item.food.nutrition.protein * mul);
              log.carbs = Math.round(item.food.nutrition.carbs * mul);
              log.fat = Math.round(item.food.nutrition.fat * mul);
            });
          });
          // ⚡ Single batch write
          await database.batch(...preparedLogs);
        });

        setTimeout(() => ReviewService.triggerSmartReview('food_logged'), 1500);
      } catch (error) {
        console.error('Failed to log foods:', error);
      }
    });
  };

  // ── Render ────────────────────────────────────────────────────────────────

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Premium Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('AddFoodScreen.review', { defaultValue: 'Review' })} {mealName}
          </Text>
          <View style={styles.subtitleRow}>
            <CheckCircle color={theme.colors.success || '#10B981'} size={wp('3.5%')} />
            <Text style={[styles.subtitleText, { color: theme.colors.success || '#10B981', fontFamily: theme.fonts?.medium }]}>
              {foods.length} {t('AddFoodScreen.items', { defaultValue: 'items' })}
            </Text>
          </View>
        </View>
        <View style={styles.backBtn} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Premium Summary Card */}
          {foods.length > 0 && (
            <LinearGradient
              colors={[theme.colors.card, theme.colors.background]}
              style={[styles.heroCard, { borderColor: theme.colors.inputBorder }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
            >
              <View style={styles.heroInner}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('2%') }}>
                  <Text style={[styles.heroTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                    {t('AddFoodScreen.mealSummary', { defaultValue: 'Meal Summary' })}
                  </Text>
                  <View style={[styles.balanceBadge, { backgroundColor: `${theme.colors.success || '#10B981'}25` }]}>
                    <View style={[styles.greenDot, { backgroundColor: theme.colors.success || '#10B981' }]} />
                    <Text style={[styles.balanceText, { color: theme.colors.success || '#10B981', fontFamily: theme.fonts?.medium }]}>
                      {t('AddFoodScreen.ready', { defaultValue: 'Ready' })}
                    </Text>
                  </View>
                </View>
                
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginBottom: hp('3%') }}>
                  <Text style={[styles.totalCaloriesVal, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{totals.calories}</Text>
                  <Text style={[styles.totalCaloriesLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}> {t('common.kcal', { defaultValue: 'kcal' })}</Text>
                </View>

                <View style={styles.macroList}>
                  <View style={styles.macroRow}>
                    <View style={styles.macroIconLabel}>
                      <Flame color="#8B5CF6" size={wp('4%')} fill="#8B5CF6" />
                      <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {t('common.protein', { defaultValue: 'Protein' })}
                      </Text>
                    </View>
                    <Text style={[styles.macroGrams, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{totals.protein}g</Text>
                  </View>
                  <View style={styles.macroRow}>
                    <View style={styles.macroIconLabel}>
                      <Wheat color="#F59E0B" size={wp('4%')} fill="#F59E0B" />
                      <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {t('common.carbs', { defaultValue: 'Carbs' })}
                      </Text>
                    </View>
                    <Text style={[styles.macroGrams, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{totals.carbs}g</Text>
                  </View>
                  <View style={styles.macroRow}>
                    <View style={styles.macroIconLabel}>
                      <View style={[styles.bloodDrop, { backgroundColor: '#EC4899' }]} />
                      <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {t('common.fat', { defaultValue: 'Fat' })}
                      </Text>
                    </View>
                    <Text style={[styles.macroGrams, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{totals.fat}g</Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          )}

          {/* Food Cards */}
          <View style={styles.itemsHeader}>
            <Text style={[styles.itemsTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              {t('AddFoodScreen.items', { defaultValue: 'Items' })} ({foods.length})
            </Text>
          </View>

          {foods.map((item, index) => {
            const totalGrams = item.unit === 'serving'
              ? item.quantity * item.food.default_serving.grams
              : item.quantity;
            const mul = totalGrams / item.food.base.qty;
            const calories = Math.round(item.food.nutrition.calories * mul);
            const protein = Math.round(item.food.nutrition.protein * mul);
            const carbs = Math.round(item.food.nutrition.carbs * mul);
            const fat = Math.round(item.food.nutrition.fat * mul);

            const isAi = isAiFood(item.food);
            const aiImage = getAiImageUri(item.food);
            const aiIngredients = getAiIngredients(item.food);

            return (
              <View key={item.food.id} style={[styles.foodCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                {/* Card Header */}
                <View style={styles.foodCardHeader}>
                  {isAi && aiImage ? (
                    <Image source={{ uri: aiImage }} style={styles.foodImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.foodEmojiCircle, { backgroundColor: theme.colors.inputBackground }]}>
                      <Text style={{ fontSize: wp('7%') }}>{item.food.emoji}</Text>
                    </View>
                  )}
                  <View style={styles.foodInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('1.5%') }}>
                      <Text style={[styles.foodName, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
                        {item.food.name}
                      </Text>
                      {isAi && (
                        <View style={[styles.aiBadge, { backgroundColor: `${theme.colors.primary}20` }]}>
                          <Sparkles color={theme.colors.primary} size={wp('3%')} />
                          <Text style={[styles.aiBadgeText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>AI</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.foodCalories, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                      {calories} kcal
                    </Text>
                  </View>
                </View>

                {/* Macro Row Compact */}
                <View style={[styles.compactMacroRow, { backgroundColor: theme.colors.inputBackground }]}>
                  <Text style={[styles.compactMacroText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>P: {protein}g</Text>
                  <Text style={[styles.compactMacroDivider, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>•</Text>
                  <Text style={[styles.compactMacroText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>C: {carbs}g</Text>
                  <Text style={[styles.compactMacroDivider, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>•</Text>
                  <Text style={[styles.compactMacroText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>F: {fat}g</Text>
                </View>

                {/* Quantity Adjustment Premium */}
                <View style={styles.quantityRow}>
                  <TouchableOpacity
                    style={[styles.unitSelector, { backgroundColor: theme.colors.inputBackground }]}
                    onPress={() => toggleUnit(index)}
                  >
                    <Text style={[styles.unitText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]} numberOfLines={1}>
                      {item.unit === 'serving' ? item.food.default_serving.name : t('common.grams', { defaultValue: 'grams' })}
                    </Text>
                    <ChevronDown color={theme.colors.subText} size={wp('4%')} style={{ marginLeft: wp('1%') }} />
                  </TouchableOpacity>

                  <View style={[styles.servingsStepper, { backgroundColor: theme.colors.inputBackground }]}>
                    <TouchableOpacity onPress={() => adjustQuantity(index, item.unit === 'serving' ? -1 : -10)} style={styles.stepperBtn}>
                      <Minus color={theme.colors.text} size={wp('4.5%')} />
                    </TouchableOpacity>
                    <TextInput
                      style={[styles.stepperInput, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}
                      keyboardType="numeric"
                      value={item.quantity === 0 ? '' : item.quantity.toString()}
                      onChangeText={(val) => updateQuantity(index, val)}
                    />
                    <TouchableOpacity onPress={() => adjustQuantity(index, item.unit === 'serving' ? 1 : 10)} style={styles.stepperBtn}>
                      <Plus color={theme.colors.text} size={wp('4.5%')} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* AI Ingredients Preview */}
                {isAi && aiIngredients.length > 0 && (
                  <View style={[styles.ingredientsSection, { borderTopColor: theme.colors.inputBorder }]}>
                    <Text style={[styles.ingredientsLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
                      {t('AddFoodScreen.detectedIngredients', { defaultValue: 'DETECTED INGREDIENTS' })}
                    </Text>
                    {aiIngredients.map((ing: ScannedIngredient, i: number) => (
                      <View key={i} style={styles.ingredientRow}>
                        <View style={[styles.ingIconCircle, { backgroundColor: theme.colors.inputBackground }]}>
                          <Text style={{ fontSize: wp('5%') }}>{ing.emoji || '🥗'}</Text>
                        </View>
                        <View style={styles.ingInfoDetails}>
                          <Text style={[styles.ingName, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>
                            {ing.name}
                          </Text>
                          <Text style={[styles.ingMeta, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                            {ing.quantity} · P:{ing.protein}g C:{ing.carbs}g F:{ing.fat}g
                          </Text>
                        </View>
                        <Text style={[styles.ingCalories, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{ing.calories} kcal</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom Bar Premium */}
      <LinearGradient
        colors={['transparent', theme.colors.background]}
        style={styles.bottomBarWrapper}
        pointerEvents="box-none"
      >
        <TouchableOpacity style={[styles.confirmBtn, { shadowColor: theme.colors.primary }]} onPress={handleConfirmLog}>
          <LinearGradient
            colors={[theme.colors.primary, theme.colors.primary]}
            style={styles.confirmBtnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <CheckCircle color="#FFF" size={wp('5.5%')} style={{ marginRight: wp('2%') }} />
            <Text style={[styles.confirmBtnText, { fontFamily: theme.fonts?.bold }]}>
              {t('AddFoodScreen.confirm_log', { defaultValue: 'Confirm & Log' })}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </LinearGradient>

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title="Food Logged!"
        message={`Successfully logged ${foods.length} item${foods.length > 1 ? 's' : ''} to ${mealName}.`}
        icon="success"
        variant="success"
        actions={[{ label: 'Awesome', onPress: finishLogging }]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('1.5%'),
  },
  backBtn: { width: wp('10%'), height: wp('10%'), justifyContent: 'center' },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: wp('5%'), letterSpacing: -0.3, marginBottom: 2 },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: wp('1.5%') },
  subtitleText: { fontSize: wp('3.2%') },

  scrollContent: { paddingHorizontal: wp('5%'), paddingBottom: hp('20%'), paddingTop: hp('1%') },

  heroCard: {
    borderRadius: wp('6%'),
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: hp('3%'),
  },
  heroInner: { padding: wp('5%') },
  heroTitle: { fontSize: wp('4.5%') },
  balanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    borderRadius: wp('4%'),
    gap: wp('1.5%'),
  },
  greenDot: { width: 6, height: 6, borderRadius: 3 },
  balanceText: { fontSize: wp('3%') },
  totalCaloriesVal: { fontSize: wp('9%'), letterSpacing: -1, lineHeight: wp('10%') },
  totalCaloriesLabel: { fontSize: wp('4%'), marginBottom: wp('1.5%') },

  macroList: { gap: hp('1.2%') },
  macroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  macroIconLabel: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), width: wp('20%') },
  bloodDrop: { width: wp('2.8%'), height: wp('3.5%'), borderTopLeftRadius: wp('2%'), borderTopRightRadius: wp('2%'), borderBottomLeftRadius: wp('1.8%'), borderBottomRightRadius: wp('1.8%'), marginLeft: wp('0.5%') },
  macroLabel: { fontSize: wp('3.5%') },
  macroGrams: { fontSize: wp('3.8%'), width: wp('15%'), textAlign: 'right' },

  itemsHeader: { marginBottom: hp('1.5%'), paddingHorizontal: wp('1%') },
  itemsTitle: { fontSize: wp('4.2%') },

  foodCard: {
    borderRadius: wp('5%'),
    borderWidth: 1,
    padding: wp('4%'),
    marginBottom: hp('2%'),
  },
  foodCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: hp('1.5%') },
  foodImage: { width: wp('14%'), height: wp('14%'), borderRadius: wp('3.5%'), marginRight: wp('3.5%') },
  foodEmojiCircle: { width: wp('14%'), height: wp('14%'), borderRadius: wp('3.5%'), alignItems: 'center', justifyContent: 'center', marginRight: wp('3.5%') },
  foodInfo: { flex: 1 },
  foodName: { fontSize: wp('4.5%'), flexShrink: 1, letterSpacing: -0.2 },
  aiBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: wp('2%'), paddingVertical: 2, borderRadius: 20, gap: wp('1%') },
  aiBadgeText: { fontSize: wp('2.8%') },
  foodCalories: { fontSize: wp('3.5%'), marginTop: hp('0.5%') },

  compactMacroRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: wp('3%'), paddingVertical: hp('0.8%'), borderRadius: wp('2%'), marginBottom: hp('2%') },
  compactMacroText: { fontSize: wp('3.2%') },
  compactMacroDivider: { fontSize: wp('3.2%'), marginHorizontal: wp('2%') },

  quantityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unitSelector: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: wp('3.5%'), paddingVertical: hp('1.2%'), borderRadius: wp('2.5%'), flex: 1, marginRight: wp('3%') },
  unitText: { fontSize: wp('3.5%'), flexShrink: 1 },
  servingsStepper: { flexDirection: 'row', alignItems: 'center', borderRadius: wp('2.5%') },
  stepperBtn: { paddingHorizontal: wp('3.5%'), paddingVertical: hp('1.2%') },
  stepperInput: { fontSize: wp('4%'), width: wp('12%'), textAlign: 'center', padding: 0 },

  ingredientsSection: { borderTopWidth: 1, marginTop: hp('2%'), paddingTop: hp('2%') },
  ingredientsLabel: { fontSize: wp('3%'), letterSpacing: 0.8, marginBottom: hp('1.5%'), marginLeft: wp('1%') },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', marginBottom: hp('1.5%') },
  ingIconCircle: { width: wp('10%'), height: wp('10%'), borderRadius: wp('5%'), alignItems: 'center', justifyContent: 'center', marginRight: wp('3%') },
  ingInfoDetails: { flex: 1 },
  ingName: { fontSize: wp('3.8%'), marginBottom: 2 },
  ingMeta: { fontSize: wp('3%') },
  ingCalories: { fontSize: wp('3.5%') },

  bottomBarWrapper: { position: 'absolute', bottom: 0, width: '100%', paddingHorizontal: wp('5%'), paddingTop: hp('4%'), paddingBottom: hp('4%') },
  confirmBtn: { width: '100%', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
  confirmBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: hp('7%'), borderRadius: wp('4%') },
  confirmBtnText: { color: '#FFF', fontSize: wp('4.5%') },
});

export default AddFoodReviewScreen;
