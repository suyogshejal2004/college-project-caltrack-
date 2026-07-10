import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, BarChart2, TrendingUp, TrendingDown, Flame, Droplets, Target, Footprints, Timer, Trophy, Zap, Scale, ArrowDown, ArrowUp, Minus, Sparkles } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AnimatedStatCard } from '../components/AnimatedStatCard';
import { PremiumSegmentedControl } from '../components/PremiumSegmentedControl';
import { DateNavigator } from '../components/DateNavigator';
import { PremiumDonutChart } from '../components/PremiumDonutChart';
import { PremiumChartCard } from '../components/PremiumChartCard';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { bannerAdUnitId } from '../../../../services/AdService';
import { useInsightsData, RangePeriod } from '../hooks/useInsightsData';
import { getStepHistory, StepHistoryEntry, getWeightHistory } from '../../tracker/services/trackerService';
import { HealthConnectService, calculateFromSteps } from '../../../../services/HealthConnectService';
import { database } from '../../../../database';
import User from '../../../../database/models/User';
import { UnitHelper } from '../../../../utils/UnitHelper';
import auth from '@react-native-firebase/auth';
import { Q } from '@nozbe/watermelondb';
import {
  CalorieBarChart,
  CalorieLineChart,
  NutritionStackedChart,
  WaterBarChart,
  WaterLineChart,
  StepBarChart,
  StepLineChart,
  StepDayData,
  WeightBarChart,
  WeightLineChart,
  WeightDayData,
} from '../components/InsightsCharts';

type ChartType = 'bar' | 'line';

const PERIODS: { key: RangePeriod; label: string }[] = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

function formatRangeLabel(period: RangePeriod, offset: number): string {
  const now = new Date();
  if (period === 'weekly') {
    const dayOfWeek = now.getDay();
    const wStart = new Date(now);
    wStart.setDate(now.getDate() - dayOfWeek - offset * 7);
    const wEnd = new Date(wStart);
    wEnd.setDate(wStart.getDate() + 6);
    const fmt = (d: Date) => `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}`;
    return `${fmt(wStart)} – ${fmt(wEnd)}, ${wEnd.getFullYear()}`;
  }
  if (period === 'monthly') {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    return d.toLocaleString('default', { month: 'long', year: 'numeric' });
  }
  return String(now.getFullYear() - offset);
}



const STEP_COLOR = '#fd9820';
const STEP_GOAL = 10000;
const { width: SW } = Dimensions.get('window');

const resolveStep = (e: StepHistoryEntry) => {
  if (e.steps <= 0 || (e.activeCalories > 0 && e.distanceMeters > 0)) return e;
  const c = calculateFromSteps(e.steps);
  return { ...e, activeCalories: e.activeCalories || c.activeCalories, distanceMeters: e.distanceMeters || c.distanceMeters, activeTimeMinutes: e.activeTimeMinutes || c.activeTimeMinutes };
};

const WEIGHT_COLOR = '#fb5726';

