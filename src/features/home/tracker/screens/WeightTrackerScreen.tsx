import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  ScrollView, TextInput, KeyboardAvoidingView, Platform, Modal, TouchableWithoutFeedback,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, Calendar, ArrowDown, ArrowUp, ChevronRight, Pencil, Trash2 } from 'lucide-react-native';
import DatePicker from 'react-native-date-picker';
import { useTranslation } from 'react-i18next';
import { Q } from '@nozbe/watermelondb';
import LinearGradient from 'react-native-linear-gradient';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { getLatestWeight, logWeight, getWeightHistoryAll, getBMI, deleteWeight } from '../services/trackerService';
import AppAlert from '../../../../components/AppAlert';
import { database } from '../../../../database';
import User from '../../../../database/models/User';
import WeightLog from '../../../../database/models/WeightLog';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { UnitHelper } from '../../../../utils/UnitHelper';
import auth from '@react-native-firebase/auth';

const WeightTrackerScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const [currentKg, setCurrentKg] = useState<number | null>(null);
  const [history, setHistory] = useState<{ weightKg: number; date: string }[]>([]);
  const [targetWeight, setTargetWeight] = useState<number | null>(null);
  const [startingWeight, setStartingWeight] = useState<number | null>(null);
  const [bmi, setBmi] = useState<{ bmi: number; category: string } | null>(null);
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [inputKg, setInputKg] = useState('');
  const [inputDate, setInputDate] = useState(new Date());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteEntryDate, setDeleteEntryDate] = useState<string | null>(null);

  // AppAlert State
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean; title: string; message: string; variant: 'info' | 'error' | 'success'; icon: 'info' | 'error' | 'success';
  }>({ visible: false, title: '', message: '', variant: 'info', icon: 'info' });

  const showAlert = (title: string, message: string, variant: 'info' | 'error' | 'success' = 'info') => {
    setAlertConfig({ visible: true, title, message, variant, icon: variant });
  };
  const closeAlert = () => setAlertConfig(prev => ({ ...prev, visible: false }));

  const load = useCallback(async () => {
    const [latest, hist, bmiData] = await Promise.all([
      getLatestWeight(), getWeightHistoryAll(), getBMI(),
    ]);
    if (latest) setCurrentKg(latest.weightKg);
    setHistory(hist);
    if (bmiData) setBmi({ bmi: bmiData.bmi, category: bmiData.category });

    try {
      const uid = auth().currentUser?.uid;
      if (!uid) return;
      const users = await database.get<User>('users')
        .query(Q.where('firebase_uid', uid))
        .fetch();
      if (users.length > 0) {
        const user = users[0];
        setTargetWeight(user.targetWeight || null);
        setWeightUnit((user.weightUnit as 'kg' | 'lbs') || 'kg');

        if (!latest) {
          setCurrentKg(user.currentWeight || null);
        }

        // Read starting weight: first ever weight log scoped to this user
        const firstLogs = await database.get<WeightLog>('weight_logs').query(
          Q.where('user_id', uid),  // Firebase UID
          Q.sortBy('date', Q.asc),
          Q.take(1)
        ).fetch();

        if (firstLogs.length > 0) {
          setStartingWeight(firstLogs[0].weightKg);
        } else {
          setStartingWeight(user.currentWeight || null);
        }

        if (latest && user.currentWeight !== latest.weightKg) {
          try {
            await database.write(async () => {
              await user.update((u: User) => {
                u.currentWeight = latest.weightKg;
              });
            });
          } catch (_) { /* silent */ }
        }
      }
    } catch (_) { /* silent */ }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openLogModal = (existing?: { weightKg: number; date: string }) => {
    if (existing) {
      setInputKg(UnitHelper.weight.toDisplay(existing.weightKg, weightUnit).toString());
      const [y, m, d] = existing.date.split('-').map(Number);
      setInputDate(new Date(y, m - 1, d));
    } else {
      setInputKg(currentKg ? String(currentKg) : '');
      setInputDate(new Date());
    }
    setModalVisible(true);
  };

  const handleSave = async () => {
    const inputValue = parseFloat(inputKg);
    const kg = UnitHelper.weight.toKg(inputValue, weightUnit);
    if (isNaN(kg) || kg < 20 || kg > 300) {
      showAlert(
        t('WeightTracker.invalidWeight', 'Invalid Weight'),
        t('WeightTracker.invalidWeightMsg', 'Please enter a valid weight.'),
        'error'
      );
      return;
    }
    setSaving(true);
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    const dateStr = (new Date(inputDate.getTime() - tzoffset)).toISOString().split('T')[0];

    await logWeight(kg, dateStr);

    setModalVisible(false);
    setInputKg('');
    await load();
    setSaving(false);
  };

  // Progress logic
  let progress = 0;
  if (currentKg !== null && startingWeight !== null && targetWeight !== null && startingWeight !== targetWeight) {
    progress = (startingWeight - currentKg) / (startingWeight - targetWeight);
    progress = Math.max(0, Math.min(1, progress));
  }
  if (currentKg !== null && currentKg === targetWeight) progress = 1;

  // History is sorted oldest-first from service. We reverse to display newest-first.
  const displayHistory = [...history].reverse();

  // Helper to format weight based on unit
  const formatWeight = (kg: number | null) => {
    if (kg === null) return '--';
    const val = UnitHelper.weight.toDisplay(kg, weightUnit);
    return (Math.round(val * 10) / 10).toString();
  };

  const wLabel = weightUnit === 'lbs' ? t('WeightSettings.lbs', 'lbs') : t('WeightTracker.kg', 'kg');

  // Delta from the latest vs. previous
  const overallDelta = displayHistory.length >= 2 
    ? (UnitHelper.weight.toDisplay(displayHistory[0].weightKg, weightUnit) - UnitHelper.weight.toDisplay(displayHistory[1].weightKg, weightUnit)).toFixed(1) 
    : '0.0';
  const overallDiff = parseFloat(overallDelta);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('WeightTracker.title', 'Weight Tracker')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Hero Top Card */}
        <LinearGradient
          colors={[C.primary, C.primary + 'E6']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.mainCard}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={[styles.cardLabel, { color: 'rgba(255,255,255,0.9)', fontFamily: theme.fonts?.medium }]}>
                {t('WeightTracker.current', 'Current Weight')}
              </Text>
              <View style={styles.currentWeightRow}>
                <Text style={[styles.currentWeightText, { color: '#FFF', fontFamily: theme.fonts?.black }]}>
                  {formatWeight(currentKg)}
                </Text>
                <Text style={[styles.unitText, { color: 'rgba(255,255,255,0.8)', fontFamily: theme.fonts?.medium }]}> {wLabel}</Text>
              </View>
            </View>

            {displayHistory.length >= 2 && (
              <View style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                {overallDiff <= 0 ? <ArrowDown size={wp('3.5%')} color="#FFF" /> : <ArrowUp size={wp('3.5%')} color="#FFF" />}
                <Text style={[styles.badgeText, { color: '#FFF', fontFamily: theme.fonts?.bold }]}>
                  {overallDiff <= 0 ? '' : '+'}{overallDelta} {wLabel}
                </Text>
              </View>
            )}
          </View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={styles.progressLabelsTop}>
              <Text style={[styles.progressLabelText, { color: 'rgba(255,255,255,0.8)', fontFamily: theme.fonts?.medium }]}>
                {t('WeightTracker.starting', 'Start')}: {formatWeight(startingWeight)}
              </Text>
              <Text style={[styles.progressLabelText, { color: 'rgba(255,255,255,0.8)', fontFamily: theme.fonts?.medium }]}>
                {t('WeightTracker.goal', 'Goal')}: {formatWeight(targetWeight)}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
              <View style={[styles.progressFill, { backgroundColor: '#FFF', width: `${progress * 100}%` }]} />
            </View>
          </View>

          {/* Bottom Row: BMI & Update Btn */}
          <View style={styles.heroBottomRow}>
            {bmi ? (
              <TouchableOpacity 
                style={[styles.bmiPill, { backgroundColor: 'rgba(255,255,255,0.25)' }]}
                onPress={() => navigation.navigate(ScreenNames.BMICalculatorScreen)}
                activeOpacity={0.8}
              >
                <Text style={[styles.bmiText, { color: '#FFF', fontFamily: theme.fonts?.bold }]}>
                  {t('WeightTracker.bmi', 'BMI')} {bmi.bmi} · {bmi.category}
                </Text>
              </TouchableOpacity>
            ) : <View />}

            <TouchableOpacity style={[styles.updateBtn, { backgroundColor: '#FFF' }]} onPress={() => openLogModal()} activeOpacity={0.85}>
              <Text style={[styles.updateBtnText, { color: C.primary, fontFamily: theme.fonts?.bold }]}>
                {t('WeightTracker.update', '+ Log')}
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* History List */}
        <View style={[styles.historyContainer, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <View style={styles.historyHeader}>
            <Text style={[styles.historyTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
              {t('WeightTracker.history', 'History')}
            </Text>
            <TouchableOpacity
              style={styles.viewAllBtn}
              onPress={() => navigation.navigate(ScreenNames.WeightHistoryScreen)}
            >
              <Text style={[styles.viewAllText, { color: C.primary, fontFamily: theme.fonts?.bold }]}>
                {t('WeightTracker.viewAll', 'View All')}
              </Text>
              <ChevronRight size={wp('4%')} color={C.primary} />
            </TouchableOpacity>
          </View>

          {displayHistory.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Text style={[styles.emptyText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {t('WeightTracker.noHistory', 'No weight entries yet')}
              </Text>
            </View>
          ) : (
            displayHistory.map((h, i) => {
              const prevEntry = displayHistory[i + 1];
              let diff = 0;
              if (prevEntry) {
                const currentVal = UnitHelper.weight.toDisplay(h.weightKg, weightUnit);
                const prevVal = UnitHelper.weight.toDisplay(prevEntry.weightKg, weightUnit);
                diff = currentVal - prevVal;
              }

              const isDown = diff < 0;
              const isUp = diff > 0;
              const diffStr = diff === 0 ? '0.0' : diff.toFixed(1);

              return (
                <View
                  key={i}
                  style={[styles.historyItem, {
                    borderBottomColor: C.inputBorder,
                    borderBottomWidth: i === displayHistory.length - 1 ? 0 : StyleSheet.hairlineWidth,
                  }]}
                >
                  <View style={styles.historyItemLeft}>
                    <Text style={[styles.historyItemWeight, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                      {formatWeight(h.weightKg)} {wLabel}
                    </Text>
                    <Text style={[styles.historyItemDate, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                      {h.date}
                    </Text>
                  </View>

                  <View style={styles.historyItemRight}>
                    {prevEntry && (
                      <View style={[styles.listBadge, {
                        backgroundColor: isDown ? '#10B98118' : isUp ? '#EF444418' : C.inputBorder + '40',
                      }]}>
                        {isDown ? <ArrowDown size={wp('3.5%')} color="#10B981" /> : isUp ? <ArrowUp size={wp('3.5%')} color="#EF4444" /> : null}
                        <Text style={[styles.badgeText, {
                          color: isDown ? '#10B981' : isUp ? '#EF4444' : C.subText,
                          fontFamily: theme.fonts?.bold,
                        }]}>
                          {isUp ? '+' : ''}{diffStr} {wLabel}
                        </Text>
                      </View>
                    )}
                    <View style={styles.actions}>
                      <TouchableOpacity style={styles.actionBtn} onPress={() => openLogModal(h)} hitSlop={{top:10,bottom:10,left:10,right:10}}>
                        <Pencil size={wp('4%')} color={C.subText} />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.actionBtn} onPress={() => setDeleteEntryDate(h.date)} hitSlop={{top:10,bottom:10,left:10,right:10}}>
                        <Trash2 size={wp('4%')} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <View style={{ height: hp('4%') }} />
      </ScrollView>

      {/* Log Weight Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalContent, { backgroundColor: C.card, paddingBottom: Math.max(insets.bottom + hp('2%'), hp('4%')) }]}>
                <View style={styles.modalHandle} />
                <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
                  {t('WeightTracker.logWeight', 'Log Weight')}
                </Text>

                {/* Date Selector */}
                <TouchableOpacity
                  style={[styles.dateSelector, { borderColor: C.inputBorder, backgroundColor: C.inputBackground }]}
                  onPress={() => setDatePickerOpen(true)}
                >
                  <Calendar color={C.text} size={wp('5%')} />
                  <Text style={[styles.dateSelectorText, { color: C.text, fontFamily: theme.fonts?.medium }]}>
                    {inputDate.toLocaleDateString()}
                  </Text>
                </TouchableOpacity>

                <DatePicker
                  modal
                  mode="date"
                  open={datePickerOpen}
                  date={inputDate}
                  maximumDate={new Date()}
                  onConfirm={(date) => { setDatePickerOpen(false); setInputDate(date); }}
                  onCancel={() => { setDatePickerOpen(false); }}
                  theme={isDark ? 'dark' : 'light'}
                />

                {/* Weight Input */}
                <View style={styles.modalInputRow}>
                  <TextInput
                    value={inputKg}
                    onChangeText={setInputKg}
                    placeholder={t('WeightTracker.enterWeight', 'Enter weight')}
                    placeholderTextColor={C.subText}
                    keyboardType="decimal-pad"
                    autoFocus
                    style={[styles.modalInput, { color: C.text, borderColor: C.inputBorder, backgroundColor: C.inputBackground, fontFamily: theme.fonts?.black }]}
                  />
                  <Text style={[styles.modalUnit, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                    {wLabel}
                  </Text>
                </View>

                {/* Actions */}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: C.inputBackground }]}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text style={[styles.modalBtnText, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                      {t('WeightTracker.cancel', 'Cancel')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: C.primary, opacity: !inputKg ? 0.5 : 1 }]}
                    onPress={handleSave}
                    disabled={saving || !inputKg}
                  >
                    <Text style={[styles.modalBtnText, { color: '#fff', fontFamily: theme.fonts?.bold }]}>
                      {saving ? '...' : t('WeightTracker.save', 'Save')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Delete Confirmation Alert */}
      <AppAlert
        visible={!!deleteEntryDate}
        title={t('WeightTracker.deleteConfirmTitle', 'Delete Weight')}
        message={t('WeightTracker.deleteConfirmMsg', 'Are you sure you want to delete this weight entry?')}
        variant="warning"
        icon="warning"
        onClose={() => setDeleteEntryDate(null)}
        actions={[
          { label: t('common.cancel', 'Cancel'), onPress: () => setDeleteEntryDate(null), type: 'secondary' },
          { 
            label: t('common.delete', 'Delete'), 
            onPress: async () => {
              if (deleteEntryDate) {
                await deleteWeight(deleteEntryDate);
                setDeleteEntryDate(null);
                load();
              }
            }, 
            type: 'danger' 
          }
        ]}
      />

      <AppAlert
        visible={alertConfig.visible}
        onClose={closeAlert}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        icon={alertConfig.icon}
        actions={[{ label: t('common.ok', 'OK'), onPress: closeAlert, type: 'primary' }]}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingBottom: hp('2%'),
  },
  backBtn: { padding: wp('1%') },
  headerTitle: { fontSize: wp('5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('4%'), gap: hp('2.5%') },

  // Top Card
  mainCard: {
    borderRadius: wp('5%'),
    padding: wp('6%'),
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  cardLabel: { fontSize: wp('3.8%'), marginBottom: hp('0.5%') },
  currentWeightRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: hp('3%') },
  currentWeightText: { fontSize: wp('11%'), letterSpacing: -1 },
  unitText: { fontSize: wp('5%'), fontWeight: '500' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: wp('1%'),
    paddingHorizontal: wp('3%'), paddingVertical: hp('0.6%'), borderRadius: wp('5%'),
  },
  badgeText: { fontSize: wp('3.5%') },

  // Progress Bar inside Top Card
  progressContainer: { marginBottom: hp('3%') },
  progressLabelsTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: hp('0.8%') },
  progressLabelText: { fontSize: wp('3.2%') },
  progressTrack: { height: hp('1%'), borderRadius: hp('0.5%'), width: '100%', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: hp('0.5%') },

  // Bottom Row
  heroBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bmiPill: {
    paddingHorizontal: wp('4%'), paddingVertical: hp('1%'),
    borderRadius: wp('4%'),
  },
  bmiText: { fontSize: wp('3.5%') },

  updateBtn: {
    paddingHorizontal: wp('5%'), paddingVertical: hp('1.2%'), borderRadius: wp('4%'),
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  updateBtnText: { fontSize: wp('4%') },

  // History List
  historyContainer: {
    borderRadius: wp('4%'),
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('2%'),
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('1.5%') },
  historyTitle: { fontSize: wp('4.5%') },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: wp('0.5%') },
  viewAllText: { fontSize: wp('3.5%') },

  emptyHistory: { paddingVertical: hp('3%'), alignItems: 'center' },
  emptyText: { fontSize: wp('3.5%') },

  historyItem: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: hp('1.8%'),
  },
  historyItemLeft: { gap: hp('0.4%') },
  historyItemWeight: { fontSize: wp('4.2%') },
  historyItemDate: { fontSize: wp('3.2%') },
  historyItemRight: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  listBadge: {
    flexDirection: 'row', alignItems: 'center', gap: wp('1%'),
    paddingHorizontal: wp('2%'), paddingVertical: hp('0.4%'), borderRadius: wp('3%'),
  },
  actions: { flexDirection: 'row', gap: wp('2%'), marginLeft: wp('1%') },
  actionBtn: { padding: wp('1.5%') },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: wp('6%'), borderTopRightRadius: wp('6%'), padding: wp('6%') },
  modalHandle: {
    width: wp('10%'), height: 4, borderRadius: 2,
    backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: hp('2%'),
  },
  modalTitle: { fontSize: wp('5.5%'), marginBottom: hp('3%'), textAlign: 'center' },
  dateSelector: {
    flexDirection: 'row', alignItems: 'center', gap: wp('3%'),
    borderWidth: 1.5, borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'), paddingVertical: hp('1.5%'), marginBottom: hp('2%'),
  },
  dateSelectorText: { fontSize: wp('4.5%') },
  modalInputRow: { flexDirection: 'row', alignItems: 'center', gap: wp('3%'), marginBottom: hp('4%') },
  modalInput: {
    flex: 1, borderWidth: 1.5, borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'), paddingVertical: hp('1.5%'), fontSize: wp('5%'),
  },
  modalUnit: { fontSize: wp('5%') },
  modalActions: { flexDirection: 'row', gap: wp('3%') },
  modalBtn: { flex: 1, paddingVertical: hp('2%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: wp('4.5%') },
});

export default WeightTrackerScreen;
