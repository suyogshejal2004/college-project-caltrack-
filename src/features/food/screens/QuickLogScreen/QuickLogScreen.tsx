import React, { useState } from 'react';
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
import { X, Plus, Check } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import { foodLocalService } from '../../services/foodLocalService';
import { Logger } from '../../../../utils/logger';
import { ReviewService } from '../../../../services/ReviewService';

const FOOD_EMOJIS = [
  '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', 
  '🥦', '🥬', '🥒', '🌶', '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', 
  '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🌭', '🍔', '🍟', '🍕', '🫓', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔', '🥗', '🥘', 
  '🫕', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', 
  '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '🫖', '☕', 
  '🍵', '🧃', '🥤', '🧋', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾', '🧊'
];

const QuickLogScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('');
  const [carbs, setCarbs] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  
  const [selectedEmoji, setSelectedEmoji] = useState('🍽️');
  const [isEmojiPickerVisible, setEmojiPickerVisible] = useState(false);

  const { addToBasket } = useFoodStore();

  const handleAdd = async () => {
    if (!foodName.trim() || !calories.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Missing Fields',
        text2: 'Please enter a food name and calories.',
      });
      return;
    }

    const kcal = parseFloat(calories);
    if (isNaN(kcal)) {
      Toast.show({
        type: 'error',
        text1: 'Invalid Calories',
        text2: 'Please enter a valid number for calories.',
      });
      return;
    }

    const c = carbs ? parseFloat(carbs) : 0;
    const p = protein ? parseFloat(protein) : 0;
    const f = fat ? parseFloat(fat) : 0;

    const quickFood: FoodItem = {
      id: `quick_${Date.now()}`,
      name: foodName.trim(),
      emoji: selectedEmoji,
      is_verified: true,
      nutrition: {
        calories: kcal,
        protein: isNaN(p) ? 0 : p,
        carbs: isNaN(c) ? 0 : c,
        fat: isNaN(f) ? 0 : f,
      },
      base: { qty: 100, unit: 'g' },
      default_serving: { qty: 1, name: 'serving', grams: 100 },
      searchTerms: ['quick', 'custom'],
      tags: ['custom_food'],
    };

    try {
      await foodLocalService.saveFoodToLocalDB(quickFood);
      addToBasket({ food: quickFood, quantity: 1, unit: 'serving' });
      
      Toast.show({
        type: 'success',
        text1: t('QuickLog.success', 'Food logged successfully!'),
      });
      
      ReviewService.triggerSmartReview('text_logging_success');
      
      navigation.goBack();
    } catch (error) {
      Logger.error('Failed to save quick food:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Failed to log food. Please try again.',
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
      }}
    >
      <Text style={{ fontSize: wp('8%') }}>{item}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity 
          style={styles.closeBtn} 
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <X color={theme.colors.text} size={wp('6.5%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
          {t('QuickLog.quickLog', 'Quick Log')}
        </Text>
        <View style={styles.closeBtn} /> 
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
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
            {selectedEmoji === '🍽️' && (
              <Text style={[styles.iconHint, { color: theme.colors.subText }]}>
                {t('QuickLog.pickIcon', 'Pick an Icon')}
              </Text>
            )}
          </View>

          <View style={styles.separator} />

          {/* Form Fields */}
          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              {t('QuickLog.foodName', 'Food Name')}
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
              <TextInput
                style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                placeholder={t('QuickLog.foodNamePlaceholder', 'e.g. Salad, Sandwich, etc')}
                placeholderTextColor={theme.colors.subText}
                value={foodName}
                onChangeText={setFoodName}
              />
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              {t('QuickLog.calorie', 'Calorie (kcal)')}
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
              <TextInput
                style={[styles.input, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                placeholder={t('QuickLog.caloriePlaceholder', 'e.g. 200')}
                placeholderTextColor={theme.colors.subText}
                keyboardType="numeric"
                value={calories}
                onChangeText={setCalories}
              />
            </View>
          </View>

          {/* Optional Macros */}
          <Text style={[styles.optionalHeader, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {t('QuickLog.macrosOptional', 'Macros (Optional)')}
          </Text>

          <View style={styles.macrosRow}>
            <View style={styles.macroInputWrapper}>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, styles.macroInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder={t('QuickLog.carbs', 'Carbs (g)')}
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={carbs}
                  onChangeText={setCarbs}
                />
              </View>
            </View>
            
            <View style={styles.macroInputWrapper}>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, styles.macroInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder={t('QuickLog.protein', 'Protein (g)')}
                  placeholderTextColor={theme.colors.subText}
                  keyboardType="numeric"
                  value={protein}
                  onChangeText={setProtein}
                />
              </View>
            </View>

            <View style={styles.macroInputWrapper}>
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, styles.macroInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                  placeholder={t('QuickLog.fat', 'Fat (g)')}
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

      {/* Add Button pinned to bottom */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, hp('2%')) }]}>
        <TouchableOpacity
          style={[
            styles.addBtn,
            { backgroundColor: (foodName && calories) ? '#84CC16' : theme.colors.card },
            (!foodName || !calories) && { borderWidth: 1, borderColor: theme.colors.inputBorder }
          ]}
          onPress={handleAdd}
          activeOpacity={0.8}
        >
          <Plus color={foodName && calories ? '#FFF' : theme.colors.subText} size={wp('5%')} />
          <Text style={[
            styles.addBtnText,
            { color: foodName && calories ? '#FFF' : theme.colors.subText, fontFamily: theme.fonts?.bold }
          ]}>
            {t('QuickLog.add', 'Add')}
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
                {t('QuickLog.pickIcon', 'Pick an Icon')}
              </Text>
              <TouchableOpacity onPress={() => setEmojiPickerVisible(false)}>
                <X color={theme.colors.text} size={wp('6%')} />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={FOOD_EMOJIS}
              numColumns={5}
              keyExtractor={(item, index) => `${item}-${index}`}
              renderItem={renderEmoji}
              contentContainerStyle={styles.emojiGrid}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
  },
  closeBtn: {
    width: wp('10%'),
    alignItems: 'flex-start',
  },
  headerTitle: {
    fontSize: wp('5%'),
  },
  scrollContent: {
    paddingHorizontal: wp('6%'),
    paddingTop: hp('4%'),
    paddingBottom: hp('5%'),
  },
  iconPickerContainer: {
    alignItems: 'center',
    marginBottom: hp('4%'),
  },
  iconBtn: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
    marginBottom: hp('1%'),
  },
  iconHint: {
    fontSize: wp('3.5%'),
  },
  separator: {
    height: 1,
    backgroundColor: '#F3F4F6',
    width: '100%',
    marginBottom: hp('4%'),
  },
  formGroup: {
    marginBottom: hp('3%'),
  },
  label: {
    fontSize: wp('4%'),
    marginBottom: hp('1%'),
  },
  inputContainer: {
    height: hp('6.5%'),
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
    justifyContent: 'center',
  },
  input: {
    fontSize: wp('4%'),
    flex: 1,
  },
  optionalHeader: {
    fontSize: wp('4.5%'),
    marginTop: hp('1%'),
    marginBottom: hp('2%'),
  },
  macrosRow: {
    flexDirection: 'row',
    gap: wp('3%'),
  },
  macroInputWrapper: {
    flex: 1,
  },
  macroInput: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: wp('6%'),
    paddingTop: hp('2%'),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
  },
  addBtn: {
    flexDirection: 'row',
    height: hp('6.5%'),
    borderRadius: hp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
  },
  addBtnText: {
    fontSize: wp('4.2%'),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: hp('50%'),
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    paddingTop: hp('3%'),
    paddingHorizontal: wp('5%'),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('2%'),
  },
  modalTitle: {
    fontSize: wp('5%'),
  },
  emojiGrid: {
    paddingBottom: hp('2%'),
  },
  emojiItem: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    margin: wp('1%'),
    borderRadius: wp('3%'),
  },
});

export default QuickLogScreen;
