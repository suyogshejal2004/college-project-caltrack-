import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Pressable,
  FlatList,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { X, Plus, Search, ChevronDown } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import { foodLocalService } from '../../services/foodLocalService';
import { Logger } from '../../../../utils/logger';

const FOOD_EMOJIS = [
  '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', 
  '🥦', '🥬', '🥒', '🌶', '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', 
  '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🌭', '🍔', '🍟', '🍕', '🫓', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔', '🥗', '🥘', 
  '🫕', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', 
  '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '🫖', '☕', 
  '🍵', '🧃', '🥤', '🧋', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾', '🧊'
];

// Emoji keywords for simple search
const EMOJI_KEYWORDS: Record<string, string[]> = {
  '🍎': ['apple', 'fruit', 'red'],
  '🍌': ['banana', 'fruit', 'yellow'],
  '🍉': ['watermelon', 'fruit'],
  '🍇': ['grapes', 'fruit'],
  '🍓': ['strawberry', 'fruit', 'berry'],
  '🍔': ['burger', 'fast food', 'meat'],
  '🍕': ['pizza', 'fast food', 'cheese'],
  '🥗': ['salad', 'healthy', 'greens', 'veg'],
  '🍗': ['chicken', 'meat', 'leg'],
  '🥩': ['steak', 'meat', 'beef'],
  '🍚': ['rice', 'bowl'],
  '🍞': ['bread', 'carb', 'toast'],
  '🥚': ['egg', 'breakfast', 'protein'],
  '🥛': ['milk', 'dairy', 'drink'],
  '☕': ['coffee', 'drink', 'caffeine', 'tea'],
};

const UNITS = ['g', 'ml', 'oz', 'cup', 'tbsp', 'tsp', 'serving', 'piece'];

const CreateFoodScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const editFood: FoodItem | undefined = route.params?.editFood;

  const [foodName, setFoodName] = useState(editFood?.name || '');
  const [servingQty, setServingQty] = useState(editFood?.default_serving.qty?.toString() || '1');
  const [servingUnit, setServingUnit] = useState(editFood?.default_serving.name || 'g');
  const [calories, setCalories] = useState(editFood?.nutrition.calories?.toString() || '');
  const [carbs, setCarbs] = useState(editFood?.nutrition.carbohydrates?.toString() || editFood?.nutrition.carbs?.toString() || '');
  const [protein, setProtein] = useState(editFood?.nutrition.protein?.toString() || '');
  const [fat, setFat] = useState(editFood?.nutrition.fat?.toString() || '');
  
  const [selectedEmoji, setSelectedEmoji] = useState(editFood?.emoji || '🍽️');
  const [isEmojiPickerVisible, setEmojiPickerVisible] = useState(false);
  const [emojiSearchQuery, setEmojiSearchQuery] = useState('');
  
  const [isUnitSelectorVisible, setUnitSelectorVisible] = useState(false);

  const filteredEmojis = useMemo(() => {
    if (!emojiSearchQuery.trim()) return FOOD_EMOJIS;
    const lowerQuery = emojiSearchQuery.toLowerCase();
    return FOOD_EMOJIS.filter(emoji => {
      const keywords = EMOJI_KEYWORDS[emoji] || [];
      return keywords.some(k => k.includes(lowerQuery));
    });
  }, [emojiSearchQuery]);

  const handleAdd = async () => {
    if (!foodName.trim() || !calories.trim() || !servingQty.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Missing Fields',
        text2: 'Please fill out name, serving, and calories.',
      });
      return;
    }

    const kcal = parseFloat(calories);
    const sqty = parseFloat(servingQty);
    if (isNaN(kcal) || isNaN(sqty)) {
      Toast.show({
        type: 'error',
        text1: 'Invalid Numbers',
        text2: 'Please enter valid numeric values.',
      });
      return;
    }

    const c = carbs ? parseFloat(carbs) : 0;
    const p = protein ? parseFloat(protein) : 0;
    const f = fat ? parseFloat(fat) : 0;

    const customFood: FoodItem = {
      id: editFood ? editFood.id : `custom_${Date.now()}`,
      name: foodName.trim(),
      emoji: selectedEmoji,
      is_verified: true,
      category: 'Custom',
      nutrition: {
        calories: kcal,
        protein: isNaN(p) ? 0 : p,
        carbs: isNaN(c) ? 0 : c,
        fat: isNaN(f) ? 0 : f,
      },
      base: { qty: sqty, unit: servingUnit === 'g' || servingUnit === 'ml' ? servingUnit : 'g' },
      default_serving: { qty: sqty, name: servingUnit, grams: sqty },
      searchTerms: ['custom', foodName.trim().toLowerCase()],
      tags: ['custom_food'], // Special tag to identify personal foods
    };

    try {
      if (editFood) {
        await foodLocalService.updateFoodInLocalDB(customFood);
        Toast.show({
          type: 'success',
          text1: t('CreateFood.success', 'Custom food updated successfully!'),
        });
      } else {
        await foodLocalService.saveFoodToLocalDB(customFood);
        Toast.show({
          type: 'success',
          text1: t('CreateFood.success', 'Custom food created successfully!'),
        });
      }
      navigation.goBack();
    } catch (error) {
      Logger.error('Failed to save custom food:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Failed to create food. Please try again.',
      });
    }
  };

  const renderEmoji = ({ item }: { item: string }) => (
    <TouchableOpacity
      style={[
        styles.emojiItem,
        selectedEmoji === item && { backgroundColor: theme.colors.primary + '30' }
      ]}
      onPress={() => {
        setSelectedEmoji(item);
        setEmojiPickerVisible(false);
        setEmojiSearchQuery('');
      }}
    >
      <Text style={{ fontSize: wp('8%') }}>{item}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <X color={theme.colors.text} size={wp('7%')} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {editFood ? 'Edit Food' : t('CreateFood.title', 'Create Food')}
          </Text>
          <View style={{ width: wp('7%') }} />
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          
          {/* Icon Picker */}
          <View style={styles.iconPickerContainer}>
            <TouchableOpacity 
              style={[styles.iconBtn, { borderColor: theme.colors.inputBorder }]}
              onPress={() => setEmojiPickerVisible(true)}
            >
              {selectedEmoji === '🍽️' ? (
                <Plus color={theme.colors.text} size={wp('8%')} />
              ) : (
                <Text style={{ fontSize: wp('12%') }}>{selectedEmoji}</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Food Name */}
          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              {t('CreateFood.foodName', 'Food Name')}
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
              <TextInput
                style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                placeholder={t('CreateFood.foodNamePlaceholder', 'e.g. Salad, Sandwich, etc')}
                placeholderTextColor={theme.colors.subText}
                value={foodName}
                onChangeText={setFoodName}
              />
            </View>
          </View>

          {/* Serving & Unit Row */}
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('CreateFood.serving', 'Serving')}
              </Text>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder="100"
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={servingQty}
                  onChangeText={setServingQty}
                />
              </View>
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('CreateFood.unit', 'Unit')}
              </Text>
              <TouchableOpacity 
                style={[styles.inputContainer, styles.dropdownContainer, { backgroundColor: theme.colors.card }]}
                onPress={() => setUnitSelectorVisible(true)}
              >
                <Text style={{ color: theme.colors.text, fontFamily: theme.fonts?.medium, fontSize: wp('4%') }}>
                  {servingUnit}
                </Text>
                <ChevronDown color={theme.colors.subText} size={wp('5%')} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Calories & Carbs Row */}
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('CreateFood.calorie', 'Calorie (kcal)')}
              </Text>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder="200"
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={calories}
                  onChangeText={setCalories}
                />
              </View>
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('CreateFood.carbs', 'Carbs (g)')}
              </Text>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder="0"
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={carbs}
                  onChangeText={setCarbs}
                />
              </View>
            </View>
          </View>

          {/* Protein & Fat Row */}
          <View style={styles.row}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('CreateFood.protein', 'Protein (g)')}
              </Text>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder="0"
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={protein}
                  onChangeText={setProtein}
                />
              </View>
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('CreateFood.fat', 'Fat (g)')}
              </Text>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder="0"
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={fat}
                  onChangeText={setFat}
                />
              </View>
            </View>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Add Button */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, hp('2%')) }]}>
        <TouchableOpacity
          style={[
            styles.addBtn,
            { backgroundColor: (foodName && calories && servingQty) ? '#84CC16' : theme.colors.card },
            (!foodName || !calories || !servingQty) && { borderWidth: 1, borderColor: theme.colors.inputBorder }
          ]}
          onPress={handleAdd}
          activeOpacity={0.8}
        >
          <Plus color={foodName && calories && servingQty ? '#FFF' : theme.colors.subText} size={wp('5%')} />
          <Text style={[
            styles.addBtnText,
            { 
              fontFamily: theme.fonts?.bold,
              color: foodName && calories && servingQty ? '#FFF' : theme.colors.subText 
            }
          ]}>
            {editFood ? 'Save Changes' : t('CreateFood.button', 'Create Food')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Emoji Picker Modal */}
      <Modal visible={isEmojiPickerVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEmojiPickerVisible(false)} />
          <View style={[styles.modalContent, { backgroundColor: theme.colors.background, paddingBottom: Math.max(insets.bottom, hp('2%')) }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                Select Icon
              </Text>
              <TouchableOpacity onPress={() => setEmojiPickerVisible(false)}>
                <X color={theme.colors.text} size={wp('6%')} />
              </TouchableOpacity>
            </View>
            
            <View style={[styles.searchBar, { backgroundColor: theme.colors.card }]}>
              <Search color={theme.colors.subText} size={wp('5%')} />
              <TextInput
                style={[styles.searchInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                placeholder="Search icons..."
                placeholderTextColor={theme.colors.subText}
                value={emojiSearchQuery}
                onChangeText={setEmojiSearchQuery}
              />
            </View>

            <FlatList
              data={filteredEmojis}
              numColumns={5}
              keyExtractor={(item, index) => `${item}-${index}`}
              renderItem={renderEmoji}
              contentContainerStyle={styles.emojiGrid}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={{ color: theme.colors.subText, textAlign: 'center', marginTop: hp('5%') }}>No icons found.</Text>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Unit Selector Modal */}
      <Modal visible={isUnitSelectorVisible} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setUnitSelectorVisible(false)} />
          <View style={[styles.dropdownMenu, { backgroundColor: theme.colors.card }]}>
            {UNITS.map((u) => (
              <TouchableOpacity 
                key={u} 
                style={styles.dropdownItem} 
                onPress={() => { setServingUnit(u); setUnitSelectorVisible(false); }}
              >
                <Text style={{ fontSize: wp('4.5%'), color: u === servingUnit ? theme.colors.primary : theme.colors.text, fontFamily: theme.fonts?.bold }}>
                  {u}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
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
  closeBtn: { width: wp('10%'), alignItems: 'flex-start' },
  headerTitle: { fontSize: wp('5%') },
  scrollContent: { paddingHorizontal: wp('6%'), paddingTop: hp('2%'), paddingBottom: hp('5%') },
  iconPickerContainer: { alignItems: 'center', marginBottom: hp('3%') },
  iconBtn: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
  },
  formGroup: { marginBottom: hp('2.5%') },
  row: { flexDirection: 'row', gap: wp('4%') },
  label: { fontSize: wp('3.8%'), marginBottom: hp('0.8%') },
  inputContainer: {
    height: hp('6.5%'),
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
    justifyContent: 'center',
  },
  dropdownContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  input: { fontSize: wp('4%'), flex: 1 },
  footer: { paddingHorizontal: wp('6%'), paddingTop: hp('2%'), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E5E7EB' },
  addBtn: {
    flexDirection: 'row',
    height: hp('6.5%'),
    borderRadius: hp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
  },
  addBtnText: { fontSize: wp('4.2%') },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalContent: {
    height: hp('65%'),
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    paddingTop: hp('3%'),
    paddingHorizontal: wp('5%'),
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('2%') },
  modalTitle: { fontSize: wp('5%') },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: hp('5.5%'),
    borderRadius: wp('3%'),
    paddingHorizontal: wp('3%'),
    marginBottom: hp('2%'),
  },
  searchInput: { flex: 1, marginLeft: wp('2%'), fontSize: wp('4%') },
  emojiGrid: { paddingBottom: hp('2%') },
  emojiItem: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', margin: wp('1%'), borderRadius: wp('3%') },
  
  dropdownMenu: { width: wp('60%'), borderRadius: hp('2%'), paddingVertical: hp('1%') },
  dropdownItem: { paddingVertical: hp('2%'), alignItems: 'center' },
});

export default CreateFoodScreen;
