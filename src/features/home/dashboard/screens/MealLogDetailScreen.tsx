import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Platform,
  Image,
  ImageSourcePropType,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Trash2, Wheat, Dumbbell, Flame } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useMealLogDetails } from '../hooks/useMealLogDetails';
import { database } from '../../../../database';
import FoodLog from '../../../../database/models/FoodLog';
import Food from '../../../../database/models/Food';
import { foodLocalService } from '../../../../features/food/services/foodLocalService';
import { Q } from '@nozbe/watermelondb';
import AppAlert from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';

// ─── Meal icon PNG map (same as MealLog) ──────────────────────────────────────────
const MEAL_ICONS: Record<string, ImageSourcePropType> = {
  breakfast: require('../../../../assets/icons/brekfast.png'),
  lunch:     require('../../../../assets/icons/lunch.png'),
  dinner:    require('../../../../assets/icons/Dinner.png'),
  snacks:    require('../../../../assets/icons/snacks.png'),
};

const MealLogDetailScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const mealName    = route.params?.mealName    || 'Breakfast';
  const mealNameKey = route.params?.mealNameKey  || mealName.toLowerCase();
  const mealEmoji   = route.params?.mealEmoji   || '🍽️';
  const mealTotal   = route.params?.mealTotal   || 0;

  const mealIcon = MEAL_ICONS[mealNameKey];

  const { foods, calories, carbs, protein, fat } = useMealLogDetails(mealName);

  const [itemToDelete, setItemToDelete] = useState<FoodLog | null>(null);
  const [isDeleteAlertVisible, setDeleteAlertVisible] = useState(false);

  // ── Navigate to food detail with full FoodItem from DB ──────────────────────
  const handleFoodPress = async (item: FoodLog) => {
    try {
      // 1) Construct a synthetic FoodItem based exactly on the current FoodLog values.
      const foodObj: FoodItem = {
        id: item.foodId,
        name: item.name,
        emoji: item.emoji || '🍽️',
        category: 'Logged',
        base: { unit: 'g', qty: item.gramsEaten > 0 ? item.gramsEaten : 100 },
        nutrition: {
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
        },
        default_serving: { name: 'serving', grams: item.gramsEaten > 0 ? item.gramsEaten : 100 },
        is_verified: false,
        tags: [],
        searchTerms: [],
        regions: [],
      };

      // 2) If it's an AI dish, we still fetch the original DB entry *only* to carry over
      // the ingredients list and image (stored in searchTerms/tags). We do not overwrite the macros.
      if (item.foodId?.startsWith('ai_dish_')) {
        const foodsCollection = database.collections.get<Food>('foods');
        const results = await foodsCollection.query(Q.where('remote_id', item.foodId)).fetch();
        if (results.length > 0) {
          foodObj.tags = results[0].tags ? JSON.parse(results[0].tags) : [];
          foodObj.searchTerms = results[0].searchTerms ? JSON.parse(results[0].searchTerms) : [];
        }
      }

      navigation.navigate('FoodDetailScreen', { food: foodObj, isHistory: true, loggedGrams: item.gramsEaten, logId: item.id });
    } catch (err) {
      Logger.error('[MealLogDetailScreen] handleFoodPress failed:', err);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Could not load food details.' });
    }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setDeleteAlertVisible(false);
    try {
      await database.write(async () => {
        await itemToDelete.destroyPermanently();
      });
      Toast.show({ type: 'success', text1: 'Deleted', text2: 'Food removed from log.' });
    } catch (e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to delete food.' });
    }
    setItemToDelete(null);
  };

  const renderFoodLog = ({ item }: { item: FoodLog }) => {
    const isAiScanned = item.foodId?.startsWith('ai_dish_');
    return (
      <TouchableOpacity
        style={[styles.foodCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
        activeOpacity={0.7}
        onPress={() => handleFoodPress(item)}
      >
        {/* Avatar: real image for AI, emoji for regular */}
        <View style={[styles.foodEmojiWrapper, { backgroundColor: theme.colors.background }]}>
          <Text style={{ fontSize: wp('6%') }}>{item.emoji}</Text>
        </View>

        <View style={styles.foodInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('1.5%') }}>
            <Text style={[styles.foodName, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
              {item.name}
            </Text>
            {isAiScanned && (
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>✨ AI</Text>
              </View>
            )}
          </View>

          {/* Premium Inline Macros */}
          <View style={styles.inlineMacrosRow}>
            <Text style={[styles.inlineMacro, { backgroundColor: '#f9731615', color: '#f97316' }]}>
              🔥 {item.calories}
            </Text>
            <Text style={[styles.inlineMacro, { backgroundColor: '#6366f115', color: '#6366f1' }]}>
              💪 {item.protein}g
            </Text>
            <Text style={[styles.inlineMacro, { backgroundColor: '#f59e0b15', color: '#f59e0b' }]}>
              🌾 {item.carbs}g
            </Text>
            <Text style={[styles.inlineMacro, { backgroundColor: '#ec489915', color: '#ec4899' }]}>
              🥑 {item.fat}g
            </Text>
          </View>
          <Text style={[styles.foodGrams, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            Amount: {item.gramsEaten}g
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => { setItemToDelete(item); setDeleteAlertVisible(true); }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.deleteBtn}
        >
          <Trash2 color={theme.colors.error || '#ef4444'} size={wp('5%')} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const percentage = mealTotal > 0 ? Math.min((calories / mealTotal) * 100, 100) : 0;
  const isOverBudget = calories > mealTotal;
  const progressColor = isOverBudget ? '#ef4444' : theme.colors.primary;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('8%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {String(t(`Home.${mealName.toLowerCase()}`, mealName))}
        </Text>
        <View style={{ width: wp('8%') }} />
      </View>

      <FlatList
        data={foods}
        extraData={calories}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hp('15%') }}
        ListHeaderComponent={
          <>
            {/* Hero Progress Card */}
            <View style={[styles.heroCard, { backgroundColor: theme.colors.card }]}>
              <View style={[styles.heroEmojiWrapper, { backgroundColor: theme.colors.primary + '15', overflow: 'hidden' }]}>
                {mealIcon ? (
                  <Image
                    source={mealIcon}
                    style={styles.mealHeroImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={{ fontSize: wp('12%') }}>{mealEmoji}</Text>
                )}
              </View>
              <Text style={[styles.heroCalories, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {calories} <Text style={[styles.heroKcal, { color: theme.colors.subText }]}>/ {mealTotal} kcal</Text>
              </Text>
              <View style={[styles.progressBarBg, { backgroundColor: theme.colors.inputBorder }]}>
                <View style={[styles.progressBarFill, { width: `${percentage}%`, backgroundColor: progressColor }]} />
              </View>
              {isOverBudget && (
                <Text style={[styles.overBudgetText, { color: '#ef4444', fontFamily: theme.fonts?.medium }]}>
                  You're {calories - mealTotal} kcal over your plan for {mealName}!
                </Text>
              )}
            </View>

            {/* Macros Grid */}
            <View style={styles.macrosGrid}>
              <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
                <View style={[styles.macroIconBg, { backgroundColor: '#f59e0b20' }]}>
                  <Wheat color="#f59e0b" size={wp('4%')} />
                </View>
                <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{carbs}g</Text>
                <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Carbs</Text>
              </View>
              <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
                <View style={[styles.macroIconBg, { backgroundColor: '#6366f120' }]}>
                  <Dumbbell color="#6366f1" size={wp('4%')} />
                </View>
                <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{protein}g</Text>
                <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Protein</Text>
              </View>
              <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
                <View style={[styles.macroIconBg, { backgroundColor: '#ec489920' }]}>
                  <Text style={{ fontSize: wp('3.5%') }}>🥑</Text>
                </View>
                <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{fat}g</Text>
                <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Fat</Text>
              </View>
            </View>

            {/* List Header */}
            <Text style={[styles.listHeader, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              Logged Foods
            </Text>
          </>
        }
        renderItem={renderFoodLog}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={{ fontSize: wp('15%'), marginBottom: hp('2%') }}>🍽️</Text>
            <Text style={[styles.emptyText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>No foods logged yet!</Text>
            <Text style={[styles.emptySubText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              Tap the button below to add your first food for {mealName}.
            </Text>
          </View>
        }
      />

      {/* Floating Action Button */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        activeOpacity={0.8}
        onPress={() => navigation.navigate(ScreenNames.AddFoodScreen, { mealName })}
      >
        <Plus color="#FFF" size={wp('6%')} />
        <Text style={[styles.fabText, { fontFamily: theme.fonts?.bold }]}>Add Food</Text>
      </TouchableOpacity>

      <AppAlert
        visible={isDeleteAlertVisible}
        title="Remove Food"
        message="Are you sure you want to remove this food from your log?"
        icon="warning"
        variant="warning"
        cancelable={true}
        onClose={() => { setDeleteAlertVisible(false); setItemToDelete(null); }}
        actionLayout="horizontal"
        actions={[
          { label: 'Cancel', type: 'secondary', onPress: () => { setDeleteAlertVisible(false); setItemToDelete(null); } },
          { label: 'Remove', type: 'danger', onPress: confirmDelete }
        ]}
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
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
  },
  headerTitle: { fontSize: wp('5.5%') },
  
  heroCard: {
    marginHorizontal: wp('5%'),
    marginTop: hp('1%'),
    padding: wp('6%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 5,
  },
  heroEmojiWrapper: {
    width: wp('22%'),
    height: wp('22%'),
    borderRadius: wp('11%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('2%'),
    overflow: 'hidden',
  },
  mealHeroImage: {
    width: '100%',
    height: '100%',
  },
  heroCalories: {
    fontSize: wp('9%'),
    marginBottom: hp('2%'),
  },
  heroKcal: {
    fontSize: wp('4.5%'),
  },
  progressBarBg: {
    width: '100%',
    height: hp('1.2%'),
    borderRadius: hp('0.6%'),
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: hp('0.6%'),
  },
  overBudgetText: {
    marginTop: hp('1.5%'),
    fontSize: wp('3.5%'),
    textAlign: 'center',
  },

  macrosGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: wp('5%'),
    marginTop: hp('2%'),
    marginBottom: hp('4%'),
  },
  macroCard: {
    width: wp('28%'),
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  macroIconBg: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('1%'),
  },
  macroValue: {
    fontSize: wp('4.5%'),
    marginBottom: hp('0.2%'),
  },
  macroLabel: {
    fontSize: wp('3.2%'),
  },

  listHeader: {
    fontSize: wp('5%'),
    marginHorizontal: wp('5%'),
    marginBottom: hp('2%'),
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3.5%'),
    marginHorizontal: wp('5%'),
    marginBottom: hp('1.5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  foodEmojiWrapper: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  foodInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  foodName: {
    fontSize: wp('4.5%'),
    marginBottom: hp('0.2%'),
  },
  inlineMacrosRow: {
    flexDirection: 'row',
    gap: wp('1.5%'),
    marginTop: hp('0.5%'),
    marginBottom: hp('0.3%'),
    flexWrap: 'wrap',
  },
  inlineMacro: {
    fontSize: wp('2.8%'),
    paddingHorizontal: wp('1.5%'),
    paddingVertical: 2,
    borderRadius: wp('1%'),
    fontFamily: 'Inter-SemiBold',
    overflow: 'hidden',
  },
  foodGrams: {
    fontSize: wp('3%'),
    marginTop: hp('0.2%'),
  },
  deleteBtn: {
    padding: wp('2%'),
  },
  aiBadge: {
    backgroundColor: '#8b5cf620',
    paddingHorizontal: wp('2%'),
    paddingVertical: 2,
    borderRadius: 20,
  },
  aiBadgeText: {
    fontSize: wp('2.8%'),
    color: '#8b5cf6',
    fontWeight: '700',
  },
  
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: hp('5%'),
    paddingHorizontal: wp('10%'),
  },
  emptyText: {
    fontSize: wp('5%'),
    marginBottom: hp('1%'),
  },
  emptySubText: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
    lineHeight: wp('5%'),
  },

  fab: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? hp('5%') : hp('3%'),
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp('6%'),
    paddingVertical: hp('1.8%'),
    borderRadius: hp('3%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  fabText: {
    color: '#FFF',
    fontSize: wp('4.5%'),
    marginLeft: wp('2%'),
  },
});

export default MealLogDetailScreen;
