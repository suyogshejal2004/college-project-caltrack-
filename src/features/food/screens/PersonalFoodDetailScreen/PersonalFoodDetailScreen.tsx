import React, { useState } from 'react';
import { Q } from '@nozbe/watermelondb';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Heart, Minus, Plus, CheckCircle2, ChevronDown, Trash2, Edit3 } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import { database } from '../../../../database';
import Food from '../../../../database/models/Food';
import AppAlert from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';

const PersonalFoodDetailScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const { addToBasket, favorites, toggleFavorite: toggleGlobalFavorite } = useFoodStore();

  const food: FoodItem = route.params?.food || {
    id: 'unknown',
    name: 'Unknown Food',
    emoji: '🍽️',
    base: { qty: 100, unit: 'g' },
    nutrition: { calories: 0, carbs: 0, protein: 0, fat: 0 },
    default_serving: { name: '1 serving', grams: 100 },
    is_verified: true,
  };

  const isFavorite = favorites.some((f) => f.id === food.id);
  const [showFavToast, setShowFavToast] = useState(false);
  const [isDeleteAlertVisible, setDeleteAlertVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [quantity, setQuantity] = useState<number>(food.default_serving.qty || 1);
  const [unit, setUnit] = useState<'serving' | 'grams'>('serving');

  const updateQuantity = (val: string) => {
    const num = parseFloat(val);
    setQuantity(isNaN(num) ? 0 : num);
  };

  const adjustQuantity = (amount: number) => {
    setQuantity((prev) => Math.max(0, parseFloat((prev + amount).toFixed(2))));
  };

  const toggleUnit = () => {
    if (unit === 'serving') {
      setUnit('grams');
      setQuantity(food.default_serving.grams * quantity);
    } else {
      setUnit('serving');
      setQuantity(parseFloat((quantity / food.default_serving.grams).toFixed(2)));
    }
  };

  const handleToggleFavorite = () => {
    toggleGlobalFavorite(food);
    if (!isFavorite) {
      setShowFavToast(true);
      setTimeout(() => setShowFavToast(false), 2000);
    }
  };

  const handleDelete = () => {
    setDeleteAlertVisible(true);
  };

  const confirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteAlertVisible(false);
    try {
      const foodsCollection = database.collections.get<Food>('foods');
      const dbFoods = await foodsCollection.query(Q.where('remote_id', food.id)).fetch();
      const target = dbFoods[0];
      
      if (target) {
        await database.write(async () => {
          await target.destroyPermanently();
        });
        Toast.show({ type: 'success', text1: 'Deleted', text2: 'Custom food deleted successfully.' });
        navigation.goBack();
      } else {
        setIsDeleting(false);
        Toast.show({ type: 'error', text1: 'Error', text2: 'Food not found in local database.' });
      }
    } catch (error) {
      setIsDeleting(false);
      Logger.error(error);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to delete food.' });
    }
  };

  const handleAddToCart = () => {
    if (quantity <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Quantity', text2: 'Please enter a quantity greater than zero.' });
      return;
    }
    addToBasket({ food, quantity, unit });
    Toast.show({ type: 'success', text1: 'Added!', text2: `${food.name} added to your log list.`, visibilityTime: 2000 });
    navigation.goBack();
  };

  const totalGrams = unit === 'serving' ? quantity * food.default_serving.grams : quantity;
  const multiplier = totalGrams / food.base.qty;
  const currentCalories = Math.round(food.nutrition.calories * multiplier);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <X color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => navigation.navigate('CreateFoodScreen', { editFood: food })} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Edit3 color={theme.colors.primary} size={wp('6%')} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDelete} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Trash2 color={theme.colors.error || '#ef4444'} size={wp('6%')} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleToggleFavorite} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Heart
              color={isFavorite ? (theme.colors.error || '#ef4444') : theme.colors.subText}
              fill={isFavorite ? (theme.colors.error || '#ef4444') : 'transparent'}
              size={wp('7%')}
            />
          </TouchableOpacity>
        </View>
      </View>

      {showFavToast && (
        <View style={styles.toastContainer}>
          <View style={[styles.toast, { backgroundColor: theme.colors.card }]}>
            <CheckCircle2 color={theme.colors.primary} size={wp('5%')} />
            <Text style={[styles.toastText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>Added to Favorites!</Text>
          </View>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.titleSection}>
          <View style={[styles.emojiContainer, { backgroundColor: theme.colors.card, shadowColor: theme.colors.primary }]}>
            <Text style={{ fontSize: wp('22%') }}>{food.emoji}</Text>
          </View>
          <Text style={[styles.foodTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]} textAlign="center">
            {food.name}
          </Text>
          <View style={[styles.customBadge, { backgroundColor: theme.colors.primary + '15' }]}>
            <Text style={[styles.customBadgeText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>
              ✨ Personal Creation
            </Text>
          </View>
        </View>

        <View style={styles.macroCardsWrapper}>
          <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.macroIconBg, { backgroundColor: theme.colors.primary + '20' }]}>
              <Text style={{ fontSize: wp('4%') }}>🔥</Text>
            </View>
            <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>{currentCalories}</Text>
            <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Calories</Text>
          </View>

          <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.macroIconBg, { backgroundColor: '#ef444420' }]}>
              <Text style={{ fontSize: wp('4%') }}>🍞</Text>
            </View>
            <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>{Math.round(food.nutrition.carbs * multiplier)}g</Text>
            <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Carbs</Text>
          </View>

          <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.macroIconBg, { backgroundColor: '#f9731620' }]}>
              <Text style={{ fontSize: wp('4%') }}>🍗</Text>
            </View>
            <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>{Math.round(food.nutrition.protein * multiplier)}g</Text>
            <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Protein</Text>
          </View>

          <View style={[styles.macroCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.macroIconBg, { backgroundColor: '#3b82f620' }]}>
              <Text style={{ fontSize: wp('4%') }}>🥑</Text>
            </View>
            <Text style={[styles.macroValue, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>{Math.round(food.nutrition.fat * multiplier)}g</Text>
            <Text style={[styles.macroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Fat</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.inputBorder }]}>
        <View style={styles.weightAdjusterRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.subText, fontSize: wp('3%'), marginBottom: hp('0.5%') }}>Amount</Text>
            <TouchableOpacity style={[styles.unitSelector, { backgroundColor: theme.colors.card }]} onPress={toggleUnit} disabled={food.default_serving.name === food.base.unit}>
              <Text style={[styles.unitText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
                {unit === 'serving' ? food.default_serving.name : food.base.unit}
              </Text>
              {food.default_serving.name !== food.base.unit && (
                <ChevronDown color={theme.colors.subText} size={wp('4%')} style={{ marginLeft: wp('1%') }} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.stepperContainer}>
            <View style={[styles.stepper, { backgroundColor: theme.colors.card }]}>
              <TouchableOpacity onPress={() => adjustQuantity(unit === 'serving' ? -1 : -10)} style={styles.stepBtn}>
                <Minus color={theme.colors.primary} size={wp('5%')} />
              </TouchableOpacity>
              <TextInput style={[styles.stepInput, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} keyboardType="numeric" value={quantity.toString()} onChangeText={updateQuantity} />
              <TouchableOpacity onPress={() => adjustQuantity(unit === 'serving' ? 1 : 10)} style={styles.stepBtn}>
                <Plus color={theme.colors.primary} size={wp('5%')} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <TouchableOpacity onPress={handleAddToCart} style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}>
          <Plus color="#FFF" size={wp('5%')} />
          <Text style={[styles.addBtnText, { fontFamily: theme.fonts?.bold }]}>Add to Log</Text>
        </TouchableOpacity>
      </View>

      <AppAlert
        visible={isDeleteAlertVisible}
        title="Delete Custom Food"
        message="Are you sure you want to permanently delete this food? This action cannot be undone."
        icon="error"
        variant="error"
        cancelable={true}
        onClose={() => setDeleteAlertVisible(false)}
        actionLayout="horizontal"
        actions={[
          { label: 'Cancel', type: 'secondary', onPress: () => setDeleteAlertVisible(false) },
          { label: 'Delete', type: 'danger', onPress: confirmDelete }
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: wp('5%'), paddingTop: hp('1%') },
  headerRight: { flexDirection: 'row', gap: wp('5%'), alignItems: 'center' },
  toastContainer: { position: 'absolute', top: hp('8%'), width: '100%', alignItems: 'center', zIndex: 100 },
  toast: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: wp('4%'), paddingVertical: hp('1.5%'), borderRadius: hp('1%'), elevation: 5, gap: wp('2%') },
  toastText: { fontSize: wp('3.5%') },
  scrollContent: { paddingHorizontal: wp('5%'), paddingBottom: hp('28%') },
  titleSection: { alignItems: 'center', marginTop: hp('2%'), marginBottom: hp('5%') },
  emojiContainer: { 
    width: wp('40%'), 
    height: wp('40%'), 
    borderRadius: wp('20%'), 
    alignItems: 'center', 
    justifyContent: 'center',
    marginBottom: hp('3%'),
    elevation: 10,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },
  foodTitle: { fontSize: wp('7.5%'), textAlign: 'center', marginBottom: hp('1.5%'), letterSpacing: -0.5 },
  customBadge: { paddingHorizontal: wp('4%'), paddingVertical: hp('0.8%'), borderRadius: wp('4%') },
  customBadgeText: { fontSize: wp('3.5%') },
  
  macroCardsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: wp('3%'),
  },
  macroCard: {
    width: wp('42%'),
    paddingVertical: hp('2.5%'),
    paddingHorizontal: wp('4%'),
    borderRadius: wp('5%'),
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  macroIconBg: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('1.5%'),
  },
  macroValue: { fontSize: wp('6%'), marginBottom: hp('0.2%') },
  macroLabel: { fontSize: wp('3.5%') },
  bottomBar: { position: 'absolute', bottom: 0, width: '100%', paddingHorizontal: wp('5%'), paddingBottom: Math.max(hp('4%'), 20), paddingTop: hp('2%'), borderTopWidth: 1 },
  weightAdjusterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('2%'), gap: wp('4%') },
  unitSelector: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: wp('3%'), paddingVertical: hp('1.5%'), borderRadius: wp('2%') },
  unitText: { fontSize: wp('4%'), flexShrink: 1 },
  stepperContainer: { flex: 1.2, alignItems: 'flex-end' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: wp('3%'), paddingHorizontal: wp('1%'), paddingVertical: hp('0.5%') },
  stepBtn: { padding: wp('3%') },
  stepInput: { width: wp('15%'), textAlign: 'center', fontSize: wp('5%'), paddingVertical: 0 },
  addBtn: { flexDirection: 'row', height: hp('6.5%'), borderRadius: hp('3.5%'), alignItems: 'center', justifyContent: 'center', gap: wp('2%') },
  addBtnText: { color: '#FFF', fontSize: wp('4.5%') },
});

export default PersonalFoodDetailScreen;
