import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  Platform,
  TextInput,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, CheckCircle2, Pencil, ChevronRight, Info, Trash2, Maximize, Flame, Dumbbell, Wheat, Sparkles, Lock, Plus, Minus } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, { Circle, G } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppAlert from '../../../../components/AppAlert';
import { EditIngredientModal } from '../../../../components/EditIngredientModal';
import { useAppTheme } from '../../../../theme/ThemeContext';
import { useTranslation } from 'react-i18next';
import { analyzeFoodImage, ScanResult, ScannedIngredient } from '../../../../services/AiScannerService';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import { foodLocalService } from '../../services/foodLocalService';
import { Logger } from '../../../../utils/logger';
import { ReviewService } from '../../../../services/ReviewService';

// ─── Loading Animation ────────────────────────────────────────────────────────

const DUMMY_ITEMS = [
  { name: 'Primary Component', finalDetails: 'Estimating portions...', icon: '🥘' },
  { name: 'Secondary Ingredients', finalDetails: 'Analyzing components...', icon: '🥗' },
  { name: 'Sauces & Dressings', finalDetails: 'Checking density...', icon: '🥣' },
  { name: 'Cooking Oils', finalDetails: 'Estimating fats...', icon: '🧈' },
  { name: 'Caloric Value', finalDetails: 'Calculating energy...', icon: '🔥' },
  { name: 'Macronutrients', finalDetails: 'Balancing P/C/F...', icon: '📊' },
  { name: 'Micronutrients', finalDetails: 'Detecting fiber & sugars...', icon: '✨' },
];

