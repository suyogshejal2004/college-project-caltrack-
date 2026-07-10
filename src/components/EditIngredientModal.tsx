import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Trash2, Flame, Dumbbell, Wheat, Pencil, Plus, Minus, ChevronDown } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../theme/ThemeContext';
import { useTranslation } from 'react-i18next';
import { ScannedIngredient } from '../services/AiScannerService';
import AppAlert from './AppAlert';

interface Props {
  visible: boolean;
  ingredient: ScannedIngredient | null;
  onClose: () => void;
  onSave: (updatedIngredient: ScannedIngredient) => void;
  onDelete?: () => void;
}

export const EditIngredientModal: React.FC<Props> = ({ visible, ingredient, onClose, onSave, onDelete }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  
  const [name, setName] = useState('');
  const [grams, setGrams] = useState(0);
  const [unit, setUnit] = useState<'g' | 'cup'>('g');

  const [origGrams, setOrigGrams] = useState(1);
  const [origCals, setOrigCals] = useState(0);
  const [origPro, setOrigPro] = useState(0);
  const [origCarbs, setOrigCarbs] = useState(0);
  const [origFat, setOrigFat] = useState(0);
  const [origFiber, setOrigFiber] = useState(0);
  const [origSugars, setOrigSugars] = useState(0);

  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [deleteAlert, setDeleteAlert] = useState(false);

  useEffect(() => {
    if (ingredient && visible) {
      setName(ingredient.name);
      const g = ingredient.grams > 0 ? ingredient.grams : 100;
      setGrams(g);
      setUnit(ingredient.quantity?.includes('cup') ? 'cup' : 'g');
      
      setOrigGrams(g);
      setOrigCals(ingredient.calories || 0);
      setOrigPro(ingredient.protein || 0);
      setOrigCarbs(ingredient.carbs || 0);
      setOrigFat(ingredient.fat || 0);
      setOrigFiber(ingredient.fiber || 0);
      setOrigSugars(ingredient.sugars || 0);
    }
  }, [ingredient, visible]);

  if (!ingredient) return null;

  const ratio = origGrams > 0 ? grams / origGrams : 0;
  const currentCals = Math.round(origCals * ratio);
  const currentPro = Math.round((origPro * ratio) * 10) / 10;
  const currentCarbs = Math.round((origCarbs * ratio) * 10) / 10;
  const currentFat = Math.round((origFat * ratio) * 10) / 10;
  const currentFiber = Math.round((origFiber * ratio) * 10) / 10;
  const currentSugars = Math.round((origSugars * ratio) * 10) / 10;

  const handleIncrease = () => {
    setGrams(g => g + (unit === 'cup' ? 45 : 10)); // 0.25 cup or 10g
  };

  const handleDecrease = () => {
    setGrams(g => Math.max(0, g - (unit === 'cup' ? 45 : 10)));
  };

  const handleSave = () => {
    if (grams <= 0) {
      setErrorAlert(t('EditIngredientModal.qtyError', { defaultValue: 'Quantity must be greater than 0.' }));
      return;
    }
    if (!name.trim()) {
      setErrorAlert(t('EditIngredientModal.nameError', { defaultValue: 'Please enter an item name.' }));
      return;
    }

    const updated: ScannedIngredient = {
      ...ingredient,
      name: name.trim(),
      grams: grams,
      quantity: unit === 'cup' ? `${(grams / 180).toFixed(1)} cup` : `${grams}g`,
      calories: currentCals,
      protein: currentPro,
      carbs: currentCarbs,
      fat: currentFat,
      fiber: currentFiber,
      sugars: currentSugars,
    };
    
    onSave(updated);
  };

  const handleDeleteConfirm = () => {
    setDeleteAlert(false);
    if (onDelete) onDelete();
    onClose();
  };

  const displayValue = unit === 'cup' ? (grams / 180).toFixed(1) : grams.toString();

  return (
    <Modal visible={visible} animationType="slide" transparent={false} presentationStyle="fullScreen">
      <View style={[styles.container, { paddingTop: Math.max(insets.top, hp('2%')), backgroundColor: theme.colors.background }]}>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
            <ChevronLeft color={theme.colors.text} size={wp('7%')} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>{t('EditIngredientModal.editItem', { defaultValue: 'Edit Item' })}</Text>
          <TouchableOpacity onPress={() => setDeleteAlert(true)} style={styles.headerBtn}>
            <Trash2 color={theme.colors.error || '#EF4444'} size={wp('6%')} />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            
            {/* Top Summary Card */}
            <View style={[styles.summaryCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <View style={[styles.summaryEmojiBg, { backgroundColor: theme.colors.inputBackground }]}>
                <Text style={{ fontSize: wp('7%') }}>{ingredient.emoji || '🍽️'}</Text>
              </View>
              <View style={styles.summaryInfo}>
                <Text style={[styles.summaryName, { color: theme.colors.text }]} numberOfLines={1}>{name || 'Unknown'}</Text>
                <Text style={[styles.summaryMeta, { color: theme.colors.subText }]}>
                  {unit === 'cup' ? `${(grams / 180).toFixed(1)} cup (${grams}g)` : `${grams}g`}  ·  {currentCals} kcal
                </Text>
              </View>
            </View>

            {/* Adjust Quantity Section */}
            <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{t('EditIngredientModal.adjustQuantity', { defaultValue: 'Adjust Quantity' })}</Text>
                <View style={[styles.unitToggle, { backgroundColor: theme.colors.inputBackground }]}>
                  <TouchableOpacity 
                    style={[styles.unitBtn, unit === 'g' && { backgroundColor: theme.colors.primary }]} 
                    onPress={() => setUnit('g')}
                  >
                    <Text style={[styles.unitText, unit === 'g' ? { color: '#FFF' } : { color: theme.colors.subText }]}>g</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.unitBtn, unit === 'cup' && { backgroundColor: theme.colors.primary }]} 
                    onPress={() => setUnit('cup')}
                  >
                    <Text style={[styles.unitText, unit === 'cup' ? { color: '#FFF' } : { color: theme.colors.subText }]}>cup</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.stepperRow}>
                <TouchableOpacity onPress={handleDecrease} style={[styles.stepBtn, { backgroundColor: theme.colors.inputBackground }]}>
                  <Minus color={theme.colors.text} size={wp('6%')} />
                </TouchableOpacity>
                
                <View style={styles.stepperValueContainer}>
                  <Text style={[styles.stepperValue, { color: theme.colors.text }]}>{displayValue}</Text>
                  <Text style={[styles.stepperUnit, { color: theme.colors.subText }]}>{unit}</Text>
                </View>
                
                <TouchableOpacity onPress={handleIncrease} style={[styles.stepBtn, { backgroundColor: theme.colors.inputBackground }]}>
                  <Plus color={theme.colors.text} size={wp('6%')} />
                </TouchableOpacity>
              </View>

              {/* Slider Visual Mock */}
              <View style={styles.sliderContainer}>
                <View style={[styles.sliderTrack, { backgroundColor: theme.colors.inputBackground }]}>
                  {/* Assuming max realistic grams is 1000 for the slider visual */}
                  <View style={[styles.sliderFill, { backgroundColor: theme.colors.primary, width: `${Math.min(100, (grams / 1000) * 100)}%` }]} />
                  <View style={[styles.sliderThumb, { backgroundColor: theme.colors.primary, left: `${Math.min(100, (grams / 1000) * 100)}%` }]} />
                </View>
                <View style={styles.sliderMarks}>
                  <Text style={[styles.sliderMarkText, { color: theme.colors.subText }]}>{unit === 'cup' ? '0.25' : '10'}</Text>
                  <Text style={[styles.sliderMarkText, { color: theme.colors.subText }]}>{unit === 'cup' ? '1.0' : '500'}</Text>
                  <Text style={[styles.sliderMarkText, { color: theme.colors.subText }]}>{unit === 'cup' ? '2.0' : '1000'}</Text>
                </View>
              </View>
            </View>

            {/* Nutrition Cards */}
            <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>
              {t('common.nutrition', { defaultValue: 'Nutrition' })} <Text style={{color: theme.colors.subText}}>({t('EditIngredientModal.autoCalculated', { defaultValue: 'Auto-calculated' })})</Text>
            </Text>
            <View style={styles.nutritionGrid}>
              <View style={[styles.nutritionBox, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                <Flame color="#F97316" size={wp('5%')} fill="#F97316" />
                <View style={{ alignItems: 'center', marginTop: hp('1%') }}>
                  <Text style={[styles.nutValue, { color: theme.colors.text }]}>{currentCals}</Text>
                  <Text style={[styles.nutSubValue, { color: theme.colors.subText }]}>kcal</Text>
                </View>
                <Text style={[styles.nutLabel, { color: '#F97316' }]}>{t('common.calories', { defaultValue: 'Calories' })}</Text>
              </View>

              <View style={[styles.nutritionBox, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                <Dumbbell color="#3B82F6" size={wp('5%')} fill="#3B82F6" />
                <View style={{ alignItems: 'center', marginTop: hp('1%') }}>
                  <Text style={[styles.nutValue, { color: theme.colors.text }]}>{currentPro}g</Text>
                </View>
                <Text style={[styles.nutLabel, { color: '#3B82F6', marginTop: hp('1.5%') }]}>{t('common.protein', { defaultValue: 'Protein' })}</Text>
              </View>

              <View style={[styles.nutritionBox, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                <Wheat color="#EAB308" size={wp('5%')} fill="#EAB308" />
                <View style={{ alignItems: 'center', marginTop: hp('1%') }}>
                  <Text style={[styles.nutValue, { color: theme.colors.text }]}>{currentCarbs}g</Text>
                </View>
                <Text style={[styles.nutLabel, { color: '#EAB308', marginTop: hp('1.5%') }]}>{t('common.carbs', { defaultValue: 'Carbs' })}</Text>
              </View>

              <View style={[styles.nutritionBox, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                <View style={[styles.bloodDrop, { backgroundColor: '#EC4899' }]} />
                <View style={{ alignItems: 'center', marginTop: hp('1%') }}>
                  <Text style={[styles.nutValue, { color: theme.colors.text }]}>{currentFat}g</Text>
                </View>
                <Text style={[styles.nutLabel, { color: '#EC4899', marginTop: hp('1.5%') }]}>{t('common.fat', { defaultValue: 'Fat' })}</Text>
              </View>
            </View>

            {/* Nutritional Breakdown */}
            <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                {t('EditIngredientModal.breakdown', { defaultValue: 'Nutritional Breakdown' })} <Text style={{color: theme.colors.subText, fontSize: wp('3.5%'), fontWeight: '400'}}>({t('common.total', { defaultValue: 'total' })})</Text>
              </Text>
              
              <View style={styles.breakdownList}>
                <View style={styles.pbRow}>
                  <View style={styles.pbLeft}><Flame color="#F97316" size={wp('4%')} /><Text style={[styles.pbLabel, { color: theme.colors.subText }]}>{t('common.calories', { defaultValue: 'Calories' })}</Text></View>
                  <View style={[styles.pbTrack, { backgroundColor: theme.colors.inputBackground }]}><View style={[styles.pbFill, { width: `${Math.min(100, (currentCals/1000)*100)}%`, backgroundColor: '#F97316' }]} /></View>
                  <Text style={[styles.pbValue, { color: theme.colors.text }]}>{currentCals} kcal</Text>
                </View>
                <View style={styles.pbRow}>
                  <View style={styles.pbLeft}><Dumbbell color="#3B82F6" size={wp('4%')} /><Text style={[styles.pbLabel, { color: theme.colors.subText }]}>{t('common.protein', { defaultValue: 'Protein' })}</Text></View>
                  <View style={[styles.pbTrack, { backgroundColor: theme.colors.inputBackground }]}><View style={[styles.pbFill, { width: `${Math.min(100, (currentPro/100)*100)}%`, backgroundColor: '#3B82F6' }]} /></View>
                  <Text style={[styles.pbValue, { color: theme.colors.text }]}>{currentPro} g</Text>
                </View>
                <View style={styles.pbRow}>
                  <View style={styles.pbLeft}><Wheat color="#EAB308" size={wp('4%')} /><Text style={[styles.pbLabel, { color: theme.colors.subText }]}>{t('common.carbohydrates', { defaultValue: 'Carbohydrates' })}</Text></View>
                  <View style={[styles.pbTrack, { backgroundColor: theme.colors.inputBackground }]}><View style={[styles.pbFill, { width: `${Math.min(100, (currentCarbs/100)*100)}%`, backgroundColor: '#EAB308' }]} /></View>
                  <Text style={[styles.pbValue, { color: theme.colors.text }]}>{currentCarbs} g</Text>
                </View>
                <View style={[styles.pbRowSub, { borderLeftColor: theme.colors.inputBorder }]}>
                  <View style={styles.pbLeft}><Text style={[styles.pbLabel, { color: '#10B981', marginLeft: wp('5%') }]}>{t('common.fiber', { defaultValue: 'Fiber' })}</Text></View>
                  <View style={[styles.pbTrack, { backgroundColor: theme.colors.inputBackground }]}><View style={[styles.pbFill, { width: '5%', backgroundColor: '#10B981' }]} /></View>
                  <Text style={[styles.pbValue, { color: theme.colors.text }]}>0.0 g</Text>
                </View>
                <View style={[styles.pbRowSub, { borderLeftColor: theme.colors.inputBorder }]}>
                  <View style={styles.pbLeft}><Text style={[styles.pbLabel, { color: theme.colors.error || '#EF4444', marginLeft: wp('5%') }]}>{t('common.sugars', { defaultValue: 'Sugars' })}</Text></View>
                  <View style={[styles.pbTrack, { backgroundColor: theme.colors.inputBackground }]}><View style={[styles.pbFill, { width: '5%', backgroundColor: theme.colors.error || '#EF4444' }]} /></View>
                  <Text style={[styles.pbValue, { color: theme.colors.text }]}>0.0 g</Text>
                </View>
                <View style={styles.pbRow}>
                  <View style={styles.pbLeft}>
                    <View style={[styles.bloodDrop, { backgroundColor: theme.colors.error || '#EF4444', transform: [{ scale: 0.8 }] }]} />
                    <Text style={[styles.pbLabel, { color: theme.colors.subText }]}>{t('common.fat', { defaultValue: 'Fat' })}</Text>
                  </View>
                  <View style={[styles.pbTrack, { backgroundColor: theme.colors.inputBackground }]}><View style={[styles.pbFill, { width: `${Math.min(100, (currentFat/100)*100)}%`, backgroundColor: theme.colors.error || '#EF4444' }]} /></View>
                  <Text style={[styles.pbValue, { color: theme.colors.text }]}>{currentFat} g</Text>
                </View>
              </View>
            </View>

            {/* Edit Item Name */}
            <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <Text style={[styles.cardTitle, { color: theme.colors.text, marginBottom: hp('1.5%') }]}>{t('EditIngredientModal.editItemName', { defaultValue: 'Edit Item Name' })}</Text>
              <View style={[styles.nameInputContainer, { backgroundColor: theme.colors.inputBackground }]}>
                <TextInput
                  style={[styles.nameInput, { color: theme.colors.text }]}
                  value={name}
                  onChangeText={setName}
                  placeholderTextColor={theme.colors.subText}
                />
                <Pencil color={theme.colors.subText} size={wp('4.5%')} />
              </View>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>

        {/* Footer */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, hp('2%')), backgroundColor: theme.colors.background }]}>
          <TouchableOpacity onPress={handleSave} activeOpacity={0.85} style={{ width: '100%' }}>
            <LinearGradient
              colors={[theme.colors.primary, theme.colors.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.saveBtn}
            >
              <Text style={styles.saveBtnText}>{t('common.saveChanges', { defaultValue: 'Save Changes' })}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* Alerts */}
      <AppAlert
        visible={!!errorAlert}
        title={t('common.invalidInput', { defaultValue: 'Invalid Input' })}
        message={errorAlert || ''}
        icon="error"
        variant="error"
        onClose={() => setErrorAlert(null)}
        actions={[{ label: t('common.ok', { defaultValue: 'OK' }), onPress: () => setErrorAlert(null) }]}
      />
      
      <AppAlert
        visible={deleteAlert}
        title={t('EditIngredientModal.removeItem', { defaultValue: 'Remove Item?' })}
        message={t('EditIngredientModal.removeConfirm', { defaultValue: 'Are you sure you want to remove this ingredient from the dish?' })}
        icon="warning"
        variant="warning"
        cancelable={true}
        onClose={() => setDeleteAlert(false)}
        actionLayout="horizontal"
        actions={[
          { label: t('common.cancel', { defaultValue: 'Cancel' }), type: 'secondary', onPress: () => setDeleteAlert(false) },
          { label: t('common.remove', { defaultValue: 'Remove' }), type: 'danger', onPress: handleDeleteConfirm }
        ]}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('2%'),
    paddingBottom: hp('1.5%'),
  },
  headerBtn: { padding: wp('3%') },
  headerTitle: { fontSize: wp('5%'), fontWeight: 'bold' },
  
  scrollContent: { paddingHorizontal: wp('4%'), paddingBottom: hp('4%'), paddingTop: hp('1%') },

  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
  },
  summaryEmojiBg: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  summaryInfo: { flex: 1 },
  summaryName: { fontSize: wp('4.5%'), fontWeight: 'bold', marginBottom: 4 },
  summaryMeta: { fontSize: wp('3.5%') },

  card: {
    borderRadius: wp('4%'),
    padding: wp('5%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('3%') },
  cardTitle: { fontSize: wp('4%'), fontWeight: 'bold' },
  
  unitToggle: { flexDirection: 'row', borderRadius: wp('2%'), padding: 2 },
  unitBtn: { paddingHorizontal: wp('3%'), paddingVertical: hp('0.5%'), borderRadius: wp('1.5%') },
  unitText: { fontSize: wp('3.5%'), fontWeight: 'bold' },

  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('4%') },
  stepBtn: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: wp('7%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValueContainer: { flexDirection: 'row', alignItems: 'baseline', gap: wp('1%') },
  stepperValue: { fontSize: wp('10%'), fontWeight: 'bold', letterSpacing: -1 },
  stepperUnit: { fontSize: wp('4.5%'), fontWeight: '600' },

  sliderContainer: { marginTop: hp('1%') },
  sliderTrack: { height: 4, borderRadius: 2, justifyContent: 'center' },
  sliderFill: { height: 4, borderRadius: 2, position: 'absolute', left: 0 },
  sliderThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#FFF',
    position: 'absolute',
    marginLeft: -10,
  },
  sliderMarks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: hp('1.5%') },
  sliderMarkText: { fontSize: wp('3%') },

  sectionLabel: { fontSize: wp('4%'), fontWeight: 'bold', marginBottom: hp('1.5%'), marginLeft: wp('1%') },
  nutritionGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: hp('2%') },
  nutritionBox: {
    width: wp('21%'),
    borderRadius: wp('4%'),
    paddingVertical: hp('2%'),
    alignItems: 'center',
    borderWidth: 1,
  },
  nutValue: { fontSize: wp('5.5%'), fontWeight: 'bold', letterSpacing: -0.5 },
  nutSubValue: { fontSize: wp('3%'), fontWeight: '600', marginTop: -2 },
  nutLabel: { fontSize: wp('3.2%'), fontWeight: '600', marginTop: hp('0.5%') },

  bloodDrop: { width: wp('2.8%'), height: wp('3.5%'), borderTopLeftRadius: wp('2%'), borderTopRightRadius: wp('2%'), borderBottomLeftRadius: wp('1.8%'), borderBottomRightRadius: wp('1.8%') },

  breakdownList: { gap: hp('1.2%'), marginTop: hp('2%') },
  pbRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pbRowSub: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderLeftWidth: 1, marginLeft: wp('2%'), paddingLeft: wp('2%') },
  pbLeft: { flexDirection: 'row', alignItems: 'center', width: wp('30%'), gap: wp('2%') },
  pbLabel: { fontSize: wp('3.5%') },
  pbTrack: { flex: 1, height: 4, borderRadius: 2, marginHorizontal: wp('3%') },
  pbFill: { height: 4, borderRadius: 2 },
  pbValue: { fontSize: wp('3.5%'), width: wp('15%'), textAlign: 'right' },

  viewAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: hp('3%') },
  viewAllText: { fontSize: wp('3.5%'), fontWeight: '600' },

  nameInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
  },
  nameInput: { flex: 1, fontSize: wp('4%'), paddingVertical: hp('1.8%'), fontWeight: '600' },

  footer: { paddingHorizontal: wp('4%'), paddingTop: hp('1.5%') },
  saveBtn: { paddingVertical: hp('2%'), borderRadius: wp('4%'), alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontSize: wp('4.5%'), fontWeight: 'bold', color: '#FFF' },
});
