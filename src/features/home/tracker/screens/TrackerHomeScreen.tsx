import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Animated, StatusBar, RefreshControl, Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  MoreVertical, Droplets, Footprints, Scale, Activity,
  ChevronRight, Dumbbell,
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { AnimatedCircularProgress } from 'react-native-circular-progress';

import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../../theme/ThemeContext';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import {
  getWaterForDate, updateWater,
  getTodaySteps,
  getLatestWeight, getBMI,
} from '../services/trackerService';
import { useWaterSettingsStore } from '../store/useWaterSettingsStore';
import { formatWaterUnit, getUnitLabel, convertWaterFromMl } from '../../../../utils/waterUnitConverter';

// ─── Brand colors per tracker ────────────────────────────────────────────────
const WATER_COLOR  = '#3B82F6';
const WATER_LIGHT  = '#EFF6FF';
const WATER_DARK   = '#1E3A5F';
const STEPS_COLOR  = '#fd9820';
const STEPS_LIGHT  = '#FFF7ED';
const STEPS_DARK   = '#7C3A00';
const WEIGHT_COLOR = '#fb5726';
const WEIGHT_LIGHT = '#FFF1EE';
const WEIGHT_DARK  = '#7C1A00';
const BMI_COLORS   = ['#60A5FA','#4ADE80','#FBBF24','#F97316','#F43F5E'];

const { width: SW } = Dimensions.get('window');

// ─── Animated ring (for water / steps) ──────────────────────────────────────
const RingProgress = ({
  progress, size, strokeW, color, bg,
}: {
  progress: number; size: number; strokeW: number; color: string; bg: string;
}) => {
  const safe = Math.min(Math.max(progress, 0), 1);
  return (
    <AnimatedCircularProgress
      size={size}
      width={strokeW}
      fill={safe * 100}
      tintColor={color}
      backgroundColor={bg}
      rotation={0}
      lineCap="round"
    >
      {() => (
        <Text style={{ fontSize: size * 0.22, fontWeight: '800', color }}>
          {Math.round(safe * 100)}%
        </Text>
      )}
    </AnimatedCircularProgress>
  );
};

// ─── BMI Spectrum bar ────────────────────────────────────────────────────────
const BMIBar = ({ bmi, theme }: { bmi: number, theme: any }) => {
  const pct = Math.min(Math.max((bmi - 10) / 30, 0), 1);
  const barW = SW - wp('10%') * 2 - wp('10%');
  const dotX = pct * barW;

  return (
    <View style={{ marginTop: hp('1.5%') }}>
      <View style={styles.bmiBarRow}>
        {BMI_COLORS.map((c, i) => (
          <View key={i} style={[styles.bmiSeg, {
            backgroundColor: c,
            borderTopLeftRadius: i === 0 ? 4 : 0,
            borderBottomLeftRadius: i === 0 ? 4 : 0,
            borderTopRightRadius: i === BMI_COLORS.length - 1 ? 4 : 0,
            borderBottomRightRadius: i === BMI_COLORS.length - 1 ? 4 : 0,
          }]} />
        ))}
        {/* pointer: placed at top pointing down */}
        <View style={[styles.bmiPtr, { left: dotX, borderTopColor: theme.colors.text }]} />
      </View>
      <View style={styles.bmiLabelRow}>
        {['<18.5', '25', '30', '35', '40+'].map((l, i) => (
          <Text key={i} style={[styles.bmiSegLabel, { color: theme.colors.subText }]}>{l}</Text>
        ))}
      </View>
    </View>
  );
};

// ─── Water Drop SVG-like shape ───────────────────────────────────────────────
const WaterDropShape = ({ filled, size }: { filled: number; size: number }) => (
  <View style={{ alignItems: 'center', justifyContent: 'center' }}>
    <Droplets size={size} color={WATER_COLOR} />
    <Text style={{ position: 'absolute', fontSize: size * 0.25, fontWeight: '900', color: WATER_COLOR }}>
      {Math.round(filled * 100)}%
    </Text>
  </View>
);