const LoadingView = ({ imageUri, onBack }: { imageUri?: string; onBack: () => void }) => {
  const [completedCount, setCompletedCount] = useState(0);
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  useEffect(() => {
    const interval = setInterval(() => {
      setCompletedCount(c => (c < DUMMY_ITEMS.length ? c + 1 : c));
    }, 1200);
    return () => clearInterval(interval);
  }, []);

  return (
    <View style={[loadStyles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={loadStyles.header}>
        <TouchableOpacity onPress={onBack} style={[loadStyles.backBtn, { backgroundColor: theme.colors.inputBackground }]} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('6.5%')} />
        </TouchableOpacity>
        <Text style={[loadStyles.headerTitle, { color: theme.colors.text }]}>
          {t('AiScannerScreen.identifyingFood', { defaultValue: 'Identifying Food' })}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>
      
      <View style={loadStyles.poweredByContainer}>
        <Sparkles color={theme.colors.primary} size={wp('3.5%')} />
        <Text style={[loadStyles.poweredByText, { color: theme.colors.primary }]}>
          {t('AiScannerScreen.poweredByAi', { defaultValue: 'Powered by AI' })}
        </Text>
      </View>

      {/* Hero Image */}
      <View style={loadStyles.heroContainer}>
        <View style={[loadStyles.glowBackdrop, { backgroundColor: theme.colors.primary, shadowColor: theme.colors.primary }]} />
        <View style={[loadStyles.imageWrapper, { borderColor: theme.colors.primary }]}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={loadStyles.circularImage} resizeMode="cover" />
          ) : (
            <View style={[loadStyles.circularImage, { backgroundColor: theme.colors.card }]} />
          )}
          <View style={loadStyles.scanLine} />
        </View>
      </View>

      <Text style={[loadStyles.identifyingText, { color: theme.colors.text }]}>
        {t('AiScannerScreen.identifyingItems', { count: DUMMY_ITEMS.length, defaultValue: 'Identifying {{count}} items' })}
      </Text>
      <Text style={[loadStyles.identifyingSub, { color: theme.colors.subText }]}>
        {t('AiScannerScreen.pleaseWait', { defaultValue: 'Please wait while we analyze your meal' })}
      </Text>

      {/* List */}
      <ScrollView contentContainerStyle={loadStyles.listContainer} showsVerticalScrollIndicator={false}>
         {DUMMY_ITEMS.map((item, index) => {
           const isComplete = index < completedCount;
           return (
             <View key={index} style={[loadStyles.itemCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
               <View style={[loadStyles.itemIconWrapper, { backgroundColor: theme.colors.inputBackground }]}>
                  <Text style={{fontSize: wp('6%')}}>{item.icon}</Text>
               </View>
               <View style={loadStyles.itemTexts}>
                 <Text style={[loadStyles.itemName, { color: theme.colors.text }]}>{item.name}</Text>
                 <Text style={[loadStyles.itemDetails, { color: isComplete ? theme.colors.subText : theme.colors.primary, opacity: isComplete ? 1 : 0.8 }]}>
                   {isComplete ? item.finalDetails : t('AiScannerScreen.analyzing', { defaultValue: 'Analyzing...' })}
                 </Text>
               </View>
               <View style={loadStyles.statusIcon}>
                 {isComplete ? (
                   <CheckCircle2 color={theme.colors.primary} size={wp('5.5%')} />
                 ) : (
                   <ActivityIndicator color={theme.colors.primary} size="small" />
                 )}
               </View>
             </View>
           )
         })}
      </ScrollView>

      {/* Footer Lock */}
      <View style={[loadStyles.footerLock, { backgroundColor: theme.colors.card, borderColor: `${theme.colors.primary}33` }]}>
        <Lock color={theme.colors.primary} size={wp('4.5%')} />
        <Text style={[loadStyles.footerText, { color: theme.colors.subText }]}>
          {t('AiScannerScreen.footerLockMsg', { defaultValue: 'AI is identifying ingredients and estimating nutrition information' })}
        </Text>
      </View>
    </View>
  );
};

const loadStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505', width: '100%' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    marginBottom: hp('1%'),
  },
  backBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    backgroundColor: '#1A1A24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#FFF',
    fontSize: wp('5%'),
    fontWeight: '700',
  },
  poweredByContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('3%'),
    gap: wp('1.5%'),
  },
  poweredByText: {
    color: '#8B5CF6',
    fontSize: wp('3.5%'),
    fontWeight: '600',
  },
  heroContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('4%'),
  },
  glowBackdrop: {
    position: 'absolute',
    width: wp('60%'),
    height: wp('60%'),
    borderRadius: wp('30%'),
    backgroundColor: '#8B5CF6',
    opacity: 0.15,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 50,
    elevation: 20,
  },
  imageWrapper: {
    width: wp('55%'),
    height: wp('55%'),
    borderRadius: wp('27.5%'),
    borderWidth: 2,
    borderColor: '#8B5CF6',
    overflow: 'hidden',
  },
  circularImage: {
    width: '100%',
    height: '100%',
  },
  scanLine: {
    position: 'absolute',
    top: '45%',
    width: '100%',
    height: 2,
    backgroundColor: '#FFF',
    shadowColor: '#FFF',
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
  },
  identifyingText: {
    color: '#FFF',
    fontSize: wp('5.5%'),
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: hp('1%'),
  },
  identifyingSub: {
    color: '#A1A1AA',
    fontSize: wp('3.5%'),
    textAlign: 'center',
    marginBottom: hp('4%'),
  },
  listContainer: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('15%'),
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111115',
    padding: wp('3.5%'),
    borderRadius: wp('4%'),
    marginBottom: hp('1.5%'),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  itemIconWrapper: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    backgroundColor: '#1A1A24',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  itemTexts: {
    flex: 1,
    justifyContent: 'center',
  },
  itemName: {
    color: '#FFF',
    fontSize: wp('4%'),
    fontWeight: '600',
    marginBottom: hp('0.5%'),
  },
  itemDetails: {
    color: '#A1A1AA',
    fontSize: wp('3.2%'),
  },
  statusIcon: {
    marginLeft: wp('2%'),
  },
  footerLock: {
    position: 'absolute',
    bottom: hp('3%'),
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111115',
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    width: wp('90%'),
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  footerText: {
    color: '#A1A1AA',
    fontSize: wp('3%'),
    marginLeft: wp('3%'),
    flex: 1,
    lineHeight: wp('4%'),
  }
});

// ─── Donut Chart ──────────────────────────────────────────────────────────────

