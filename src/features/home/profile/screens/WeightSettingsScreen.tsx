import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, Modal, KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Scale, Ruler, Target, Activity, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';

import { useAppTheme } from '../../../../theme/ThemeContext';
import AppAlert from '../../../../components/AppAlert';
import { database } from '../../../../database';
import User from '../../../../database/models/User';
import { UnitHelper } from '../../../../utils/UnitHelper';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';

const WEIGHT_COLOR = '#fb5726';

type WeightUnit = 'kg' | 'lbs';
type HeightUnit = 'cm' | 'ft';

const WeightSettingsScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  // DB values (always stored in kg / cm)
  const [userRecord, setUserRecord] = useState<User | null>(null);
  const [currentWeightKg, setCurrentWeightKg] = useState(0);
  const [goalWeightKg, setGoalWeightKg] = useState(0);
  const [heightCm, setHeightCm] = useState(0);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');

  // Edit modal
  const [editModal, setEditModal] = useState<{ visible: boolean; field: string; title: string; value: string }>({
    visible: false, field: '', title: '', value: '',
  });

  // Alert
  const [alertCfg, setAlertCfg] = useState({ visible: false, title: '', message: '', variant: 'success' as 'success' | 'error' });

  useEffect(() => { loadUser(); }, []);

  const loadUser = async () => {
    try {
      const uid = auth().currentUser?.uid;
      if (!uid) return;
      const users = await database.get<User>('users').query(Q.where('firebase_uid', uid)).fetch();
      if (users.length > 0) {
        const u = users[0];
        setUserRecord(u);
        setCurrentWeightKg(u.currentWeight || 0);
        setGoalWeightKg(u.targetWeight || 0);
        setHeightCm(u.height || 0);
        setWeightUnit((u.weightUnit as WeightUnit) || 'kg');
        setHeightUnit((u.heightUnit as HeightUnit) || 'cm');
      }
    } catch (_) {}
  };

  const saveField = async (field: string, rawValue: string) => {
    if (!userRecord) return;
    const num = parseFloat(rawValue);
    if (isNaN(num) || num <= 0) {
      setAlertCfg({ visible: true, title: t('WeightSettings.invalidValue'), message: field === 'height' ? t('WeightSettings.invalidHeightMsg') : t('WeightSettings.invalidWeightMsg'), variant: 'error' });
      return;
    }

    try {
      await database.write(async () => {
        await userRecord.update((u: User) => {
          if (field === 'currentWeight') {
            const kg = UnitHelper.weight.toKg(num, weightUnit);
            u.currentWeight = Math.round(kg * 10) / 10;
            setCurrentWeightKg(u.currentWeight);
          } else if (field === 'goalWeight') {
            const kg = UnitHelper.weight.toKg(num, weightUnit);
            u.targetWeight = Math.round(kg * 10) / 10;
            setGoalWeightKg(u.targetWeight);
          } else if (field === 'height') {
            const cm = heightUnit === 'ft' ? num * 30.48 : num; // If ft, convert total feet to cm
            u.height = Math.round(cm * 10) / 10;
            setHeightCm(u.height);
          }
        });
      });
      setEditModal({ visible: false, field: '', title: '', value: '' });
      setAlertCfg({ visible: true, title: t('WeightSettings.saved'), message: t('WeightSettings.savedMsg'), variant: 'success' });
    } catch (_) {
      setAlertCfg({ visible: true, title: t('WeightSettings.invalidValue'), message: 'Failed to save.', variant: 'error' });
    }
  };

  const saveUnit = async (type: 'weight' | 'height', val: string) => {
    if (!userRecord) return;
    try {
      await database.write(async () => {
        await userRecord.update((u: User) => {
          if (type === 'weight') { u.weightUnit = val; setWeightUnit(val as WeightUnit); }
          else { u.heightUnit = val; setHeightUnit(val as HeightUnit); }
        });
      });
    } catch (_) {}
  };

  // Display helpers
  const displayWeight = (kg: number) => Math.round(UnitHelper.weight.toDisplay(kg, weightUnit) * 10) / 10;
  const wLabel = weightUnit === 'lbs' ? t('WeightSettings.lbs') : t('WeightSettings.kg');

  const displayHeight = (cm: number) => {
    if (heightUnit === 'ft') {
      const totalIn = cm / 2.54;
      const ft = Math.floor(totalIn / 12);
      const inches = Math.round(totalIn % 12);
      return `${ft}'${inches}"`;
    }
    return `${Math.round(cm)}`;
  };
  const hLabel = heightUnit === 'ft' ? t('WeightSettings.feet') : t('WeightSettings.cm');

  // BMI
  const heightM = heightCm / 100;
  const bmi = heightM > 0 && currentWeightKg > 0 ? Math.round((currentWeightKg / (heightM * heightM)) * 10) / 10 : 0;
  const bmiCategory = bmi < 18.5 ? t('WeightSettings.underweight') : bmi < 25 ? t('WeightSettings.normal') : bmi < 30 ? t('WeightSettings.overweight') : t('WeightSettings.obese');
  const bmiColor = bmi < 18.5 ? '#3B82F6' : bmi < 25 ? '#10B981' : bmi < 30 ? '#F59E0B' : '#EF4444';
  const bmiPct = Math.min(bmi / 40, 1);

  // Diff to goal
  const diffToGoal = goalWeightKg > 0 ? displayWeight(currentWeightKg) - displayWeight(goalWeightKg) : 0;
  const diffStr = diffToGoal > 0 ? `-${Math.abs(Math.round(diffToGoal * 10) / 10)}` : `+${Math.abs(Math.round(diffToGoal * 10) / 10)}`;

  const openEdit = (field: string, title: string, currentVal: number) => {
    setEditModal({ visible: true, field, title, value: String(currentVal) });
  };

  const SettingRow = ({ icon, label, value, unit, onPress, color = WEIGHT_COLOR }: any) => (
    <TouchableOpacity style={[s.row, { borderBottomColor: C.inputBorder }]} onPress={onPress} activeOpacity={0.7}>
      <View style={[s.rowIcon, { backgroundColor: color + '18' }]}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[s.rowLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{label}</Text>
        <Text style={[s.rowValue, { color: C.text, fontFamily: theme.fonts?.black }]}>
          {value} <Text style={[s.rowUnit, { color: C.subText }]}>{unit}</Text>
        </Text>
      </View>
      <ChevronRight size={wp('5%')} color={C.subText} />
    </TouchableOpacity>
  );

  const UnitToggle = ({ label, options, value, onChange }: { label: string; options: { key: string; label: string }[]; value: string; onChange: (v: string) => void }) => (
    <View style={[s.unitRow, { borderBottomColor: C.inputBorder }]}>
      <Text style={[s.unitLabel, { color: C.text, fontFamily: theme.fonts?.bold }]}>{label}</Text>
      <View style={[s.unitToggle, { backgroundColor: isDark ? '#1F2937' : '#F3F4F6' }]}>
        {options.map(o => (
          <TouchableOpacity key={o.key} style={[s.unitBtn, value === o.key && { backgroundColor: WEIGHT_COLOR }]} onPress={() => onChange(o.key)}>
            <Text style={[s.unitBtnText, { color: value === o.key ? '#fff' : C.subText, fontFamily: theme.fonts?.bold }]}>{o.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[s.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('WeightSettings.title')}</Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Body Measurements */}
        <Text style={[s.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('WeightSettings.bodyMeasurements')}</Text>
        <View style={[s.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <SettingRow
            icon={<Scale size={wp('5%')} color={WEIGHT_COLOR} />}
            label={t('WeightSettings.currentWeight')}
            value={displayWeight(currentWeightKg)}
            unit={wLabel}
            onPress={() => openEdit('currentWeight', t('WeightSettings.editCurrentWeight'), displayWeight(currentWeightKg))}
          />
          <SettingRow
            icon={<Target size={wp('5%')} color="#10B981" />}
            label={t('WeightSettings.goalWeight')}
            value={displayWeight(goalWeightKg)}
            unit={`${wLabel}  ${goalWeightKg > 0 ? `(${diffStr} ${wLabel} ${t('WeightSettings.toGoal')})` : ''}`}
            onPress={() => openEdit('goalWeight', t('WeightSettings.editGoalWeight'), displayWeight(goalWeightKg))}
            color="#10B981"
          />
          <SettingRow
            icon={<Ruler size={wp('5%')} color="#3B82F6" />}
            label={t('WeightSettings.height')}
            value={displayHeight(heightCm)}
            unit={heightUnit === 'ft' ? '' : hLabel}
            onPress={() => openEdit('height', t('WeightSettings.editHeight'), heightUnit === 'ft' ? Math.round((heightCm / 30.48) * 10) / 10 : Math.round(heightCm))}
            color="#3B82F6"
          />
        </View>

        {/* Units */}
        <Text style={[s.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('WeightSettings.units')}</Text>
        <View style={[s.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <UnitToggle
            label={t('WeightSettings.weightUnit')}
            options={[{ key: 'kg', label: 'kg' }, { key: 'lbs', label: 'lbs' }]}
            value={weightUnit}
            onChange={(v) => saveUnit('weight', v)}
          />
          <UnitToggle
            label={t('WeightSettings.heightUnit')}
            options={[{ key: 'cm', label: 'cm' }, { key: 'ft', label: 'ft / in' }]}
            value={heightUnit}
            onChange={(v) => saveUnit('height', v)}
          />
        </View>

        {/* BMI */}
        <Text style={[s.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('WeightSettings.bmiSection')}</Text>
        <TouchableOpacity 
          style={[s.card, { backgroundColor: C.card, borderColor: C.inputBorder, padding: wp('5%') }]}
          activeOpacity={0.7}
          onPress={() => navigation.navigate(ScreenNames.BMICalculatorScreen)}
        >
          <View style={s.bmiHeader}>
            <View style={[s.bmiCircle, { borderColor: bmiColor }]}>
              <Text style={[s.bmiValue, { color: bmiColor, fontFamily: theme.fonts?.black }]}>{bmi || '--'}</Text>
              <Text style={[s.bmiLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WeightSettings.bmi')}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: wp('5%') }}>
              <Text style={[s.bmiCatText, { color: bmiColor, fontFamily: theme.fonts?.bold }]}>{bmiCategory}</Text>
              <View style={[s.bmiBar, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]}>
                <View style={[s.bmiFill, { backgroundColor: bmiColor, width: `${bmiPct * 100}%` }]} />
              </View>
              <View style={s.bmiScale}>
                <Text style={[s.bmiScaleText, { color: C.subText }]}>18.5</Text>
                <Text style={[s.bmiScaleText, { color: C.subText }]}>25</Text>
                <Text style={[s.bmiScaleText, { color: C.subText }]}>30</Text>
                <Text style={[s.bmiScaleText, { color: C.subText }]}>40</Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>

        <View style={{ height: hp('6%') }} />
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={editModal.visible} transparent animationType="slide">
        <KeyboardAvoidingView style={s.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setEditModal(p => ({ ...p, visible: false }))} activeOpacity={1} />
          <View style={[s.modalContent, { backgroundColor: C.card, paddingBottom: Math.max(insets.bottom + hp('2%'), hp('4%')) }]}>
            <View style={s.modalHandle} />
            <Text style={[s.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{editModal.title}</Text>
            <TextInput
              value={editModal.value}
              onChangeText={(v) => setEditModal(p => ({ ...p, value: v }))}
              keyboardType="decimal-pad"
              autoFocus
              placeholder={t('WeightSettings.enterValue')}
              placeholderTextColor={C.subText}
              style={[s.modalInput, { color: C.text, borderColor: C.inputBorder, backgroundColor: C.inputBackground, fontFamily: theme.fonts?.black }]}
            />
            <View style={s.modalActions}>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: C.inputBackground }]} onPress={() => setEditModal(p => ({ ...p, visible: false }))}>
                <Text style={[s.modalBtnText, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('WeightSettings.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: WEIGHT_COLOR }]} onPress={() => saveField(editModal.field, editModal.value)}>
                <Text style={[s.modalBtnText, { color: '#fff', fontFamily: theme.fonts?.bold }]}>{t('WeightSettings.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AppAlert
        visible={alertCfg.visible}
        onClose={() => setAlertCfg(p => ({ ...p, visible: false }))}
        title={alertCfg.title}
        message={alertCfg.message}
        variant={alertCfg.variant}
        icon={alertCfg.variant}
        actions={[{ label: 'OK', onPress: () => setAlertCfg(p => ({ ...p, visible: false })), type: 'primary' }]}
      />
    </View>
  );
};

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('5%'), paddingBottom: hp('2%') },
  backBtn: { padding: wp('1%') },
  headerTitle: { fontSize: wp('5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('4%') },
  sectionTitle: { fontSize: wp('3.5%'), letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: hp('1%'), marginTop: hp('2%'), marginLeft: wp('1%') },
  card: { borderRadius: wp('4%'), borderWidth: 1, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },

  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: hp('2%'), paddingHorizontal: wp('4%'), gap: wp('3%'), borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: wp('10%'), height: wp('10%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: wp('3.2%'), marginBottom: hp('0.2%') },
  rowValue: { fontSize: wp('5%') },
  rowUnit: { fontSize: wp('3.5%'), fontWeight: '400' },

  unitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: hp('1.8%'), paddingHorizontal: wp('4%'), borderBottomWidth: StyleSheet.hairlineWidth },
  unitLabel: { fontSize: wp('4%') },
  unitToggle: { flexDirection: 'row', borderRadius: wp('2.5%'), padding: 3 },
  unitBtn: { paddingHorizontal: wp('4%'), paddingVertical: hp('0.8%'), borderRadius: wp('2%') },
  unitBtnText: { fontSize: wp('3.5%') },

  bmiHeader: { flexDirection: 'row', alignItems: 'center' },
  bmiCircle: { width: wp('20%'), height: wp('20%'), borderRadius: wp('10%'), borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  bmiValue: { fontSize: wp('6%') },
  bmiLabel: { fontSize: wp('2.8%') },
  bmiCatText: { fontSize: wp('4.5%'), marginBottom: hp('1%') },
  bmiBar: { height: hp('1%'), borderRadius: hp('0.5%'), overflow: 'hidden', marginBottom: hp('0.5%') },
  bmiFill: { height: '100%', borderRadius: hp('0.5%') },
  bmiScale: { flexDirection: 'row', justifyContent: 'space-between' },
  bmiScaleText: { fontSize: wp('2.5%') },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: wp('6%'), borderTopRightRadius: wp('6%'), padding: wp('6%') },
  modalHandle: { width: wp('10%'), height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: hp('2%') },
  modalTitle: { fontSize: wp('5.5%'), marginBottom: hp('3%'), textAlign: 'center' },
  modalInput: { borderWidth: 1.5, borderRadius: wp('3%'), paddingHorizontal: wp('4%'), paddingVertical: hp('1.5%'), fontSize: wp('5%'), marginBottom: hp('4%') },
  modalActions: { flexDirection: 'row', gap: wp('3%') },
  modalBtn: { flex: 1, paddingVertical: hp('2%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: wp('4.5%') },
});

export default WeightSettingsScreen;
