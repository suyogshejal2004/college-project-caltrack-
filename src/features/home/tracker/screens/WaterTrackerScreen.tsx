import React, { useCallback, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  ScrollView, Modal, TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Pencil, ChevronDown, ChevronUp, Settings } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { AnimatedCircularProgress } from 'react-native-circular-progress';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { getWaterForDate, logWaterDrink, setWaterGoal } from '../services/trackerService';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import { unityAdsService } from '../../../../services/UnityAdsService';
import { DRINK_TYPES, DrinkType } from '../data/drinkData';
import DrinkPicker from '../components/DrinkPicker';
import { useWaterSettingsStore } from '../store/useWaterSettingsStore';
import { formatWaterUnit, getUnitLabel, convertWaterFromMl, convertWaterToMl } from '../../../../utils/waterUnitConverter';
import { ReviewService } from '../../../../services/ReviewService';

// ── helpers ──────────────────────────────────────────────────────────────────
const getLocalYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DAY_ABBR = ['S','M','T','W','T','F','S'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function getWeekDates() {
  const today = new Date();
  const dow = today.getDay();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - dow + i);
    return { label: DAYS[i], num: d.getDate(), isToday: i === dow, dateStr: getLocalYMD(d) };
  });
}

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    cells.push(dateStr);
  }
  // pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const WATER_BLUE = '#3B82F6';