// ─── Progress Bar ─────────────────────────────────────────────────────────────
const Bar = ({ pct, color }: { pct: number; color: string }) => (
  <View style={[styles.barBg]}>
    <View style={[styles.barFill, { width: `${Math.round(Math.min(pct, 1) * 100)}%`, backgroundColor: color }]} />
  </View>
);

// ─── Shared card wrapper (defined OUTSIDE main component to prevent remounts) ─
const TrackerCard = ({
  children, onPress, cardBg, border, style,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  cardBg: string;
  border: string;
  style?: object;
}) => (
  <TouchableOpacity
    activeOpacity={onPress ? 0.85 : 1}
    onPress={onPress}
    style={[styles.card, { backgroundColor: cardBg, borderColor: border }, style]}
  >
    {children}
  </TouchableOpacity>
);

// ─── Section label dot + text ─────────────────────────────────────────────────
const SectionLabel = ({
  label, color, subTextColor, fontFamily,
}: {
  label: string; color: string; subTextColor: string; fontFamily?: string;
}) => (
  <View style={styles.labelRow}>
    <View style={[styles.labelDot, { backgroundColor: color }]} />
    <Text style={[styles.label, { color: subTextColor, fontFamily }]}>{label}</Text>
  </View>
);

// ─── Main Screen ──────────────────────────────────────────────────────────────
const TrackerHomeScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const C = theme.colors;
  const isDark = C.background === '#030712' || C.background === '#000000';

  const [water, setWater]     = useState({ glasses: 0, goal: 8 });
  const [steps, setSteps]     = useState({ steps: 0, goal: 10000 });
  const [weight, setWeight]   = useState<{ weightKg: number; date: string } | null>(null);
  const [bmi, setBmi]         = useState<{ bmi: number; category: string; heightCm: number; weightKg: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const { cupUnit } = useWaterSettingsStore();

  const load = useCallback(async () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const todayYMD = `${year}-${month}-${day}`;

    const [w, s, wt, b] = await Promise.all([
      getWaterForDate(todayYMD), getTodaySteps(), getLatestWeight(), getBMI(),
    ]);
    setWater(w); setSteps(s); setWeight(wt); setBmi(b);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const changeWater = async (delta: number) => {
    const n = Math.max(0, water.glasses + delta);
    setWater(p => ({ ...p, glasses: n }));
    await updateWater(n);
  };

  const waterMl    = (water as any).ml || (water.glasses * 250);
  const waterGoal  = water.goal > 100 ? water.goal : water.goal * 250; // Handles legacy glasses OR exact mL
  const waterPct   = waterMl / waterGoal;
  const stepsPct   = Math.min(steps.steps / steps.goal, 1);

  const bmiCatColor = (cat: string) =>
    cat === 'Underweight' ? '#60A5FA' : cat === 'Normal' ? '#4ADE80' : cat === 'Overweight' ? '#FBBF24' : '#F43F5E';

  const cardBg = C.card;
  const border = C.inputBorder;

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('4%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* ── Header ──────────────────────────────────────────────── */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </Text>
          <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
            {t('Tracker.title', 'Tracker')}
          </Text>
        </View>
        <TouchableOpacity>
          <MoreVertical size={wp('6%')} color={C.subText} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={WATER_COLOR} />}
      >

        {/* ── QUICK ACTIONS ────────────────────────────────────────── */}
        <View style={styles.quickActionsContainer}>
          <TouchableOpacity 
            style={styles.qaBtn} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.WaterTrackerScreen)}
          >
            <View style={[styles.qaIconWrapper, { backgroundColor: WATER_COLOR + '15', borderWidth: 1, borderColor: WATER_COLOR + '30' }]}>
              <Droplets color={WATER_COLOR} size={wp('6%')} />
            </View>
            <Text style={[styles.qaText, { color: C.text, fontFamily: theme.fonts?.medium }]}>{t('Tracker.water', 'Water')}</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.qaBtn} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.StepCounterScreen)}
          >
            <View style={[styles.qaIconWrapper, { backgroundColor: STEPS_COLOR + '15', borderWidth: 1, borderColor: STEPS_COLOR + '30' }]}>
              <Footprints color={STEPS_COLOR} size={wp('6%')} />
            </View>
            <Text style={[styles.qaText, { color: C.text, fontFamily: theme.fonts?.medium }]}>{t('Tracker.steps', 'Steps')}</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.qaBtn} 
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.WeightTrackerScreen)}
          >
            <View style={[styles.qaIconWrapper, { backgroundColor: WEIGHT_COLOR + '15', borderWidth: 1, borderColor: WEIGHT_COLOR + '30' }]}>
              <Scale color={WEIGHT_COLOR} size={wp('6%')} />
            </View>
            <Text style={[styles.qaText, { color: C.text, fontFamily: theme.fonts?.medium }]}>{t('Tracker.weight', 'Weight')}</Text>
          </TouchableOpacity>
        </View>

        {/* ── WORKOUT CARD (NEW) ────────────────────────────────────────── */}
        {/* <TrackerCard onPress={() => navigation.navigate(ScreenNames.WorkoutDashboardScreen)} cardBg={cardBg} border={border} style={isDark ? styles.cardDark : styles.cardLight}>
          <SectionLabel label={t('Tracker.workoutCaps', 'WORKOUTS')} color="#10B981" subTextColor={C.subText} fontFamily={theme.fonts?.bold} />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp('1.5%') }}>
            <View style={{ width: wp('12%'), height: wp('12%'), borderRadius: wp('6%'), backgroundColor: '#10B98115', alignItems: 'center', justifyContent: 'center', marginRight: wp('4%') }}>
              <Activity color="#10B981" size={wp('6%')} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontFamily: theme.fonts?.bold, fontSize: wp('4.5%') }}>{t('Tracker.workoutTitle', 'Track Workouts')}</Text>
              <Text style={{ color: C.subText, fontFamily: theme.fonts?.medium, fontSize: wp('3.5%'), marginTop: 2 }}>{t('Tracker.workoutSub', 'Log sets, reps, and track your PRs')}</Text>
            </View>
            <ChevronRight color={C.subText} size={wp('5%')} />
          </View>
        </TrackerCard> */}

        {/* ── AI COACH CARD ─────────────────────────────────────────── */}
        {/* <TrackerCard onPress={() => navigation.navigate(ScreenNames.CoachHomeScreen)} cardBg={cardBg} border={border} style={isDark ? styles.cardDark : styles.cardLight}>
          <SectionLabel label="AI COACH" color="#8B5CF6" subTextColor={C.subText} fontFamily={theme.fonts?.bold} />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp('1.5%') }}>
            <View style={{ width: wp('12%'), height: wp('12%'), borderRadius: wp('6%'), backgroundColor: '#8B5CF615', alignItems: 'center', justifyContent: 'center', marginRight: wp('4%') }}>
              <Dumbbell color="#8B5CF6" size={wp('6%')} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.text, fontFamily: theme.fonts?.bold, fontSize: wp('4.5%') }}>Workout Plan & Progress</Text>
              <Text style={{ color: C.subText, fontFamily: theme.fonts?.medium, fontSize: wp('3.5%'), marginTop: 2 }}>Manage weekly routines and track physique</Text>
            </View>
            <ChevronRight color={C.subText} size={wp('5%')} />
          </View>
        </TrackerCard> */}

        {/* ── WATER CARD ─────────────────────────────────────────── */}
        <TrackerCard onPress={() => navigation.navigate(ScreenNames.WaterTrackerScreen)} cardBg={cardBg} border={border} style={isDark ? styles.cardDark : styles.cardLight}>
          <SectionLabel label={t('Tracker.waterCaps', 'WATER')} color={WATER_COLOR} subTextColor={C.subText} fontFamily={theme.fonts?.bold} />
          <View style={styles.waterMain}>
            {/* Left: number + pill */}
            <View style={styles.waterLeft}>
              <Text style={[styles.bigNum, { color: C.text, fontFamily: theme.fonts?.black }]}>
                {cupUnit === 'liter' ? convertWaterFromMl(waterMl, cupUnit).toFixed(2) : Math.round(convertWaterFromMl(waterMl, cupUnit))}
                <Text style={[styles.unit, { color: C.subText }]}> {getUnitLabel(cupUnit)}</Text>
              </Text>
              <Text style={[styles.goalTxt, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                / {formatWaterUnit(waterGoal, cupUnit)} {t('Tracker.goal', 'goal')}
              </Text>
              <View style={[styles.pctPill, { backgroundColor: WATER_COLOR + '15', borderColor: WATER_COLOR + '30', borderWidth: 1, marginTop: hp('0.8%') }]}>
                <Text style={[styles.pctPillTxt, { color: WATER_COLOR, fontFamily: theme.fonts?.bold }]}>
                  {Math.round(waterPct * 100)}{t('Tracker.hydrated', '% hydrated')}
                </Text>
              </View>
            </View>
            {/* Right: ring */}
            <RingProgress progress={waterPct} size={wp('22%')} strokeW={8} color={WATER_COLOR} bg={WATER_COLOR + '15'} />
          </View>
          <Bar pct={waterPct} color={WATER_COLOR} />
          <Text style={[styles.tapHint, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {t('Tracker.tapToOpen', 'Tap to open full tracker →')}
          </Text>
        </TrackerCard>

        {/* ── STEP CARD ──────────────────────────────────────────── */}
        <TrackerCard onPress={() => navigation.navigate(ScreenNames.StepCounterScreen)} cardBg={cardBg} border={border} style={isDark ? styles.cardDark : styles.cardLight}>
          <SectionLabel label={t('Tracker.stepsCaps', 'STEPS')} color={STEPS_COLOR} subTextColor={C.subText} fontFamily={theme.fonts?.bold} />
          <View style={styles.stepMain}>
            <View style={styles.waterLeft}>
              <Text style={[styles.bigNum, { color: C.text, fontFamily: theme.fonts?.black }]}>
                {steps.steps.toLocaleString()}
                <Text style={[styles.unit, { color: C.subText }]}> {t('Tracker.stepsUnit', 'steps')}</Text>
              </Text>
              <Text style={[styles.goalTxt, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                / {steps.goal.toLocaleString()} {t('Tracker.goal', 'goal')}
              </Text>
              <View style={[styles.pctPill, { backgroundColor: STEPS_COLOR + '15', borderColor: STEPS_COLOR + '30', borderWidth: 1 }]}>
                <Text style={[styles.pctPillTxt, { color: STEPS_COLOR, fontFamily: theme.fonts?.bold }]}>
                  {Math.round(stepsPct * 100)}{t('Tracker.done', '% done')}
                </Text>
              </View>
            </View>
            <RingProgress progress={stepsPct} size={wp('22%')} strokeW={8} color={STEPS_COLOR} bg={STEPS_COLOR + '15'} />
          </View>
          <Bar pct={stepsPct} color={STEPS_COLOR} />
          <Text style={[styles.tapHint, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {t('Tracker.tapForFull', 'Tap for full tracker →')}
          </Text>
        </TrackerCard>

        {/* ── WEIGHT CARD ─────────────────────────────────────────── */}
        <TrackerCard onPress={() => navigation.navigate(ScreenNames.WeightTrackerScreen)} cardBg={cardBg} border={border} style={isDark ? styles.cardDark : styles.cardLight}>
          <View style={styles.weightHeader}>
            <SectionLabel label={t('Tracker.weightCaps', 'WEIGHT')} color={WEIGHT_COLOR} subTextColor={C.subText} fontFamily={theme.fonts?.bold} />
            <TouchableOpacity
              style={[styles.updatePill, { backgroundColor: WEIGHT_COLOR, shadowColor: WEIGHT_COLOR, shadowOpacity: 0.3, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } }]}
              onPress={() => navigation.navigate(ScreenNames.WeightTrackerScreen)}
            >
              <Text style={[styles.updatePillTxt, { fontFamily: theme.fonts?.black }]}>{t('Tracker.update', '+ Update')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.weightMain}>
            <Text style={[styles.bigNum, { color: C.text, fontFamily: theme.fonts?.black }]}>
              {weight ? weight.weightKg : '—'}
              <Text style={[styles.unit, { color: C.subText }]}> {t('Tracker.kg', 'kg')}</Text>
            </Text>
            {!weight && (
              <Text style={[styles.goalTxt, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {t('Tracker.noEntry', 'No entry yet — tap Update')}
              </Text>
            )}
          </View>

          {/* Weight gradient bar */}
          {weight ? (
            <View style={styles.barBgOuter}>
              <LinearGradient
                colors={['#4ADE80', '#FBBF24', WEIGHT_COLOR]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.weightGradBar, { borderRadius: 4 }]}
              />
              {/* Needle */}
              <View style={[styles.weightNeedle, { left: `${Math.round((Math.min(Math.max((weight.weightKg - 40) / 80, 0), 1)) * 100)}%` as any, borderTopColor: C.text }]} />
            </View>
          ) : (
            <View style={[styles.barBgOuter, { backgroundColor: C.inputBorder, height: hp('1%'), borderRadius: 4, marginTop: hp('0.5%') }]} />
          )}

          <View style={styles.weightRangeRow}>
            <Text style={[styles.weightRangeLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>40 {t('Tracker.kg', 'kg')}</Text>
            <Text style={[styles.weightRangeLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>120 {t('Tracker.kg', 'kg')}</Text>
          </View>
        </TrackerCard>

        {/* ── BMI CARD ────────────────────────────────────────────── */}
        <TrackerCard onPress={() => navigation.navigate(ScreenNames.BMICalculatorScreen)} cardBg={cardBg} border={border} style={isDark ? styles.cardDark : styles.cardLight}>
          <View style={styles.bmiHeaderRow}>
            <SectionLabel label={t('Tracker.bmiLabel', 'BMI (kg/m²)')} color={bmi ? bmiCatColor(bmi.category) : C.subText} subTextColor={C.subText} fontFamily={theme.fonts?.bold} />
            <Text style={[styles.tapHint, { color: C.subText, fontFamily: theme.fonts?.medium, marginTop: 0 }]}>{t('Tracker.calculator', 'Calculator →')}</Text>
          </View>

          {bmi ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: wp('2%'), marginTop: hp('1%') }}>
                <Text style={[styles.bmiNum, { color: bmiCatColor(bmi.category), fontFamily: theme.fonts?.black }]}>
                  {bmi.bmi.toFixed(1)}
                </Text>
                <View style={[styles.catPill, { backgroundColor: bmiCatColor(bmi.category) + '15', borderColor: bmiCatColor(bmi.category) + '30', borderWidth: 1 }]}>
                  <Text style={[styles.catPillTxt, { color: bmiCatColor(bmi.category), fontFamily: theme.fonts?.bold }]}>
                    {t(`BMI.${bmi.category}`, bmi.category)}
                  </Text>
                </View>
              </View>
              <BMIBar bmi={bmi.bmi} theme={theme} />
            </>
          ) : (
            <Text style={[styles.goalTxt, { color: C.subText, fontFamily: theme.fonts?.medium, marginTop: hp('1%') }]}>
              {t('Tracker.bmiPrompt', 'Set height & weight in Personal Info to see your BMI')}
            </Text>
          )}
        </TrackerCard>

      </ScrollView>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingBottom: hp('2%'),
  },
  headerSub: { fontSize: wp('3.2%'), marginBottom: 2 },
  headerTitle: { fontSize: wp('7%') },

  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('8%'), paddingTop: hp('1%'), gap: hp('2.5%') },

  // Quick Actions
  quickActionsContainer: {
    flexDirection: 'row', justifyContent: 'space-evenly', 
    backgroundColor: 'transparent',
    marginBottom: hp('0.5%'),
  },
  qaBtn: { alignItems: 'center', width: wp('22%') },
  qaIconWrapper: {
    width: wp('14%'), height: wp('14%'), borderRadius: wp('7%'),
    alignItems: 'center', justifyContent: 'center', marginBottom: hp('0.8%')
  },
  qaText: { fontSize: wp('3.2%') },

  card: {
    borderRadius: wp('5%'), padding: wp('5%'), borderWidth: 1,
  },
  cardLight: {
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  cardDark: {
    shadowColor: '#FFF', shadowOpacity: 0.02, shadowRadius: 15,
    shadowOffset: { width: 0, height: 6 }, elevation: 2,
  },

  labelRow: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), marginBottom: hp('1.5%') },
  labelDot: { width: wp('2%'), height: wp('2%'), borderRadius: wp('1%') },
  label: { fontSize: wp('3%'), letterSpacing: 1.5 },

  // Water
  waterMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('2%') },
  waterLeft: { gap: hp('0.8%') },
  bigNum: { fontSize: wp('8.5%') },
  unit: { fontSize: wp('4%') },
  goalTxt: { fontSize: wp('3.5%') },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: wp('3%'), marginTop: hp('1%') },
  counterBtn: {
    width: wp('9%'), height: wp('9%'), borderRadius: wp('4.5%'),
    borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
  },
  glassCount: { fontSize: wp('6%') },

  // Steps
  stepMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('2%') },
  pctPill: { paddingHorizontal: wp('3%'), paddingVertical: hp('0.5%'), borderRadius: wp('4%'), marginTop: hp('0.5%'), alignSelf: 'flex-start' },
  pctPillTxt: { fontSize: wp('3.2%') },

  // Weight
  weightHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('1%') },
  weightMain: { marginBottom: hp('2%'), gap: hp('0.5%') },
  updatePill: { paddingHorizontal: wp('4%'), paddingVertical: hp('0.8%'), borderRadius: wp('5%') },
  updatePillTxt: { color: '#fff', fontSize: wp('3.5%') },
  barBgOuter: { position: 'relative', marginBottom: hp('0.8%') },
  weightGradBar: { height: hp('1%'), width: '100%' },
  weightNeedle: {
    position: 'absolute', top: -hp('1%'),
    width: 0, height: 0,
    borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 8,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
  weightRangeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weightRangeLabel: { fontSize: wp('3%') },

  // BMI
  bmiHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bmiNum: { fontSize: wp('10%') },
  catPill: { paddingHorizontal: wp('3%'), paddingVertical: hp('0.5%'), borderRadius: wp('4%'), marginBottom: hp('0.5%') },
  catPillTxt: { fontSize: wp('3.5%') },
  bmiBarRow: { flexDirection: 'row', height: hp('1%'), position: 'relative', borderRadius: 4, overflow: 'visible' },
  bmiSeg: { flex: 1 },
  bmiPtr: {
    position: 'absolute', top: -hp('1%'),
    width: 0, height: 0,
    borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    zIndex: 10,
  },
  bmiLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: hp('2%') },
  bmiSegLabel: { fontSize: wp('2.5%'), color: '#9ca3af' },

  // Shared
  barBg: { height: hp('0.8%'), borderRadius: 4, backgroundColor: '#e5e7eb', overflow: 'hidden', marginTop: hp('0.5%') },
  barFill: { height: '100%', borderRadius: 4 },
  tapHint: { fontSize: wp('3%'), marginTop: hp('1.2%') },
});

export default TrackerHomeScreen;