const WeightInsightsSection = ({
  weightHistory, targetWeight, period, weightChartType, setWeightChartType, theme, weightUnit,
}: {
  weightHistory: { weightKg: number; date: string }[];
  targetWeight: number;
  period: RangePeriod;
  weightChartType: ChartType;
  setWeightChartType: (ct: ChartType) => void;
  theme: any;
  weightUnit: 'kg' | 'lbs';
}) => {
  const C = theme.colors;

  // Build chart data
  const chartDays: WeightDayData[] = useMemo(() => {
    const sorted = [...weightHistory].sort((a, b) => a.date.localeCompare(b.date));
    return sorted.map(e => {
      const [y, m, d] = e.date.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      let label = String(d);
      if (period === 'weekly') label = date.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
      if (period === 'yearly') label = date.toLocaleDateString('en-US', { month: 'short' });
      return { date: e.date, label, weightKg: e.weightKg };
    });
  }, [weightHistory, period]);

  if (chartDays.length === 0) return null;

  const wLabel = weightUnit === 'lbs' ? 'lbs' : 'kg';
  const displayTarget = targetWeight > 0 ? Math.round(UnitHelper.weight.toDisplay(targetWeight, weightUnit) * 10) / 10 : 0;

  const weights = chartDays.map(d => UnitHelper.weight.toDisplay(d.weightKg, weightUnit));
  const highest = Math.round(Math.max(...weights) * 10) / 10;
  const lowest = Math.round(Math.min(...weights) * 10) / 10;
  const average = Math.round((weights.reduce((s, w) => s + w, 0) / weights.length) * 10) / 10;
  const currentWeight = Math.round(weights[weights.length - 1] * 10) / 10;

  // Total change: newest vs oldest (sorted chronologically)
  let totalChange = 0;
  if (chartDays.length >= 2) {
    totalChange = UnitHelper.weight.toDisplay(chartDays[chartDays.length - 1].weightKg, weightUnit) - UnitHelper.weight.toDisplay(chartDays[0].weightKg, weightUnit);
  }
  const changeStr = totalChange === 0 ? '0.0' : (totalChange > 0 ? '+' : '') + totalChange.toFixed(1);
  const changeDown = totalChange <= 0;

  const titleNode = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%') }}>
      <Scale size={wp('5%')} color={WEIGHT_COLOR} />
      <Text style={[styles.chartTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>⚖️ Weight</Text>
    </View>
  );

  const headerRight = (
    <View style={[styles.chartToggle, { backgroundColor: C.segmentBg, borderColor: C.border }]}>
      <TouchableOpacity onPress={() => setWeightChartType('bar')} style={[styles.toggleBtn, weightChartType === 'bar' && { backgroundColor: WEIGHT_COLOR }]}>
        <BarChart2 color={weightChartType === 'bar' ? '#fff' : C.subText} size={wp('4.5%')} />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setWeightChartType('line')} style={[styles.toggleBtn, weightChartType === 'line' && { backgroundColor: WEIGHT_COLOR }]}>
        <TrendingUp color={weightChartType === 'line' ? '#fff' : C.subText} size={wp('4.5%')} />
      </TouchableOpacity>
    </View>
  );

  return (
    <PremiumChartCard
      title={titleNode}
      headerRight={headerRight}
      theme={theme}
    >

      {/* Stat chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: wp('2.5%'), paddingBottom: hp('1.5%') }}>
        {[
          { icon: <Scale size={wp('4%')} color={WEIGHT_COLOR} />, label: 'Current', value: `${currentWeight} ${wLabel}`, color: WEIGHT_COLOR },
          { icon: <ArrowUp size={wp('4%')} color="#EF4444" />, label: 'Highest', value: `${highest} ${wLabel}`, color: '#EF4444' },
          { icon: <ArrowDown size={wp('4%')} color="#10B981" />, label: 'Lowest', value: `${lowest} ${wLabel}`, color: '#10B981' },
          { icon: <Minus size={wp('4%')} color="#3B82F6" />, label: 'Average', value: `${average} ${wLabel}`, color: '#3B82F6' },
          { icon: changeDown ? <TrendingDown size={wp('4%')} color="#10B981" /> : <TrendingUp size={wp('4%')} color="#EF4444" />, label: 'Change', value: `${changeStr} ${wLabel}`, color: changeDown ? '#10B981' : '#EF4444' },
        ].map((c, i) => (
          <View key={i} style={[styles.stepChip, { backgroundColor: c.color + '15', borderColor: c.color + '40' }]}>
            {c.icon}
            <Text style={[styles.stepChipVal, { color: c.color, fontFamily: theme.fonts?.black }]}>{c.value}</Text>
            <Text style={[styles.stepChipLbl, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{c.label}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Chart */}
      {weightChartType === 'bar' ? (
        <WeightBarChart
          days={chartDays}
          targetWeight={targetWeight}
          subText={C.subText}
          borderColor={C.inputBorder}
          textColor={C.text}
          weightUnit={weightUnit}
        />
      ) : (
        <WeightLineChart
          days={chartDays}
          targetWeight={targetWeight}
          subText={C.subText}
          borderColor={C.inputBorder}
          textColor={C.text}
          weightUnit={weightUnit}
        />
      )}

      {targetWeight > 0 && (
        <View style={[styles.targetBadge, { backgroundColor: WEIGHT_COLOR + '15', borderColor: WEIGHT_COLOR + '40', marginTop: hp('1%') }]}>
          <Text style={[styles.targetText, { color: WEIGHT_COLOR, fontFamily: theme.fonts?.bold }]}>
            🎯 Goal: {displayTarget} {wLabel}
          </Text>
        </View>
      )}
      <Text style={[styles.tapHint, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Tap any bar or dot to see details</Text>
    </PremiumChartCard>
  );
};

const InsightsScreen = () => {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [period, setPeriod] = useState<RangePeriod>('weekly');
  const [offset, setOffset] = useState(0);
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [waterChartType, setWaterChartType] = useState<ChartType>('bar');
  const [stepChartType, setStepChartType] = useState<ChartType>('bar');
  const [weightChartType, setWeightChartType] = useState<ChartType>('line');
  const [stepHistory, setStepHistory] = useState<StepHistoryEntry[]>([]);
  const [weightHistory, setWeightHistory] = useState<{ weightKg: number; date: string }[]>([]);
  const [targetWeight, setTargetWeight] = useState<number>(0);
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [isAdLoaded, setIsAdLoaded] = useState(false);

  const { data, loading } = useInsightsData(period, offset);

  // Load step history for the selected period (days count)
  useFocusEffect(
    React.useCallback(() => {
      const days = period === 'weekly' ? 7 : period === 'monthly' ? 30 : 365;
      getStepHistory(days + offset * days).then(all => {
        // slice to correct offset window
        setStepHistory(all.slice(0, days));
      }).catch(() => {});

      // Load weight history
      getWeightHistory(days + offset * days).then(all => {
        setWeightHistory(all.slice(0, days));
      }).catch(() => {});

      // Load target weight and unit — scoped by Firebase UID
      const uid = auth().currentUser?.uid;
      if (uid) {
        database.get<User>('users')
          .query(Q.where('firebase_uid', uid))
          .fetch()
          .then(users => {
            if (users.length > 0) {
              if (users[0].targetWeight) setTargetWeight(users[0].targetWeight);
              setWeightUnit((users[0].weightUnit as 'kg' | 'lbs') || 'kg');
            }
          }).catch(() => {});
      }
    }, [period, offset]),
  );

  const resolvedSteps = useMemo(() => stepHistory.map(resolveStep), [stepHistory]);
  const stepDaysWithData = resolvedSteps.filter(e => e.steps > 0);
  const avgSteps = stepDaysWithData.length ? Math.round(stepDaysWithData.reduce((s,e)=>s+e.steps,0)/stepDaysWithData.length) : 0;
  const totalDist = resolvedSteps.reduce((s,e)=>s+e.distanceMeters,0);
  const totalStepCal = resolvedSteps.reduce((s,e)=>s+e.activeCalories,0);
  const goalsHit = resolvedSteps.filter(e=>e.steps>=STEP_GOAL).length;
  const goalRate = resolvedSteps.length ? Math.round(goalsHit/resolvedSteps.length*100) : 0;
  // streak
  const sorted = [...resolvedSteps].sort((a,b)=>b.date.localeCompare(a.date));
  let streak = 0; for (const e of sorted) { if (e.steps>0) streak++; else break; }
  // Chart data matching the period-aware label format (Mon/16/Jan)
  const stepChartDays: StepDayData[] = useMemo(() => {
    const items = [...resolvedSteps].sort((a,b)=>a.date.localeCompare(b.date));
    return items.map(e => {
      const [y,m,d] = e.date.split('-').map(Number);
      const date = new Date(y, m-1, d);
      let label = String(d);
      if (period === 'weekly') label = date.toLocaleDateString('en-US',{weekday:'short'}).slice(0,3);
      if (period === 'yearly') label = date.toLocaleDateString('en-US',{month:'short'});
      return { date: e.date, label, steps: e.steps, activeCalories: e.activeCalories, distanceMeters: e.distanceMeters, activeTimeMinutes: e.activeTimeMinutes };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedSteps, period]);

  const canGoForward = offset > 0;
  const rangeLabel = formatRangeLabel(period, offset);

  // Per-macro averages
  const avgCarbs = data && data.daysLogged > 0
    ? Math.round(data.days.reduce((s, d) => s + d.carbs, 0) / data.daysLogged) : 0;
  const avgProtein = data && data.daysLogged > 0
    ? Math.round(data.days.reduce((s, d) => s + d.protein, 0) / data.daysLogged) : 0;
  const avgFat = data && data.daysLogged > 0
    ? Math.round(data.days.reduce((s, d) => s + d.fat, 0) / data.daysLogged) : 0;
  const totalMacro = avgCarbs + avgProtein + avgFat;
  const carbPct = totalMacro > 0 ? Math.round((avgCarbs / totalMacro) * 100) : 0;
  const protPct = totalMacro > 0 ? Math.round((avgProtein / totalMacro) * 100) : 0;
  const fatPct = totalMacro > 0 ? Math.round((avgFat / totalMacro) * 100) : 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')), backgroundColor: theme.colors.background }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('2%'), paddingHorizontal: wp('5%') }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: wp('7.5%'), color: theme.colors.text, fontFamily: theme.fonts?.black }}>
              Insights
            </Text>
            <Sparkles color="#f97316" size={wp('6%')} style={{ marginLeft: wp('1%'), marginTop: -hp('1%') }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f97316' + '20', paddingHorizontal: wp('3%'), paddingVertical: hp('0.5%'), borderRadius: wp('4%'), borderWidth: 1, borderColor: '#f97316' + '40' }}>
            <Text style={{ color: '#f97316', fontSize: wp('3.5%'), fontFamily: theme.fonts?.bold }}>👑 Pro</Text>
          </View>
        </View>

        <PremiumSegmentedControl
          options={PERIODS}
          selectedOption={period}
          onSelect={(p) => { setPeriod(p); setOffset(0); }}
          theme={theme}
        />

        <DateNavigator
          rangeLabel={rangeLabel}
          onPrevious={() => setOffset((o) => o + 1)}
          onNext={() => setOffset((o) => o - 1)}
          canGoForward={canGoForward}
          theme={theme}
        />
      </View>

      {/* BANNER AD */}
      {/* <View style={[styles.bannerContainer, { marginBottom: isAdLoaded ? hp('0.5%') : 0 }]}>
        <BannerAd unitId={bannerAdUnitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          onAdLoaded={() => setIsAdLoaded(true)}
          onAdFailedToLoad={() => setIsAdLoaded(false)}
        />
      </View> */}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={[styles.loadingText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            Crunching your data…
          </Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: hp('12%') }}>

          {/* STAT CARDS */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsRow}>
            <AnimatedStatCard icon={<Flame color="#ffffff" size={wp('5%')} />} label="Avg Eaten" value={data?.avgCalories ? data.avgCalories.toLocaleString() : '0'} unit="kcal" color="#f97316" theme={theme} delay={100} />
            <AnimatedStatCard icon={<TrendingUp color="#ffffff" size={wp('5%')} />} label="Avg Burned" value={data?.avgBurned ? data.avgBurned.toLocaleString() : '0'} unit="kcal" color="#ec4899" theme={theme} delay={200} />
            <AnimatedStatCard icon={<Target color="#ffffff" size={wp('5%')} />} label="Days Logged" value={String(data?.daysLogged || 0)} unit="days" color="#8b5cf6" theme={theme} delay={300} />
            <AnimatedStatCard icon={<Droplets color="#ffffff" size={wp('5%')} />} label="Avg Water" value={data ? Math.round(data.days.reduce((s, d) => s + (d.waterMl || 0), 0) / Math.max(data.daysLogged, 1)).toLocaleString() : '0'} unit="mL" color="#3b82f6" theme={theme} delay={400} />
          </ScrollView>

          {/* CALORIE CHART */}
          <PremiumChartCard
            title="Calories (kcal)"
            subtitle={
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: theme.colors.primary }]} />
                <Text style={[styles.legendText, { color: theme.colors.subText }]}>Eaten</Text>
                <View style={[styles.legendLine, { borderColor: theme.colors.primary }]} />
                <Text style={[styles.legendText, { color: theme.colors.subText }]}>Goal</Text>
              </View>
            }
            headerRight={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('3%') }}>
                <View style={{ alignItems: 'flex-end', marginRight: wp('1%') }}>
                  <Text style={{ color: theme.colors.primary, fontSize: wp('5%'), fontFamily: theme.fonts?.black, lineHeight: wp('6%') }}>
                    {data?.avgCalories ? data.avgCalories.toLocaleString() : '0'}
                  </Text>
                  <Text style={{ color: theme.colors.subText, fontSize: wp('3%'), fontFamily: theme.fonts?.medium }}>Avg Eaten</Text>
                </View>
                <View style={[styles.chartToggle, { backgroundColor: theme.colors.segmentBg, borderColor: theme.colors.border }]}>
                  <TouchableOpacity
                    onPress={() => setChartType('bar')}
                    style={[styles.toggleBtn, chartType === 'bar' && { backgroundColor: theme.colors.primary }]}
                  >
                    <BarChart2 color={chartType === 'bar' ? '#fff' : theme.colors.subText} size={wp('4.5%')} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setChartType('line')}
                    style={[styles.toggleBtn, chartType === 'line' && { backgroundColor: theme.colors.primary }]}
                  >
                    <TrendingUp color={chartType === 'line' ? '#fff' : theme.colors.subText} size={wp('4.5%')} />
                  </TouchableOpacity>
                </View>
              </View>
            }
            theme={theme}
          >
            {data && (chartType === 'bar' ? (
              <CalorieBarChart
                days={data.days}
                targetCalories={data.targetCalories}
                accentColor={theme.colors.primary}
                subText={theme.colors.subText}
                cardBg={theme.colors.card}
                textColor={theme.colors.text}
                borderColor={theme.colors.chartGridLine}
              />
            ) : (
              <CalorieLineChart
                days={data.days}
                targetCalories={data.targetCalories}
                accentColor={theme.colors.primary}
                subText={theme.colors.subText}
                borderColor={theme.colors.chartGridLine}
              />
            ))}

            {/* Target annotation */}
            <View style={[styles.targetBadge, { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary + '40' }]}>
              <Text style={[styles.targetText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>
                🎯 Goal: {data?.targetCalories?.toLocaleString() || 2000} kcal/day
              </Text>
            </View>
          </PremiumChartCard>

          {/* NUTRITION % CHART */}
          <PremiumChartCard
            title="Nutrition (%)"
            theme={theme}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: wp('4%') }}>
                {[
                  { label: 'Carbs', pct: carbPct, color: '#3b82f6' },
                  { label: 'Protein', pct: protPct, color: '#f59e0b' },
                  { label: 'Fat', pct: fatPct, color: '#ef4444' },
                ].map((m) => (
                  <View key={m.label} style={styles.macroRow}>
                    <View style={styles.macroRowLeft}>
                      <View style={[styles.macroDot, { backgroundColor: m.color }]} />
                      <Text style={[styles.macroName, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>{m.label}</Text>
                    </View>
                    <Text style={[styles.macroVal, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                      {m.pct}%
                    </Text>
                    <View style={styles.macroBarContainer}>
                      <View style={[styles.macroBarBg, { backgroundColor: theme.colors.segmentBg }]}>
                        <View style={[styles.macroBarFill, { backgroundColor: m.color, width: `${m.pct}%` }]} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>

              <View style={{ alignItems: 'center', justifyContent: 'center', padding: wp('2%') }}>
                <PremiumDonutChart
                  carbsPct={carbPct}
                  proteinPct={protPct}
                  fatPct={fatPct}
                  theme={theme}
                  centerIcon={<Flame color="#f97316" size={wp('6%')} />}
                />
              </View>
            </View>
          </PremiumChartCard>



          {/* WATER CHART */}
          {data && (
            <PremiumChartCard
              title="💧 Water Intake (mL)"
              subtitle={
                <View style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: '#3b82f6' }]} />
                  <Text style={[styles.legendText, { color: theme.colors.subText }]}>Consumed</Text>
                  <View style={[styles.legendLine, { borderColor: '#3b82f6' }]} />
                  <Text style={[styles.legendText, { color: theme.colors.subText }]}>Goal</Text>
                </View>
              }
              headerRight={
                <View style={[styles.chartToggle, { backgroundColor: theme.colors.segmentBg, borderColor: theme.colors.border }]}>
                  <TouchableOpacity
                    onPress={() => setWaterChartType('bar')}
                    style={[styles.toggleBtn, waterChartType === 'bar' && { backgroundColor: '#3b82f6' }]}
                  >
                    <BarChart2 color={waterChartType === 'bar' ? '#fff' : theme.colors.subText} size={wp('4.5%')} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setWaterChartType('line')}
                    style={[styles.toggleBtn, waterChartType === 'line' && { backgroundColor: '#3b82f6' }]}
                  >
                    <TrendingUp color={waterChartType === 'line' ? '#fff' : theme.colors.subText} size={wp('4.5%')} />
                  </TouchableOpacity>
                </View>
              }
              theme={theme}
            >
              {waterChartType === 'bar' ? (
                <WaterBarChart
                  days={data.days}
                  goalMl={data.targetWaterMl || 2500}
                  subText={theme.colors.subText}
                  borderColor={theme.colors.chartGridLine}
                  textColor={theme.colors.text}
                />
              ) : (
                <WaterLineChart
                  days={data.days}
                  goalMl={data.targetWaterMl || 2500}
                  subText={theme.colors.subText}
                  borderColor={theme.colors.chartGridLine}
                  textColor={theme.colors.text}
                />
              )}

              <View style={[styles.targetBadge, { backgroundColor: '#3b82f6' + '15', borderColor: '#3b82f6' + '40', marginTop: hp('1%') }]}>
                <Text style={[styles.targetText, { color: '#3b82f6', fontFamily: theme.fonts?.bold }]}>
                  🎯 Goal: {(data.targetWaterMl || 2500).toLocaleString()} mL/day
                </Text>
              </View>
              <Text style={[styles.tapHint, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                Tap any bar or dot to see details
              </Text>
            </PremiumChartCard>
          )}

          {/* ── STEP INSIGHTS ─────────────────────────────────────── */}
          <PremiumChartCard
            title={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%') }}>
                <Footprints size={wp('5%')} color={STEP_COLOR} />
                <Text style={[styles.chartTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>👟 Steps</Text>
              </View>
            }
            headerRight={
              <View style={[styles.chartToggle, { backgroundColor: theme.colors.segmentBg, borderColor: theme.colors.border }]}>
                <TouchableOpacity onPress={() => setStepChartType('bar')} style={[styles.toggleBtn, stepChartType === 'bar' && { backgroundColor: STEP_COLOR }]}>
                  <BarChart2 color={stepChartType === 'bar' ? '#fff' : theme.colors.subText} size={wp('4.5%')} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setStepChartType('line')} style={[styles.toggleBtn, stepChartType === 'line' && { backgroundColor: STEP_COLOR }]}>
                  <TrendingUp color={stepChartType === 'line' ? '#fff' : theme.colors.subText} size={wp('4.5%')} />
                </TouchableOpacity>
              </View>
            }
            theme={theme}
          >
            {/* Stat chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: wp('2.5%'), paddingBottom: hp('1.5%') }}>
              {[
                { icon: <Footprints size={wp('4%')} color={STEP_COLOR} />, label: 'Avg Steps', value: avgSteps.toLocaleString(), color: STEP_COLOR },
                { icon: <Trophy size={wp('4%')} color='#A855F7' />, label: 'Goal Rate', value: `${goalRate}%`, color: '#A855F7' },
                { icon: <TrendingUp size={wp('4%')} color='#4ADE80' />, label: 'Distance', value: totalDist > 0 ? HealthConnectService.formatDistance(totalDist) : '—', color: '#4ADE80' },
                { icon: <Flame size={wp('4%')} color='#EF4444' />, label: 'Calories', value: totalStepCal > 0 ? `${totalStepCal.toLocaleString()} kcal` : '—', color: '#EF4444' },
                { icon: <Zap size={wp('4%')} color='#F59E0B' />, label: 'Streak', value: `${streak}d`, color: '#F59E0B' },
              ].map((c, i) => (
                <View key={i} style={[styles.stepChip, { backgroundColor: c.color + '15', borderColor: c.color + '40' }]}>
                  {c.icon}
                  <Text style={[styles.stepChipVal, { color: c.color, fontFamily: theme.fonts?.black }]}>{c.value}</Text>
                  <Text style={[styles.stepChipLbl, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>{c.label}</Text>
                </View>
              ))}
            </ScrollView>

            {/* SVG Chart */}
            {stepChartDays.length > 0 ? (
              <View>
                {stepChartType === 'bar' ? (
                  <StepBarChart
                    days={stepChartDays}
                    goalSteps={STEP_GOAL}
                    subText={theme.colors.subText}
                    borderColor={theme.colors.chartGridLine}
                    textColor={theme.colors.text}
                  />
                ) : (
                  <StepLineChart
                    days={stepChartDays}
                    goalSteps={STEP_GOAL}
                    subText={theme.colors.subText}
                    borderColor={theme.colors.chartGridLine}
                    textColor={theme.colors.text}
                  />
                )}
                <View style={[styles.targetBadge, { backgroundColor: STEP_COLOR + '15', borderColor: STEP_COLOR + '40', marginTop: hp('1%') }]}>
                  <Text style={[styles.targetText, { color: STEP_COLOR, fontFamily: theme.fonts?.bold }]}>🎯 Goal: {STEP_GOAL.toLocaleString()} steps/day</Text>
                </View>
                <Text style={[styles.tapHint, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>Tap any bar or dot to see details</Text>
              </View>
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: hp('4%'), gap: hp('1%') }}>
                <Footprints size={wp('10%')} color={STEP_COLOR + '40'} />
                <Text style={{ color: theme.colors.subText, fontFamily: theme.fonts?.medium, fontSize: wp('3.5%') }}>No step data yet</Text>
                <Text style={{ color: theme.colors.subText, fontFamily: theme.fonts?.medium, fontSize: wp('3%'), textAlign: 'center' }}>Open Step Counter to sync your steps</Text>
              </View>
            )}
          </PremiumChartCard>

          {/* ── WEIGHT INSIGHTS ─────────────────────────────────── */}
          <WeightInsightsSection
            weightHistory={weightHistory}
            targetWeight={targetWeight}
            period={period}
            weightChartType={weightChartType}
            setWeightChartType={setWeightChartType}
            theme={theme}
            weightUnit={weightUnit}
          />

        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('1.5%'),
    zIndex: 10,
  },
  headerTitle: {
    fontSize: wp('6%'),
    marginBottom: hp('1.5%'),
    textAlign: 'center',
  },
  periodTabs: {
    flexDirection: 'row',
    borderRadius: wp('3%'),
    borderWidth: 1,
    padding: wp('1%'),
    marginBottom: hp('1.5%'),
  },
  periodTab: {
    flex: 1,
    paddingVertical: hp('1%'),
    borderRadius: wp('2.5%'),
    alignItems: 'center',
  },
  periodTabText: { fontSize: wp('3.5%') },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rangeLabel: { fontSize: wp('4%') },
  bannerContainer: { alignItems: 'center', marginBottom: hp('0.5%') },
  loadingContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: hp('2%'),
  },
  loadingText: { fontSize: wp('4%') },
  statsRow: {
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('2%'),
    gap: wp('3%'),
  },
  statCard: {
    width: wp('28%'),
    padding: wp('3.5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    alignItems: 'center',
  },
  statIcon: {
    width: wp('10%'), height: wp('10%'),
    borderRadius: wp('5%'),
    alignItems: 'center', justifyContent: 'center',
    marginBottom: hp('0.8%'),
  },
  statValue: { fontSize: wp('5%') },
  statUnit: { fontSize: wp('3%'), marginBottom: hp('0.3%') },
  statLabel: { fontSize: wp('2.8%'), textAlign: 'center' },
  chartCard: {
    marginHorizontal: wp('5%'),
    marginBottom: hp('2%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    padding: wp('4%'),
    overflow: 'hidden',
  },
  chartCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: hp('1.5%'),
  },
  chartTitle: { fontSize: wp('4.5%') },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), marginTop: hp('0.5%') },
  legendDot: { width: wp('2.5%'), height: wp('2.5%'), borderRadius: wp('1.5%') },
  legendLine: {
    width: wp('5%'), height: 1.5,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    marginLeft: wp('2%'),
  },
  legendText: { fontSize: wp('3%') },
  chartToggle: {
    flexDirection: 'row',
    borderRadius: wp('2.5%'),
    borderWidth: 1,
    overflow: 'hidden',
  },
  toggleBtn: {
    padding: wp('2%'),
  },
  targetBadge: {
    marginTop: hp('1%'),
    padding: wp('3%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  targetText: { fontSize: wp('3.2%') },
  tapHint: { fontSize: wp('3%'), color: '#9ca3af', marginTop: hp('0.8%') },
  macroLegendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: wp('3%'),
    marginTop: hp('0.5%'),
  },
  macroLegendItem: { flexDirection: 'row', alignItems: 'center', gap: wp('1.5%') },
  macroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('1.5%'),
    gap: wp('3%'),
  },
  macroRowLeft: { flexDirection: 'row', alignItems: 'center', width: wp('18%'), gap: wp('2%') },
  macroDot: { width: wp('3%'), height: wp('3%'), borderRadius: wp('1.5%') },
  macroName: { fontSize: wp('3.5%') },
  macroBarContainer: { flex: 1 },
  macroBarBg: { height: hp('1.5%'), borderRadius: wp('2%'), overflow: 'hidden' },
  macroBarFill: { height: '100%', borderRadius: wp('2%') },
  macroVal: { width: wp('12%'), textAlign: 'right', fontSize: wp('3.5%') },
  waterBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: hp('12%'),
    gap: wp('1%'),
  },
  waterBarCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  waterBarBg: {
    flex: 1, width: '70%',
    borderRadius: wp('2%'),
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  waterBarFill: { width: '100%', borderRadius: wp('2%'), minHeight: 2 },
  waterLabel: { fontSize: wp('2.5%'), marginTop: hp('0.5%') },
  waterGoalText: { fontSize: wp('3%'), marginTop: hp('1%'), textAlign: 'right' },
  stepChip: { alignItems: 'center', borderRadius: wp('3%'), borderWidth: 1, paddingHorizontal: wp('3%'), paddingVertical: hp('1%'), gap: hp('0.4%'), minWidth: wp('18%') },
  stepChipVal: { fontSize: wp('4.5%') },
  stepChipLbl: { fontSize: wp('2.8%'), textAlign: 'center' },
});

export default InsightsScreen;