import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, ActivityIndicator, Platform, Modal, FlatList
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  ChevronLeft, Edit2, Check, ChevronDown, Flame, Target, Activity, Utensils, RefreshCw
} from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { Logger } from '../../../../utils/logger';
import {
  getPersonalInfo,
  updatePersonalInfo,
} from '../services/personalInfoService';
import { NutritionCalculator } from '../../../onboarding/services/NutritionCalculator';
import AppAlert from '../../../../components/AppAlert';

const GOAL_OPTIONS = [
  { id: 'lose_weight', label: 'Lose Weight' },
  { id: 'lose_fat', label: 'Lose Fat' },
  { id: 'maintain_weight', label: 'Maintain Weight' },
  { id: 'gain_weight', label: 'Gain Weight' },
  { id: 'gain_muscle', label: 'Gain Muscle' },
];

const ACTIVITY_OPTIONS = [
  { id: 'sedentary', label: 'Sedentary' },
  { id: 'lightly_active', label: 'Lightly Active' },
  { id: 'moderately_active', label: 'Moderately Active' },
  { id: 'very_active', label: 'Very Active' },
  { id: 'super_active', label: 'Super Active' },
];

const DIET_OPTIONS = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'high_protein', label: 'High Protein' },
  { id: 'low_carb', label: 'Low Carb' },
  { id: 'keto', label: 'Keto' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
];