const DonutChart = ({ calories, protein, carbs, fat, theme }: any) => {
  const radius = wp('12.5%');
  const strokeWidth = wp('3.5%');
  const circumference = 2 * Math.PI * radius;

  const total = protein + carbs + fat;
  const pPct = total ? protein / total : 0;
  const cPct = total ? carbs / total : 0;
  const fPct = total ? fat / total : 0;

  const pDash = pPct * circumference;
  const cDash = cPct * circumference;
  const fDash = fPct * circumference;

  const gap = total > 0 ? 6 : 0;

  return (
    <View style={donutStyles.container}>
      <Svg width={radius * 2 + strokeWidth} height={radius * 2 + strokeWidth}>
        <G rotation="-90" origin={`${radius + strokeWidth / 2}, ${radius + strokeWidth / 2}`}>
          <Circle
            cx={radius + strokeWidth / 2}
            cy={radius + strokeWidth / 2}
            r={radius}
            stroke={theme.colors.inputBackground}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {total > 0 && (
            <>
              {/* Protein - Purple */}
              <Circle
                cx={radius + strokeWidth / 2}
                cy={radius + strokeWidth / 2}
                r={radius}
                stroke="#8B5CF6"
                strokeWidth={strokeWidth}
                strokeDasharray={`${Math.max(0, pDash - gap)} ${circumference}`}
                strokeDashoffset={0}
                strokeLinecap="round"
                fill="none"
              />
              {/* Carbs - Orange */}
              <Circle
                cx={radius + strokeWidth / 2}
                cy={radius + strokeWidth / 2}
                r={radius}
                stroke="#F97316"
                strokeWidth={strokeWidth}
                strokeDasharray={`${Math.max(0, cDash - gap)} ${circumference}`}
                strokeDashoffset={-pDash}
                strokeLinecap="round"
                fill="none"
              />
              {/* Fat - Pink */}
              <Circle
                cx={radius + strokeWidth / 2}
                cy={radius + strokeWidth / 2}
                r={radius}
                stroke="#EC4899"
                strokeWidth={strokeWidth}
                strokeDasharray={`${Math.max(0, fDash - gap)} ${circumference}`}
                strokeDashoffset={-(pDash + cDash)}
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}
        </G>
      </Svg>
      <View style={donutStyles.centerText}>
        <Text style={[donutStyles.caloriesVal, { color: theme.colors.text }]}>{calories}</Text>
        <Text style={[donutStyles.caloriesLabel, { color: theme.colors.subText }]}>kcal</Text>
      </View>
    </View>
  );
};

const donutStyles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
  centerText: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  caloriesVal: { color: '#FFF', fontSize: wp('6.5%'), fontWeight: '900', letterSpacing: -0.5 },
  caloriesLabel: { color: '#A1A1AA', fontSize: wp('3.5%'), fontWeight: '600' },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

const AiScannerScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const { imageUri, imageBase64, mealName, selectedDateStr } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorAlert, setErrorAlert] = useState<{ title: string; message: string } | null>(null);
  const [successAlert, setSuccessAlert] = useState(false);
  const [isImageViewVisible, setImageViewVisible] = useState(false);

  const [editingIngredient, setEditingIngredient] = useState<ScannedIngredient | null>(null);
  const [editingIndex, setEditingIndex] = useState<number>(-1);
  const [servings, setServings] = useState<number>(1);
  const dishNameInputRef = useRef<TextInput>(null);

  const cachedBase64Ref = useRef<string | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (imageBase64) {
      cachedBase64Ref.current = imageBase64;
      runScan(imageBase64);
    } else {
      setErrorAlert({ title: 'No Image', message: 'No image data was provided. Please try scanning again.' });
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runScan = async (base64: string) => {
    setLoading(true);
    setResult(null);
    fadeAnim.setValue(0);
    try {
      const scanResult = await analyzeFoodImage(base64);
      setResult(scanResult);
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    } catch (error: any) {
      Logger.error('[AiScannerScreen] Scan failed:', error);
      const msg: string = error?.message || '';
      let title = 'Scan Failed';
      let message = 'Could not analyze the image. Please try again.';

      if (msg.startsWith('NOT_FOOD:')) {
        title = '🚫 Not Food';
        message = msg.replace('NOT_FOOD:', '').trim() || 'Please scan an actual food or meal photo.';
      } else if (msg.includes('503') || msg.toLowerCase().includes('unavailable') || msg.toLowerCase().includes('high demand')) {
        title = 'AI is Busy 🔄';
        message = 'Gemini AI is experiencing high demand right now. Wait a few seconds and tap Retry.';
      } else if (msg.includes('429') || msg.toLowerCase().includes('quota')) {
        title = 'Quota Reached';
        message = 'You have reached the API rate limit. Please wait a minute and try again.';
      } else if (msg.toLowerCase().includes('network') || msg.toLowerCase().includes('internet')) {
        title = 'No Internet';
        message = 'Check your internet connection and try again.';
      } else if (msg.toLowerCase().includes('empty')) {
        title = 'No Food Detected';
        message = 'Could not detect any food in the image. Try a different angle or better lighting.';
      }
      setErrorAlert({ title, message });
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setErrorAlert(null);
    if (cachedBase64Ref.current) {
      runScan(cachedBase64Ref.current);
    } else {
      navigation.goBack();
    }
  };

  const buildDishFoodItem = (scan: ScanResult): FoodItem => {
    const id = `ai_dish_${Date.now()}`;
    const totalGrams = ((scan.ingredients || []).reduce((sum, ing) => sum + (ing.grams || 0), 0) * servings) || (300 * servings);
    return {
      id,
      name: scan.dishName || 'Unknown Dish',
      category: 'AI Scanned',
      emoji: scan.dishEmoji || '🍽️',
      base: { unit: 'g', qty: Math.round(totalGrams) },
      nutrition: {
        calories: Math.round((scan.totalCalories || 0) * servings),
        protein: Math.round((scan.totalProtein || 0) * servings * 10) / 10,
        carbs: Math.round((scan.totalCarbs || 0) * servings * 10) / 10,
        fat: Math.round((scan.totalFat || 0) * servings * 10) / 10,
        fiber: Math.round((scan.totalFiber || 0) * servings * 10) / 10,
        sugar: Math.round((scan.totalSugars || 0) * servings * 10) / 10,
      },
      default_serving: { name: `${servings} serving${servings !== 1 ? 's' : ''}`, grams: Math.round(totalGrams) },
      is_verified: false,
      tags: ['ai_scanned'],
      searchTerms: [JSON.stringify(scan.ingredients || []), imageUri || ''],
      regions: [],
    };
  };

  const handleDeleteIngredient = (index: number) => {
    if (!result) return;
    const newIngredients = [...(result.ingredients || [])];
    const removed = newIngredients.splice(index, 1)[0];
    if (!removed) return;
    setResult({
      ...result,
      ingredients: newIngredients,
      totalCalories: Math.max(0, (result.totalCalories || 0) - (removed.calories || 0)),
      totalProtein: Math.max(0, (result.totalProtein || 0) - (removed.protein || 0)),
      totalCarbs: Math.max(0, (result.totalCarbs || 0) - (removed.carbs || 0)),
      totalFat: Math.max(0, (result.totalFat || 0) - (removed.fat || 0)),
    });
    setEditingIngredient(null);
    setEditingIndex(-1);
  };

  const handleSaveIngredient = (updatedIngredient: ScannedIngredient) => {
    if (!result || editingIndex === -1) return;
    
    // Unscale before saving to base result
    const unscaledIngredient = {
      ...updatedIngredient,
      grams: Math.round((updatedIngredient.grams || 0) / servings),
      calories: Math.round((updatedIngredient.calories || 0) / servings),
      protein: (updatedIngredient.protein || 0) / servings,
      carbs: (updatedIngredient.carbs || 0) / servings,
      fat: (updatedIngredient.fat || 0) / servings,
      fiber: (updatedIngredient.fiber || 0) / servings,
      sugars: (updatedIngredient.sugars || 0) / servings,
    };

    const newIngredients = [...(result.ingredients || [])];
    const oldIngredient = newIngredients[editingIndex];
    if (!oldIngredient) return;
    newIngredients[editingIndex] = unscaledIngredient;

    setResult({
      ...result,
      ingredients: newIngredients,
      totalCalories: Math.max(0, (result.totalCalories || 0) - (oldIngredient.calories || 0) + (unscaledIngredient.calories || 0)),
      totalProtein: Math.max(0, (result.totalProtein || 0) - (oldIngredient.protein || 0) + (unscaledIngredient.protein || 0)),
      totalCarbs: Math.max(0, (result.totalCarbs || 0) - (oldIngredient.carbs || 0) + (unscaledIngredient.carbs || 0)),
      totalFat: Math.max(0, (result.totalFat || 0) - (oldIngredient.fat || 0) + (unscaledIngredient.fat || 0)),
      totalFiber: Math.max(0, (result.totalFiber || 0) - (oldIngredient.fiber || 0) + (unscaledIngredient.fiber || 0)),
      totalSugars: Math.max(0, (result.totalSugars || 0) - (oldIngredient.sugars || 0) + (unscaledIngredient.sugars || 0)),
    });
    setEditingIngredient(null);
    setEditingIndex(-1);
  };

  const handleAddToLog = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const dishFoodItem = buildDishFoodItem(result);
      await foodLocalService.saveFoodToLocalDB(dishFoodItem);
      
      const dateStr = selectedDateStr || new Date().toISOString().split('T')[0];
      await foodLocalService.logSingleFoodToDailyLog(dishFoodItem, mealName || 'Snacks', dateStr);
      
      useFoodStore.getState().addRecentFood(dishFoodItem);
      
      setSuccessAlert(true);
      
      // Trigger Smart Review check after successful AI Scan logging
      ReviewService.triggerSmartReview('ai_food_scan_logged');
    } catch (err) {
      Logger.error('[AiScannerScreen] Failed to log dish:', err);
      setErrorAlert({ title: 'Save Failed', message: 'Could not log meal. Try again.' });
    } finally {
      setSaving(false);
    }
  };

  const displayCalories = result ? Math.round((result.totalCalories || 0) * servings) : 0;
  const displayProtein = result ? Math.round((result.totalProtein || 0) * servings * 10) / 10 : 0;
  const displayCarbs = result ? Math.round((result.totalCarbs || 0) * servings * 10) / 10 : 0;
  const displayFat = result ? Math.round((result.totalFat || 0) * servings * 10) / 10 : 0;
  const totalMacros = displayProtein + displayCarbs + displayFat;

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, hp('2%')), backgroundColor: theme.colors.background }]}>
      {loading ? (
        <LoadingView imageUri={imageUri} onBack={() => navigation.goBack()} />
      ) : result ? (
        <Animated.View style={[styles.mainWrapper, { opacity: fadeAnim }]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <ChevronLeft color={theme.colors.text} size={wp('7%')} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {t('AiScannerScreen.scanResult', { defaultValue: 'Scan Result ✨' })}
              </Text>
              <View style={styles.subtitleRow}>
                <CheckCircle2 color={theme.colors.success || '#10B981'} size={wp('3.5%')} />
                <Text style={[styles.subtitleText, { color: theme.colors.success || '#10B981', fontFamily: theme.fonts?.medium }]}>
                  {result?.ingredients?.length || 0} {t('AiScannerScreen.itemsDetected', { defaultValue: 'items detected' })}
                </Text>
              </View>
            </View>
            <View style={{ width: wp('10%') }} />
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
            {/* Image Hero Card */}
            <View style={[styles.heroCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <View style={styles.heroImageWrapper}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.heroImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.heroImage, { backgroundColor: theme.colors.inputBackground }]} />
                )}
                {imageUri && (
                  <TouchableOpacity style={styles.heroExpandBtn} onPress={() => setImageViewVisible(true)}>
                    <Maximize color="#FFF" size={wp('4%')} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.heroBottomRow}>
                <View style={styles.heroEmojiCircle}>
                  <Image
                    source={{ uri: imageUri }}
                    style={StyleSheet.absoluteFillObject}
                    blurRadius={10}
                  />
                  <View style={[StyleSheet.absoluteFillObject, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                  <Text style={{ fontSize: wp('7%') }}>{result.dishEmoji || '🍽️'}</Text>
                </View>
                <View style={styles.heroDishInfo}>
                  <View style={styles.heroTitleRow}>
                    <TextInput 
                      ref={dishNameInputRef}
                      style={[styles.heroDishName, { color: theme.colors.text, fontFamily: theme.fonts?.bold, padding: wp('1%'), flexShrink: 1, minWidth: wp('40%'), borderBottomWidth: 1, borderBottomColor: theme.colors.inputBorder }]}
                      value={result?.dishName || ''}
                      onChangeText={(text) => setResult({ ...result, dishName: text })}
                      placeholder="Dish Name"
                      placeholderTextColor={theme.colors.subText}
                      multiline={false}
                    />
                    <TouchableOpacity onPress={() => dishNameInputRef.current?.focus()} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
                      <Pencil color={theme.colors.subText} size={wp('4.5%')} style={{ marginLeft: wp('2%') }} />
                    </TouchableOpacity>
                  </View>
                  <View style={[styles.servingsStepper, { backgroundColor: theme.colors.inputBackground }]}>
                    <TouchableOpacity onPress={() => setServings(s => Math.max(0.25, s - 0.25))} style={styles.stepperBtn}>
                      <Minus color={theme.colors.text} size={wp('4%')} />
                    </TouchableOpacity>
                    <Text style={[styles.stepperText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                      {servings} {t('common.serving', { count: servings, defaultValue: 'serving' })}
                    </Text>
                    <TouchableOpacity onPress={() => setServings(s => s + 0.25)} style={styles.stepperBtn}>
                      <Plus color={theme.colors.text} size={wp('4%')} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            {/* Nutrition Card */}
            <View style={[styles.nutritionCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <View style={styles.donutArea}>
                <DonutChart calories={displayCalories} protein={displayProtein} carbs={displayCarbs} fat={displayFat} theme={theme} />
              </View>
              
              <View style={styles.macrosArea}>
                <View style={[styles.balanceBadge, { backgroundColor: `${theme.colors.success || '#10B981'}25` }]}>
                  <View style={[styles.greenDot, { backgroundColor: theme.colors.success || '#10B981' }]} />
                  <Text style={[styles.balanceText, { color: theme.colors.success || '#10B981', fontFamily: theme.fonts?.medium }]}>
                    {t('AiScannerScreen.macrosBalanced', { defaultValue: 'Macros Balanced' })}
                  </Text>
                </View>

                <View style={styles.macroList}>
                  <View style={styles.macroRow}>
                    <View style={styles.macroIconLabel}>
                      <Flame color="#8B5CF6" size={wp('4%')} fill="#8B5CF6" />
                      <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {t('common.protein', { defaultValue: 'Protein' })}
                      </Text>
                    </View>
                    <Text style={[styles.macroGrams, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{displayProtein}g</Text>
                    <Text style={[styles.macroPct, { color: '#8B5CF6', fontFamily: theme.fonts?.bold }]}>
                      {totalMacros > 0 ? Math.round((displayProtein / totalMacros) * 100) : 0}%
                    </Text>
                  </View>

                  <View style={styles.macroRow}>
                    <View style={styles.macroIconLabel}>
                      <Dumbbell color="#F97316" size={wp('4%')} fill="#F97316" />
                      <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {t('common.carbs', { defaultValue: 'Carbs' })}
                      </Text>
                    </View>
                    <Text style={[styles.macroGrams, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{displayCarbs}g</Text>
                    <Text style={[styles.macroPct, { color: '#F97316', fontFamily: theme.fonts?.bold }]}>
                      {totalMacros > 0 ? Math.round((displayCarbs / totalMacros) * 100) : 0}%
                    </Text>
                  </View>

                  <View style={styles.macroRow}>
                    <View style={styles.macroIconLabel}>
                      <View style={[styles.bloodDrop, { backgroundColor: '#EC4899' }]} />
                      <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {t('common.fat', { defaultValue: 'Fat' })}
                      </Text>
                    </View>
                    <Text style={[styles.macroGrams, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{displayFat}g</Text>
                    <Text style={[styles.macroPct, { color: '#EC4899', fontFamily: theme.fonts?.bold }]}>
                      {totalMacros > 0 ? Math.round((displayFat / totalMacros) * 100) : 0}%
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Ingredients Section */}
            <View style={styles.itemsHeader}>
              <Text style={[styles.itemsTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('AiScannerScreen.itemsDetectedTitle', { defaultValue: 'Items Detected' })} ({result?.ingredients?.length || 0})
              </Text>
            </View>

            <View style={styles.ingredientsList}>
              {result?.ingredients?.map((ing, i) => {
                const scaledIng = {
                  ...ing,
                  grams: Math.round((ing.grams || 0) * servings),
                  calories: Math.round((ing.calories || 0) * servings),
                  protein: Math.round((ing.protein || 0) * servings * 10) / 10,
                  carbs: Math.round((ing.carbs || 0) * servings * 10) / 10,
                  fat: Math.round((ing.fat || 0) * servings * 10) / 10,
                  fiber: Math.round((ing.fiber || 0) * servings * 10) / 10,
                  sugars: Math.round((ing.sugars || 0) * servings * 10) / 10,
                };
                
                return (
                  <TouchableOpacity 
                    key={i} 
                    style={[styles.ingredientRow, { borderBottomColor: theme.colors.inputBorder }]} 
                    activeOpacity={0.7}
                    onPress={() => { setEditingIndex(i); setEditingIngredient(scaledIng); }}
                  >
                    <View style={[styles.ingIconCircle, { backgroundColor: theme.colors.inputBackground }]}>
                      <Text style={{ fontSize: wp('6%') }}>{scaledIng.emoji || '🍽️'}</Text>
                    </View>
                    <View style={styles.ingInfo}>
                      <Text style={[styles.ingName, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>{scaledIng.name}</Text>
                      <Text style={[styles.ingMeta, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>{scaledIng.quantity || '1 portion'}</Text>
                    </View>
                    <Text style={[styles.ingCalories, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{scaledIng.calories} kcal</Text>
                    <ChevronRight color={theme.colors.subText} size={wp('5%')} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Footer CTA */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, hp('2%')), backgroundColor: theme.colors.background, borderTopColor: theme.colors.inputBorder }]}>
            <TouchableOpacity onPress={handleAddToLog} activeOpacity={0.85} disabled={saving} style={styles.ctaWrapper}>
              <LinearGradient
                colors={[theme.colors.primary, theme.colors.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientBtn}
              >
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={[styles.gradientBtnText, { fontFamily: theme.fonts?.bold }]}>
                    {t('AiScannerScreen.addTo', { defaultValue: 'Add to' })} {mealName || 'Lunch'}
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
            
            <View style={styles.disclaimerRow}>
              <Text style={[styles.disclaimerText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                {t('AiScannerScreen.disclaimer', { defaultValue: 'All nutrition values are estimated by AI' })}
              </Text>
              <Info color={theme.colors.subText} size={wp('3.5%')} style={{ marginLeft: wp('1.5%') }} />
            </View>
          </View>
        </Animated.View>
      ) : null}

      <AppAlert
        visible={!!errorAlert}
        title={errorAlert?.title || 'Error'}
        message={errorAlert?.message || ''}
        icon="error"
        variant="error"
        onClose={() => setErrorAlert(null)}
        actionLayout="horizontal"
        actions={[
          { label: 'Cancel', type: 'secondary', onPress: () => { setErrorAlert(null); navigation.goBack(); } },
          { label: 'Retry', type: 'primary', onPress: handleRetry },
        ]}
      />

      <AppAlert
        visible={successAlert}
        title="Food Added!"
        message={`${displayCalories} kcal added to ${mealName || 'Meal'}.`}
        icon="success"
        variant="success"
        onClose={() => {
          setSuccessAlert(false);
          navigation.replace('MainTabNavigator', { screen: 'Home' });
        }}
        actions={[{ label: 'Done', onPress: () => { setSuccessAlert(false); navigation.replace('MainTabNavigator', { screen: 'Home' }); } }]}
      />

      <EditIngredientModal
        visible={!!editingIngredient}
        ingredient={editingIngredient}
        onClose={() => { setEditingIngredient(null); setEditingIndex(-1); }}
        onSave={handleSaveIngredient}
        onDelete={() => handleDeleteIngredient(editingIndex)}
      />

      {imageUri && (
        <Modal visible={isImageViewVisible} transparent={true} animationType="fade">
          <View style={styles.imageViewerContainer}>
            <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
            <TouchableOpacity 
              style={[styles.imageViewerCloseBtn, { top: Math.max(insets.top, hp('4%')) }]} 
              onPress={() => setImageViewVisible(false)}
            >
              <Text style={{ color: '#FFF', fontSize: wp('4.5%'), fontWeight: 'bold' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  mainWrapper: { flex: 1 },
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

  // Hero Card
  heroCard: {
    borderRadius: wp('6%'),
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: hp('2%'),
  },
  heroImageWrapper: { width: '100%', height: hp('22%') },
  heroImage: { width: '100%', height: '100%' },
  heroExpandBtn: {
    position: 'absolute',
    bottom: wp('3%'),
    right: wp('3%'),
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: wp('2%'),
    borderRadius: wp('2.5%'),
  },
  heroBottomRow: { flexDirection: 'row', alignItems: 'center', padding: wp('4%'), gap: wp('3.5%') },
  heroEmojiCircle: {
    width: wp('13%'),
    height: wp('13%'),
    borderRadius: wp('6.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroDishInfo: { flex: 1 },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center' },
  heroDishName: { fontSize: wp('4.5%'), letterSpacing: -0.3 },
  heroDishMeta: { fontSize: wp('3.5%'), marginTop: 2 },
  
  servingsStepper: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    borderRadius: wp('2%'), 
    marginTop: hp('0.5%'),
    alignSelf: 'flex-start',
  },
  stepperBtn: { 
    paddingHorizontal: wp('2%'), 
    paddingVertical: hp('0.5%'),
  },
  stepperText: { 
    fontSize: wp('3.5%'), 
    paddingHorizontal: wp('1.5%'),
  },

  // Nutrition Card
  nutritionCard: {
    flexDirection: 'row',
    borderRadius: wp('6%'),
    borderWidth: 1,
    padding: wp('5%'),
    marginBottom: hp('3%'),
    alignItems: 'center',
  },
  donutArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  macrosArea: { flex: 1.2, paddingLeft: wp('4%') },
  balanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    borderRadius: wp('4%'),
    alignSelf: 'flex-end',
    marginBottom: hp('1.5%'),
    gap: wp('1.5%'),
  },
  greenDot: { width: 6, height: 6, borderRadius: 3 },
  balanceText: { fontSize: wp('3%') },
  macroList: { gap: hp('1.2%') },
  macroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  macroIconLabel: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), width: wp('18%') },
  bloodDrop: { width: wp('2.8%'), height: wp('3.5%'), borderTopLeftRadius: wp('2%'), borderTopRightRadius: wp('2%'), borderBottomLeftRadius: wp('1.8%'), borderBottomRightRadius: wp('1.8%'), marginLeft: wp('0.5%') }, // simple custom shape for fat
  macroLabel: { fontSize: wp('3.5%') },
  macroGrams: { fontSize: wp('3.8%'), width: wp('12%'), textAlign: 'right' },
  macroPct: { fontSize: wp('3.8%'), width: wp('10%'), textAlign: 'right' },

  // Items Section
  itemsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('1.5%'), paddingHorizontal: wp('1%') },
  itemsTitle: { fontSize: wp('4.2%') },
  editAllText: { fontSize: wp('3.8%') },
  
  ingredientsList: { gap: hp('0.5%') },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('2%'),
    borderBottomWidth: 1,
  },
  ingIconCircle: {
    width: wp('11%'),
    height: wp('11%'),
    borderRadius: wp('5.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3.5%'),
  },
  ingInfo: { flex: 1, justifyContent: 'center' },
  ingName: { fontSize: wp('4%'), marginBottom: 2 },
  ingMeta: { fontSize: wp('3.2%') },
  ingCalories: { fontSize: wp('3.8%'), marginRight: wp('3%') },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    borderTopWidth: 1,
  },
  ctaWrapper: { width: '100%', marginBottom: hp('1.5%') },
  gradientBtn: {
    width: '100%',
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientBtnText: { color: '#FFF', fontSize: wp('4.5%') },
  disclaimerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  disclaimerText: { fontSize: wp('3.2%') },

  // Image Viewer
  imageViewerContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  imageViewerCloseBtn: { position: 'absolute', right: wp('5%'), padding: wp('3%'), backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: wp('4%') },
});

export default AiScannerScreen;