// ── Main Screen ───────────────────────────────────────────────────────────────
const WaterTrackerScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';
  
  const { cupUnit } = useWaterSettingsStore();

  const [goalMl, setGoalMl] = useState(2500);
  const [activeDate, setActiveDate] = useState(() => getLocalYMD(new Date()));
  const [totalMl, setTotalMl] = useState(0);
  const [logs, setLogs] = useState<{ ml: number; time: string; id: string; drinkName: string; drinkEmoji: string; hydrationPct: number }[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [selectedDrink, setSelectedDrink] = useState<DrinkType>(DRINK_TYPES[0]);
  const [selectedMl, setSelectedMl] = useState(250);

  // Goal edit
  const [editGoalVisible, setEditGoalVisible] = useState(false);
  const [tempGoal, setTempGoal] = useState('');
  const [isAdLoaded, setIsAdLoaded] = useState(false);
  // Calendar
  const [calExpanded, setCalExpanded] = useState(false);
  const today = new Date();
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [calYear, setCalYear] = useState(today.getFullYear());

  const clickCount = useRef(0);
  const weekDates = getWeekDates();
  const todayStr = getLocalYMD(today);
  const monthDays = getMonthDays(calYear, calMonth);
  const load = useCallback(async () => {
    const data = await getWaterForDate(activeDate);
    setGoalMl(data.goal);
    setTotalMl(data.ml || 0);
    setLogs(data.history || []);
  }, [activeDate]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleDrinkConfirm = async (drink: DrinkType, ml: number) => {
    setSelectedDrink(drink);
    setSelectedMl(ml);

    const waterContrib = Math.round(ml * drink.hydrationPct / 100);
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Optimistic update
    setTotalMl(prev => prev + waterContrib);
    setLogs(prev => [{ ml, time: timeStr, id: Date.now().toString(), drinkName: drink.name, drinkEmoji: drink.emoji, hydrationPct: drink.hydrationPct }, ...prev]);

    await logWaterDrink(ml, timeStr, activeDate, drink.name, drink.emoji, drink.hydrationPct);
    
    if (totalMl < goalMl && totalMl + waterContrib >= goalMl) {
      ReviewService.triggerSmartReview('water_goal_reached');
    }

    if (!SubscriptionHelper.isPro()) {
      clickCount.current += 1;
      // Every 4 drinks: show a Unity playable interstitial (non-intrusive)
      if (clickCount.current % 4 === 0) {
        unityAdsService.showInterstitial();
      }
    }
  };

  const handleSaveGoal = async () => {
    const newGoalVal = parseFloat(tempGoal);
    if (!isNaN(newGoalVal) && newGoalVal > 0) {
      // convert back to mL for storing
      const newGoalMl = Math.round(convertWaterToMl(newGoalVal, cupUnit));
      setGoalMl(newGoalMl);
      await setWaterGoal(newGoalMl);
    }
    setEditGoalVisible(false);
  };

  const pct = Math.min(totalMl / goalMl, 1);

  return (
    <View style={[s.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('3%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn}>
          <ChevronLeft size={wp('6%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.title')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate(ScreenNames.WaterSettingsScreen as never)} style={s.iconBtn}>
          <Settings size={wp('6%')} color={C.text} />
        </TouchableOpacity>
      </View>

      {/* Weekly strip */}
      <View style={[s.weekStrip, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
        {weekDates.map((d, i) => {
          const isActive = d.dateStr === activeDate;
          return (
            <TouchableOpacity
              key={i}
              style={s.dayItem}
              onPress={() => setActiveDate(d.dateStr)}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
            >
              <Text style={[s.dayLabel, { color: isActive ? WATER_BLUE : C.subText, fontFamily: theme.fonts?.medium }]}>{d.label}</Text>
              <View style={[
                s.dayNumWrap,
                isActive && { backgroundColor: WATER_BLUE, borderColor: WATER_BLUE },
                !isActive && { borderColor: C.inputBorder },
              ]}>
                <Text style={[s.dayNum, { color: isActive ? '#fff' : C.text, fontFamily: theme.fonts?.black }]}>{d.num}</Text>
              </View>
              {d.isToday && <View style={[s.dayDot, { backgroundColor: isActive ? '#fff' : WATER_BLUE }]} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Expand/collapse chevron */}
      <TouchableOpacity
        style={s.weekChevron}
        onPress={() => setCalExpanded(v => !v)}
        hitSlop={{ top: 8, bottom: 8, left: 20, right: 20 }}
      >
        {calExpanded
          ? <ChevronUp size={wp('4.5%')} color={WATER_BLUE} />
          : <ChevronDown size={wp('4.5%')} color={C.subText} />
        }
      </TouchableOpacity>

      {/* Full month calendar */}
      {calExpanded && (
        <View style={[s.monthCal, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <View style={s.monthHeader}>
            <TouchableOpacity onPress={() => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); }}>
              <ChevronLeft size={wp('5.5%')} color={C.text} />
            </TouchableOpacity>
            <Text style={[s.monthTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
              {MONTHS[calMonth]} {calYear}
            </Text>
            <TouchableOpacity onPress={() => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); }}>
              <View style={{ transform: [{ scaleX: -1 }] }}>
                <ChevronLeft size={wp('5.5%')} color={C.text} />
              </View>
            </TouchableOpacity>
          </View>
          <View style={s.calDowRow}>
            {DAY_ABBR.map((d, i) => (
              <Text key={i} style={[s.calDow, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{d}</Text>
            ))}
          </View>
          <View style={s.calGrid}>
            {monthDays.map((dateStr, i) => {
              if (!dateStr) return <View key={i} style={s.calCell} />;
              const dayNum = parseInt(dateStr.split('-')[2], 10);
              const isActive = dateStr === activeDate;
              const isToday = dateStr === todayStr;
              return (
                <TouchableOpacity key={i} style={s.calCell} onPress={() => { setActiveDate(dateStr); setCalExpanded(false); }}>
                  <View style={[s.calDayWrap, isActive && { backgroundColor: WATER_BLUE }, !isActive && isToday && { borderWidth: 1.5, borderColor: WATER_BLUE }]}>
                    <Text style={[s.calDayNum, { color: isActive ? '#fff' : isToday ? WATER_BLUE : C.text, fontFamily: isActive || isToday ? theme.fonts?.black : theme.fonts?.medium }]}>
                      {dayNum}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Circular Progress */}
        <View style={{ marginBottom: hp('3%'), alignItems: 'center' }}>
          <AnimatedCircularProgress
            size={wp('68%')} width={wp('4.5%')} fill={pct * 100}
            tintColor={WATER_BLUE} backgroundColor={C.inputBorder} rotation={0} lineCap="round"
          >
            {() => (
              <View style={{ alignItems: 'center' }}>
                <Text style={{ fontSize: wp('12%') }}>💧</Text>
                <Text style={[s.amountText, { color: C.text, fontFamily: theme.fonts?.black }]}>
                  {cupUnit === 'liter' ? convertWaterFromMl(totalMl, cupUnit).toFixed(2) : Math.round(convertWaterFromMl(totalMl, cupUnit))}
                  <Text style={[s.amountUnit, { color: C.subText }]}> {getUnitLabel(cupUnit)}</Text>
                </Text>
                <View style={s.goalRow}>
                  <Text style={[s.goalText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                    {t('WaterTracker.goalLabel', { goal: formatWaterUnit(goalMl, cupUnit) })}
                  </Text>
                  <TouchableOpacity onPress={() => { 
                    // Set temp goal in the current unit
                    const displayGoal = convertWaterFromMl(goalMl, cupUnit);
                    const displayGoalStr = cupUnit === 'liter' ? displayGoal.toFixed(2) : Math.round(displayGoal).toString();
                    setTempGoal(displayGoalStr); 
                    setEditGoalVisible(true); 
                  }}>
                    <Pencil size={wp('3.5%')} color={WATER_BLUE} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </AnimatedCircularProgress>
        </View>

        {/* Quick drink shortcuts */}
        <Text style={[s.sectionTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.quickAdd')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: hp('3%') }}>
          <View style={{ flexDirection: 'row', gap: wp('3%'), paddingHorizontal: wp('1%') }}>
            {DRINK_TYPES.slice(0, 6).map(d => (
              <TouchableOpacity
                key={d.id}
                onPress={() => handleDrinkConfirm(d, d.defaultMl)}
                style={[s.quickChip, { backgroundColor: d.color + '18', borderColor: d.color + '50' }]}
              >
                <Text style={{ fontSize: wp('5.5%') }}>{d.emoji}</Text>
                <View>
                  <Text style={[s.chipName, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t(d.nameKey)}</Text>
                  <Text style={[s.chipMl, { color: d.color }]}>{formatWaterUnit(d.defaultMl, cupUnit)} · {d.hydrationPct}%</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* History */}
        <View style={s.historyHeader}>
          <Text style={[s.historyTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.todayLog')}</Text>
          <TouchableOpacity onPress={() => navigation.navigate(ScreenNames.WaterHistoryScreen as never)}>
            <Text style={[s.viewAll, { color: WATER_BLUE, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.viewAll')}</Text>
          </TouchableOpacity>
        </View>

        {logs.length === 0 ? (
          <Text style={[s.empty, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {t('WaterTracker.noLogs')}
          </Text>
        ) : (
          logs.slice(0, 5).map((l, i) => {
            const waterEquiv = Math.round(l.ml * l.hydrationPct / 100);
            const drinkColor = DRINK_TYPES.find(d => d.name === l.drinkName)?.color || WATER_BLUE;
            return (
              <View key={l.id || i} style={[s.logRow, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
                <View style={[s.logIcon, { backgroundColor: drinkColor + '20' }]}>
                  <Text style={{ fontSize: wp('5.5%') }}>{l.drinkEmoji}</Text>
                </View>
                <View style={s.logInfo}>
                  <Text style={[s.logName, { color: C.text, fontFamily: theme.fonts?.black }]}>
                    {DRINK_TYPES.find(d => d.name === l.drinkName)?.nameKey
                      ? t(DRINK_TYPES.find(d => d.name === l.drinkName)!.nameKey)
                      : l.drinkName}
                  </Text>
                  <Text style={[s.logTime, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{l.time}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[s.logMl, { color: C.text, fontFamily: theme.fonts?.black }]}>{formatWaterUnit(l.ml, cupUnit)}</Text>
                  <Text style={[s.logEquiv, { color: drinkColor }]}>{t('WaterTracker.waterEquiv', { ml: formatWaterUnit(waterEquiv, cupUnit) })}</Text>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: hp('14%') }} />
      </ScrollView>

      {/* Ad */}
      {!SubscriptionHelper.isPro() && (
        <View style={[s.adContainer, { marginBottom: isAdLoaded ? hp('11%') : 0 }]}>
          <BannerAd 
            unitId={TestIds.BANNER} 
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} 
            requestOptions={{ requestNonPersonalizedAdsOnly: true }} 
            onAdLoaded={() => setIsAdLoaded(true)}
            onAdFailedToLoad={() => setIsAdLoaded(false)}
          />
        </View>
      )}

      {/* FAB */}
      <View style={[s.fabWrap, { bottom: Math.max(insets.bottom + hp('2%'), hp('3%')) }]}>
        <TouchableOpacity
          onPress={() => setPickerVisible(true)}
          style={[s.cupChanger, { backgroundColor: selectedDrink.color + '22', borderColor: selectedDrink.color + '60' }]}
        >
          <Text style={{ fontSize: wp('6%') }}>{selectedDrink.emoji}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => handleDrinkConfirm(selectedDrink, selectedMl)} style={s.fabBtn} activeOpacity={0.85}>
          <LinearGradient
            colors={[selectedDrink.color, WATER_BLUE]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={s.fabGrad}
          >
            <Text style={[s.fabText, { fontFamily: theme.fonts?.black }]}>
              {t('WaterTracker.drinkBtn', { emoji: selectedDrink.emoji, ml: formatWaterUnit(selectedMl, cupUnit) })}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Drink Picker */}
      <DrinkPicker
        visible={pickerVisible}
        selectedDrink={selectedDrink}
        selectedMl={selectedMl}
        onConfirm={handleDrinkConfirm}
        onClose={() => setPickerVisible(false)}
        theme={theme}
      />

      {/* Goal Edit Modal */}
      <Modal visible={editGoalVisible} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={[s.modalCard, { backgroundColor: C.card }]}>
            <Text style={[s.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.editGoal')}</Text>
            <Text style={[s.modalSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WaterTracker.editGoalSub')}</Text>
            <View style={[s.inputWrap, { backgroundColor: C.inputBackground, borderColor: C.inputBorder }]}>
              <TextInput style={[s.input, { color: C.text }]} value={tempGoal} onChangeText={setTempGoal} keyboardType="numeric" maxLength={6} />
              <Text style={{ color: C.subText }}>{getUnitLabel(cupUnit)}</Text>
            </View>
            <View style={s.modalBtns}>
              <TouchableOpacity onPress={() => setEditGoalVisible(false)} style={[s.modalBtn, { backgroundColor: C.inputBorder }]}>
                <Text style={[s.modalBtnText, { color: C.text }]}>{t('WaterTracker.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveGoal} style={[s.modalBtn, { backgroundColor: WATER_BLUE }]}>
                <Text style={[s.modalBtnText, { color: '#fff' }]}>{t('WaterTracker.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default WaterTrackerScreen;

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('3%'), paddingBottom: hp('1.5%') },
  iconBtn: { padding: wp('2%'), borderRadius: wp('3%'), width: wp('11%') },
  headerTitle: { fontSize: wp('5.5%') },

  weekStrip: { flexDirection: 'row', marginHorizontal: wp('4%'), borderRadius: wp('4%'), paddingVertical: hp('1.5%'), paddingHorizontal: wp('2%'), borderWidth: 1, justifyContent: 'space-around' },
  dayItem: { alignItems: 'center', gap: hp('0.5%'), paddingHorizontal: wp('1.5%'), paddingVertical: hp('0.5%'), borderRadius: wp('3%') },
  dayLabel: { fontSize: wp('2.8%') },
  dayNumWrap: { width: wp('9.5%'), height: wp('9.5%'), borderRadius: wp('5%'), borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: wp('3.5%') },
  dayDot: { width: wp('1.2%'), height: wp('1.2%'), borderRadius: wp('0.6%') },
  weekChevron: { alignItems: 'center', marginVertical: hp('0.8%') },

  scroll: { paddingHorizontal: wp('5%'), alignItems: 'center' },

  amountText: { fontSize: wp('11%'), marginTop: hp('0.5%') },
  amountUnit: { fontSize: wp('5%') },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), marginTop: hp('0.5%') },
  goalText: { fontSize: wp('3.5%') },

  sectionTitle: { fontSize: wp('5%'), alignSelf: 'flex-start', marginBottom: hp('1.5%') },

  quickChip: { flexDirection: 'row', alignItems: 'center', gap: wp('2.5%'), paddingHorizontal: wp('3.5%'), paddingVertical: hp('1.2%'), borderRadius: wp('4%'), borderWidth: 1 },
  chipName: { fontSize: wp('3.5%') },
  chipMl: { fontSize: wp('3%') },

  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: hp('1.5%') },
  historyTitle: { fontSize: wp('5%') },
  viewAll: { fontSize: wp('3.5%') },
  empty: { fontSize: wp('3.5%'), marginTop: hp('2%') },

  logRow: { flexDirection: 'row', alignItems: 'center', gap: wp('3%'), width: '100%', borderRadius: wp('4%'), padding: wp('4%'), borderWidth: 1, marginBottom: hp('1.2%') },
  logIcon: { width: wp('11%'), height: wp('11%'), borderRadius: wp('5.5%'), alignItems: 'center', justifyContent: 'center' },
  logInfo: { flex: 1 },
  logName: { fontSize: wp('4%') },
  logTime: { fontSize: wp('3%') },
  logMl: { fontSize: wp('4%') },
  logEquiv: { fontSize: wp('3%'), marginTop: 2 },

  adContainer: { alignItems: 'center' },

  fabWrap: { position: 'absolute', left: wp('4%'), right: wp('4%'), flexDirection: 'row', gap: wp('3%'), alignItems: 'center' },
  cupChanger: { width: wp('15%'), height: wp('15%'), borderRadius: wp('7.5%'), borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  fabBtn: { flex: 1, borderRadius: wp('8%'), overflow: 'hidden' },
  fabGrad: { paddingVertical: hp('2.2%'), alignItems: 'center', justifyContent: 'center' },
  fabText: { color: '#fff', fontSize: wp('4.5%') },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: wp('5%') },
  modalCard: { width: '100%', borderRadius: wp('5%'), padding: wp('6%'), alignItems: 'center' },
  modalTitle: { fontSize: wp('5.5%'), marginBottom: hp('1%') },
  modalSub: { fontSize: wp('3.5%'), marginBottom: hp('3%'), textAlign: 'center' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: wp('3%'), paddingHorizontal: wp('4%'), width: '100%', height: hp('6.5%'), marginBottom: hp('3%') },
  input: { flex: 1, fontSize: wp('4.5%'), height: '100%' },
  modalBtns: { flexDirection: 'row', gap: wp('3%'), width: '100%' },
  modalBtn: { flex: 1, height: hp('6%'), alignItems: 'center', justifyContent: 'center', borderRadius: wp('3%') },
  modalBtnText: { fontSize: wp('4%'), fontWeight: 'bold' },

  // Month calendar
  monthCal: {
    marginHorizontal: wp('4%'), borderRadius: wp('4%'), borderWidth: 1,
    paddingHorizontal: wp('3%'), paddingBottom: hp('1.5%'), paddingTop: hp('1%'),
    marginBottom: hp('0.5%'),
  },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: hp('1%') },
  monthTitle: { fontSize: wp('4.5%') },
  calDowRow: { flexDirection: 'row', marginBottom: hp('0.5%') },
  calDow: { flex: 1, textAlign: 'center', fontSize: wp('3%') },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: hp('0.4%') },
  calDayWrap: { width: wp('9%'), height: wp('9%'), borderRadius: wp('4.5%'), alignItems: 'center', justifyContent: 'center' },
  calDayNum: { fontSize: wp('3.5%') },
});