// ── Bottom-sheet picker ───────────────────────────────────────────────────────
const PickerModal = ({
  visible, title, options, selected, onSelect, onClose, theme,
}: any) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
    <View style={[styles.sheet, { backgroundColor: theme.colors.card }]}>
      <View style={[styles.sheetHandle, { backgroundColor: theme.colors.inputBorder }]} />
      <Text style={[styles.sheetTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
        {title}
      </Text>
      <FlatList
        data={options}
        keyExtractor={(o) => o.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => { onSelect(item.id); onClose(); }}
            style={[styles.sheetOption, { borderBottomColor: theme.colors.inputBorder }]}
            activeOpacity={0.7}
          >
            <Text style={[styles.sheetOptionText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>
              {item.label}
            </Text>
            {selected === item.id && <Check color={theme.colors.primary} size={wp('5%')} />}
          </TouchableOpacity>
        )}
      />
    </View>
  </Modal>
);

// ── Info tile ─────────────────────────────────────────────────────────────────
const InfoTile = ({
  label, value, icon, isEditing,
  onPress, onChangeText, keyboardType = 'default', placeholder,
  theme, flex = 1,
}: any) => {
  const hasValue = value !== '' && value !== undefined && String(value) !== '0';
  return (
    <View style={[
      styles.tile,
      { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder, flex },
    ]}>
      <View style={styles.tileHeader}>
        <View style={[styles.tileIcon, { backgroundColor: theme.colors.primary + '15' }]}>
          {icon}
        </View>
        <Text style={[styles.tileLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
          {label}
        </Text>
      </View>

      {isEditing ? (
        onPress ? (
          <TouchableOpacity onPress={onPress} style={styles.pickRow} activeOpacity={0.7}>
            <Text style={[styles.tileValue, {
              color: hasValue ? theme.colors.text : theme.colors.subText,
              fontFamily: theme.fonts?.black,
            }]}>
              {value || placeholder || 'Select…'}
            </Text>
            <ChevronDown color={theme.colors.subText} size={wp('4.5%')} />
          </TouchableOpacity>
        ) : (
          <View>
            <TextInput
              style={[styles.tileInput, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}
              value={String(value)}
              onChangeText={onChangeText}
              placeholder={placeholder}
              placeholderTextColor={theme.colors.subText}
              keyboardType={keyboardType}
              returnKeyType="done"
            />
          </View>
        )
      ) : (
        <Text style={[styles.tileValue, {
          color: hasValue ? theme.colors.text : theme.colors.subText,
          fontFamily: theme.fonts?.black,
        }]}>
          {hasValue ? value : '—'}
        </Text>
      )}
    </View>
  );
};

const CalorieCounterScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [goalModal, setGoalModal] = useState(false);
  const [activityModal, setActivityModal] = useState(false);
  const [dietModal, setDietModal] = useState(false);
  const [autoCalcAlertVisible, setAutoCalcAlertVisible] = useState(false);

  // User fields needed for recalculation
  const [userProfile, setUserProfile] = useState<any>(null);

  const [goal, setGoal] = useState('lose_weight');
  const [activityLevel, setActivityLevel] = useState('moderately_active');
  const [dietType, setDietType] = useState('balanced');
  const [dailyCalories, setDailyCalories] = useState('');
  const [dailyProtein, setDailyProtein] = useState('');
  const [dailyCarbs, setDailyCarbs] = useState('');
  const [dailyFat, setDailyFat] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const info = await getPersonalInfo();
      if (info) {
        setUserProfile(info);
        if (info.goals && info.goals.length > 0) {
          setGoal(info.goals[0]);
        }
        if (info.activityLevel) setActivityLevel(info.activityLevel);
        if (info.dietType) setDietType(info.dietType);
        if (info.dailyCalories > 0) setDailyCalories(info.dailyCalories.toString());
        if (info.dailyProtein > 0) setDailyProtein(info.dailyProtein.toString());
        if (info.dailyCarbs > 0) setDailyCarbs(info.dailyCarbs.toString());
        if (info.dailyFat > 0) setDailyFat(info.dailyFat.toString());
      }
    } catch (e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Could not load budget settings.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // No automatic recalculation on edit anymore so user can manually edit macros 
  // without them constantly resetting. We will use the Auto Calculate button instead.

  const handleAutoCalculate = () => {
    if (!userProfile) return;
    const updatedUser = {
      ...userProfile,
      currentWeight: userProfile.weightKg,
      height: userProfile.heightCm,
      goals: JSON.stringify([goal]),
      activityLevel,
      dietType,
    };
    const macros = NutritionCalculator.calculateMacros(updatedUser);
    setDailyCalories(macros.dailyCalories.toString());
    setDailyProtein(macros.dailyProtein.toString());
    setDailyCarbs(macros.dailyCarbs.toString());
    setDailyFat(macros.dailyFat.toString());
    Toast.show({ type: 'success', text1: 'Recalculated', text2: 'Macros updated based on your details.' });
  };

  const handleSave = async () => {
    if (!dailyCalories || isNaN(Number(dailyCalories))) {
      Toast.show({ type: 'error', text1: 'Invalid Calories', text2: t('CalorieCounterScreen.invalidValues') });
      return;
    }

    setSaving(true);
    try {
      const ok = await updatePersonalInfo({
        goals: [goal],
        activityLevel,
        dietType,
        dailyCalories: parseInt(dailyCalories) || 0,
        dailyProtein: parseInt(dailyProtein) || 0,
        dailyCarbs: parseInt(dailyCarbs) || 0,
        dailyFat: parseInt(dailyFat) || 0,
      });

      if (ok) {
        Toast.show({ type: 'success', text1: 'Saved ✓', text2: t('CalorieCounterScreen.successMessage') });
        setIsEditing(false);
      } else {
        Toast.show({ type: 'error', text1: 'Error', text2: t('CalorieCounterScreen.errorMessage') });
      }
    } catch (e) {
      Logger.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => { loadData(); setIsEditing(false); };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const goalLabel = GOAL_OPTIONS.find(o => o.id === goal)?.label || goal;
  const activityLabel = ACTIVITY_OPTIONS.find(o => o.id === activityLevel)?.label || activityLevel;
  const dietLabel = DIET_OPTIONS.find(o => o.id === dietType)?.label || dietType;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + hp('1%'), hp('5%')) }]}>
        <TouchableOpacity
          onPress={isEditing ? handleCancelEdit : () => navigation.goBack()}
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft color={theme.colors.text} size={wp('6.5%')} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {isEditing ? t('CalorieCounterScreen.editTitle') : t('CalorieCounterScreen.title')}
        </Text>

        {isEditing ? (
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveChip, { backgroundColor: theme.colors.primary }]}
          >
            {saving
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={[styles.saveChipText, { fontFamily: theme.fonts?.bold }]}>{t('CalorieCounterScreen.save')}</Text>
            }
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => setIsEditing(true)}
            style={[styles.editChip, {
              backgroundColor: theme.colors.primary + '15',
              borderColor: theme.colors.primary + '30',
            }]}
          >
            <Edit2 color={theme.colors.primary} size={wp('4%')} />
            <Text style={[styles.editChipText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>{t('CalorieCounterScreen.edit')}</Text>
          </TouchableOpacity>
        )}
      </View>

      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 40}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + hp('4%') }]}
      >
        <Text style={[styles.sectionDesc, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
          {t('CalorieCounterScreen.sectionDesc')}
        </Text>

        <View style={styles.grid}>
          <InfoTile
            label={t('CalorieCounterScreen.primaryGoal')}
            value={goalLabel}
            icon={<Target color="#f97316" size={wp('4.5%')} />}
            isEditing={isEditing}
            onPress={() => setGoalModal(true)}
            theme={theme}
          />

          <InfoTile
            label={t('CalorieCounterScreen.activityLevel')}
            value={activityLabel}
            icon={<Activity color="#8b5cf6" size={wp('4.5%')} />}
            isEditing={isEditing}
            onPress={() => setActivityModal(true)}
            theme={theme}
          />

          <InfoTile
            label={t('CalorieCounterScreen.dietType')}
            value={dietLabel}
            icon={<Utensils color="#22c55e" size={wp('4.5%')} />}
            isEditing={isEditing}
            onPress={() => setDietModal(true)}
            theme={theme}
          />

          {isEditing && (
            <TouchableOpacity
              onPress={() => setAutoCalcAlertVisible(true)}
              style={[styles.autoCalcBtn, { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary + '30' }]}
            >
              <RefreshCw color={theme.colors.primary} size={wp('4.5%')} />
              <Text style={[styles.autoCalcBtnText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>
                {t('CalorieCounterScreen.autoCalculate')}
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.divider} />

          <InfoTile
            label={t('CalorieCounterScreen.dailyCalories')}
            value={dailyCalories}
            icon={<Flame color="#ef4444" size={wp('4.5%')} />}
            isEditing={isEditing}
            onChangeText={setDailyCalories}
            placeholder="e.g. 2000"
            keyboardType="number-pad"
            theme={theme}
          />

          <View style={styles.rowPair}>
            <InfoTile
              label={t('CalorieCounterScreen.dailyProtein')}
              value={dailyProtein}
              icon={<Text style={{ fontSize: wp('4%') }}>🍗</Text>}
              isEditing={isEditing}
              onChangeText={setDailyProtein}
              placeholder="e.g. 150"
              keyboardType="number-pad"
              theme={theme}
            />
            <InfoTile
              label={t('CalorieCounterScreen.dailyCarbs')}
              value={dailyCarbs}
              icon={<Text style={{ fontSize: wp('4%') }}>🍚</Text>}
              isEditing={isEditing}
              onChangeText={setDailyCarbs}
              placeholder="e.g. 200"
              keyboardType="number-pad"
              theme={theme}
            />
            <InfoTile
              label={t('CalorieCounterScreen.dailyFat')}
              value={dailyFat}
              icon={<Text style={{ fontSize: wp('4%') }}>🥑</Text>}
              isEditing={isEditing}
              onChangeText={setDailyFat}
              placeholder="e.g. 60"
              keyboardType="number-pad"
              theme={theme}
            />
          </View>
        </View>
      </KeyboardAwareScrollView>

      <PickerModal
        visible={goalModal} title={t('CalorieCounterScreen.primaryGoal')}
        options={GOAL_OPTIONS} selected={goal} onSelect={setGoal}
        onClose={() => setGoalModal(false)} theme={theme}
      />
      <PickerModal
        visible={activityModal} title={t('CalorieCounterScreen.activityLevel')}
        options={ACTIVITY_OPTIONS} selected={activityLevel} onSelect={setActivityLevel}
        onClose={() => setActivityModal(false)} theme={theme}
      />
      <PickerModal
        visible={dietModal} title={t('CalorieCounterScreen.dietType')}
        options={DIET_OPTIONS} selected={dietType} onSelect={setDietType}
        onClose={() => setDietModal(false)} theme={theme}
      />

      <AppAlert
        visible={autoCalcAlertVisible}
        title={t('CalorieCounterScreen.autoCalcConfirmTitle', 'Auto Calculate Macros?')}
        message={t('CalorieCounterScreen.autoCalcConfirmMessage', 'This will overwrite your custom macro goals based on your primary goal and activity level. Do you want to continue?')}
        actions={[
          { label: t('CalorieCounterScreen.autoCalcConfirmNo', 'Cancel'), onPress: () => setAutoCalcAlertVisible(false) },
          { 
            label: t('CalorieCounterScreen.autoCalcConfirmYes', 'Auto Calculate'), 
            onPress: () => {
              setAutoCalcAlertVisible(false);
              handleAutoCalculate();
            }, 
            type: 'primary' 
          },
        ]}
        onClose={() => setAutoCalcAlertVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingBottom: hp('2%'),
  },
  headerBtn: { padding: wp('1%') },
  headerTitle: { fontSize: wp('5%') },
  saveChip: {
    paddingHorizontal: wp('5%'), paddingVertical: hp('0.9%'),
    borderRadius: wp('3%'), minWidth: wp('18%'), alignItems: 'center',
  },
  saveChipText: { color: '#fff', fontSize: wp('4%') },
  editChip: {
    flexDirection: 'row', alignItems: 'center', gap: wp('1.5%'),
    paddingHorizontal: wp('4%'), paddingVertical: hp('0.9%'),
    borderRadius: wp('3%'), borderWidth: 1,
  },
  editChipText: { fontSize: wp('3.8%') },
  scroll: { paddingHorizontal: wp('5%'), paddingTop: hp('1%') },
  sectionDesc: { fontSize: wp('3.8%'), marginBottom: hp('3%'), lineHeight: wp('5.5%') },
  divider: { height: hp('1%') },
  grid: { gap: hp('2%') },
  rowPair: { flexDirection: 'row', gap: wp('3.5%') },
  autoCalcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
    paddingVertical: hp('1.8%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    marginTop: hp('1%'),
    marginBottom: hp('1%'),
  },
  autoCalcBtnText: { fontSize: wp('4%') },
  tile: { borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%'), gap: hp('1.2%') },
  tileHeader: { flexDirection: 'row', alignItems: 'center', gap: wp('2%') },
  tileIcon: {
    width: wp('7.5%'), height: wp('7.5%'), borderRadius: wp('2.5%'),
    alignItems: 'center', justifyContent: 'center',
  },
  tileLabel: { fontSize: wp('3.2%'), textTransform: 'uppercase', letterSpacing: 0.5 },
  tileValue: { fontSize: wp('4.8%') },
  tileInput: { fontSize: wp('4.8%'), padding: 0 },
  pickRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: wp('6%'), borderTopRightRadius: wp('6%'),
    paddingTop: hp('1%'), paddingBottom: hp('4%'), maxHeight: hp('55%'),
  },
  sheetHandle: { width: wp('10%'), height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: hp('2%') },
  sheetTitle: { fontSize: wp('4.8%'), paddingHorizontal: wp('5%'), marginBottom: hp('1%') },
  sheetOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingVertical: hp('2%'), borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetOptionText: { fontSize: wp('4.2%') },
});

export default CalorieCounterScreen;
