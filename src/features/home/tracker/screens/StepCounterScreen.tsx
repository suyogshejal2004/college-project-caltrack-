import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  ScrollView, ActivityIndicator, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, Footprints, Target, TrendingUp, Flame, Timer, HeartPulse, RefreshCw, Calendar } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { AnimatedCircularProgress } from 'react-native-circular-progress';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { HealthConnectService, DayFitnessData, calculateFromSteps } from '../../../../services/HealthConnectService';
import { saveStepData, getLatestWeight } from '../services/trackerService';
import { Logger } from '../../../../utils/logger';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';

const STEPS_COLOR = '#fd9820';
const GOAL = 10000;

const EMPTY_DATA: DayFitnessData = {
  steps: 0, activeCalories: 0, totalCalories: 0,
  distanceMeters: 0, activeTimeMinutes: 0,
  dataAvailable: false, sdkState: 'unknown',
  permissionsGranted: [], recordCounts: {},
};

const StepCounterScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const [data, setData] = useState<DayFitnessData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [sdkState, setSdkState] = useState<'available' | 'not_installed' | 'update_required' | 'permission_denied' | 'unknown'>('unknown');
  const [isEstimated, setIsEstimated] = useState(false); // true when using step-based calculations

  // ── Load Health Connect data ─────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      setLoading(true);
      if (Platform.OS !== 'android') { setLoading(false); return; }

      const mergeEstimated = async (fitness: DayFitnessData): Promise<DayFitnessData> => {
        // If steps exist but HC didn't provide calories/distance/time → calculate from steps
        const needsCalc = fitness.steps > 0 && (
          fitness.activeCalories === 0 || fitness.distanceMeters === 0 || fitness.activeTimeMinutes === 0
        );
        if (!needsCalc) {
          setIsEstimated(false);
          return fitness;
        }
        // Fetch user weight for accurate calculation (fall back to 70 kg)
        let weightKg = 70;
        try {
          const w = await getLatestWeight();
          if (w && w.weightKg > 0) weightKg = w.weightKg;
        } catch { /* use default */ }

        const calc = calculateFromSteps(fitness.steps, weightKg);
        Logger.log(`[StepCounterScreen] HC missing data — calculated from ${fitness.steps} steps @ ${weightKg}kg:`, calc);
        setIsEstimated(true);
        return {
          ...fitness,
          activeCalories:    fitness.activeCalories    || calc.activeCalories,
          totalCalories:     fitness.totalCalories     || calc.totalCalories,
          distanceMeters:    fitness.distanceMeters    || calc.distanceMeters,
          activeTimeMinutes: fitness.activeTimeMinutes || calc.activeTimeMinutes,
        };
      };

      const fitness = await HealthConnectService.readTodayData();

      // Handle SDK not installed / needs update
      if (fitness.sdkState === 'not_installed' || fitness.sdkState === 'update_required') {
        setSdkState(fitness.sdkState);
        setLoading(false);
        return;
      }

      if (!fitness.dataAvailable) {
        const granted = await HealthConnectService.setupAndRequestPermissions();
        if (!granted) {
          setSdkState('permission_denied');
          setLoading(false);
          return;
        }
        const retried = await mergeEstimated(await HealthConnectService.readTodayData());
        setData(retried);
        setSdkState('available');
        await saveStepData(retried);
      } else {
        const merged = await mergeEstimated(fitness);
        setData(merged);
        setSdkState('available');
        await saveStepData(merged);
      }
    } catch (e) {
      Logger.error('[StepCounterScreen] load error:', e);
      setSdkState('unknown');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // ── Derived values ───────────────────────────────────────────────────────
  const steps = data.steps;
  const pct = Math.min(steps / GOAL, 1);
  const remaining = Math.max(0, GOAL - steps);

  // ── Sub-components ───────────────────────────────────────────────────────
  const StatTile = ({ label, value, icon, color }: any) => (
    <View style={[styles.statTile, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>{icon}</View>
      <Text style={[styles.statValue, { color: C.text, fontFamily: theme.fonts?.black }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{label}</Text>
    </View>
  );

  // ── Non-available state (not installed / update needed / permission denied) ──
  if (!loading && sdkState !== 'available' && sdkState !== 'unknown') {
    const isUpdateNeeded = sdkState === 'not_installed' || sdkState === 'update_required';

    return (
      <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('4%')) }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ChevronLeft size={wp('6%')} color={C.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
            {t('StepCounter.title')}
          </Text>
          <View style={{ width: wp('10%') }} />
        </View>

        <View style={styles.emptyCenter}>
          {/* Icon */}
          <View style={[styles.errorIconWrap, { backgroundColor: isUpdateNeeded ? '#3B82F620' : STEPS_COLOR + '20' }]}>
            <Footprints size={wp('12%')} color={isUpdateNeeded ? '#3B82F6' : STEPS_COLOR} />
          </View>

          <Text style={[styles.emptyTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
            {isUpdateNeeded
              ? (sdkState === 'not_installed' ? 'Health Connect Not Installed' : 'Health Connect Needs Update')
              : t('StepCounter.permissionRequired')}
          </Text>

          <Text style={[styles.emptySub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {isUpdateNeeded
              ? `Health Connect is required to read your steps and fitness data. ${sdkState === 'not_installed' ? 'Install it from the Play Store for free.' : 'Please update it from the Play Store.'}`
              : t('StepCounter.permissionMsg')}
          </Text>

          {/* Primary CTA */}
          <TouchableOpacity
            style={[styles.grantBtn, { backgroundColor: isUpdateNeeded ? '#3B82F6' : STEPS_COLOR }]}
            onPress={async () => {
              if (isUpdateNeeded) {
                await HealthConnectService.openPlayStoreForHealthConnect();
              } else {
                setSdkState('unknown'); // clear state
                await load();
              }
            }}
          >
            <Text style={[styles.grantBtnText, { fontFamily: theme.fonts?.black }]}>
              {isUpdateNeeded
                ? (sdkState === 'not_installed' ? '⬇️ Install Health Connect' : '🔄 Update Health Connect')
                : t('StepCounter.grantPermission')}
            </Text>
          </TouchableOpacity>

          {/* Secondary: open HC settings (only for permission denied) */}
          {!isUpdateNeeded && (
            <TouchableOpacity
              onPress={() => HealthConnectService.openHealthConnectSettings()}
              style={styles.secondaryBtn}
            >
              <Text style={[styles.secondaryBtnText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {t('StepCounter.connectHealth')} →
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  // ── Main UI ──────────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('4%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={wp('6%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
          {t('StepCounter.title')}
        </Text>
        <View style={{ flexDirection: 'row', gap: wp('1%') }}>
          <TouchableOpacity onPress={load} style={styles.backBtn}>
            <RefreshCw size={wp('5%')} color={loading ? STEPS_COLOR : C.subText} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate(ScreenNames.StepHistoryScreen)}
            style={[styles.backBtn, { backgroundColor: STEPS_COLOR + '20', borderRadius: wp('5%') }]}
          >
            <Calendar size={wp('5%')} color={STEPS_COLOR} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.emptyCenter}>
          <ActivityIndicator size="large" color={STEPS_COLOR} />
          <Text style={[styles.emptySub, { color: C.subText, fontFamily: theme.fonts?.medium, marginTop: hp('2%') }]}>
            {t('StepCounter.loading')}
          </Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

          {/* ── Hero Ring ──────────────────────────────────────────────── */}
          <LinearGradient
            colors={[STEPS_COLOR, '#b45309']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <AnimatedCircularProgress
              size={wp('52%')}
              width={wp('3.5%')}
              fill={pct * 100}
              tintColor="#ffffff"
              backgroundColor="rgba(255,255,255,0.25)"
              rotation={0}
              lineCap="round"
            >
              {() => (
                <View style={styles.ringCenter}>
                  <Text style={[styles.ringSteps, { fontFamily: theme.fonts?.black }]}>
                    {steps.toLocaleString()}
                  </Text>
                  <Text style={[styles.ringLabel, { fontFamily: theme.fonts?.medium }]}>
                    {t('StepCounter.steps')}
                  </Text>
                  <Text style={[styles.ringPct, { fontFamily: theme.fonts?.bold }]}>
                    {Math.round(pct * 100)}%
                  </Text>
                </View>
              )}
            </AnimatedCircularProgress>

            <Text style={[styles.heroSub, { fontFamily: theme.fonts?.medium }]}>
              {remaining > 0
                ? t('StepCounter.stepsToGoal', { count: remaining.toLocaleString() })
                : t('StepCounter.goalAchieved')}
            </Text>
          </LinearGradient>

          {/* ── Stat Tiles Row 1: Active Cal / Distance / Goal ──────────── */}
          <View style={styles.statsRow}>
            <StatTile
              label={isEstimated ? `~${t('StepCounter.activeCalories')}` : t('StepCounter.activeCalories')}
              value={`${data.activeCalories} ${t('StepCounter.kcal')}`}
              icon={<Flame size={wp('5%')} color={STEPS_COLOR} />}
              color={STEPS_COLOR}
            />
            <StatTile
              label={isEstimated ? `~${t('StepCounter.distance')}` : t('StepCounter.distance')}
              value={HealthConnectService.formatDistance(data.distanceMeters)}
              icon={<TrendingUp size={wp('5%')} color="#4ADE80" />}
              color="#4ADE80"
            />
            <StatTile
              label={t('StepCounter.goal')}
              value={GOAL.toLocaleString()}
              icon={<Target size={wp('5%')} color="#A855F7" />}
              color="#A855F7"
            />
          </View>

          {/* ── Stat Tiles Row 2: Total Cal / Active Time ──────────────── */}
          <View style={styles.statsRow}>
            <StatTile
              label={isEstimated ? `~${t('StepCounter.totalCalories')}` : t('StepCounter.totalCalories')}
              value={`${data.totalCalories} ${t('StepCounter.kcal')}`}
              icon={<HeartPulse size={wp('5%')} color="#EF4444" />}
              color="#EF4444"
            />
            <StatTile
              label={isEstimated ? `~${t('StepCounter.activeTime')}` : t('StepCounter.activeTime')}
              value={HealthConnectService.formatActiveTime(data.activeTimeMinutes)}
              icon={<Timer size={wp('5%')} color="#60A5FA" />}
              color="#60A5FA"
            />
          </View>

          {/* Estimated notice */}
          {isEstimated && data.steps > 0 && (
            <View style={[styles.estimatedBadge, { backgroundColor: '#F59E0B15', borderColor: '#F59E0B40' }]}>
              <Text style={[styles.estimatedText, { color: '#F59E0B', fontFamily: theme.fonts?.medium }]}>
                {'⚠️ ~ Estimates calculated from your step count. Connect a fitness app to Health Connect for exact data.'}
              </Text>
            </View>
          )}

          {/* ── Progress Bar ────────────────────────────────────────────── */}
          <View style={[styles.progressCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            <View style={styles.progressHeader}>
              <Text style={[styles.progressTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
                {t('StepCounter.dailyProgress')}
              </Text>
              <Text style={[styles.progressPct, { color: STEPS_COLOR, fontFamily: theme.fonts?.black }]}>
                {Math.round(pct * 100)}%
              </Text>
            </View>

            <View style={[styles.bigBar, { backgroundColor: C.inputBorder }]}>
              <View style={[styles.bigBarFill, {
                width: `${Math.round(pct * 100)}%`,
                backgroundColor: STEPS_COLOR,
              }]} />
            </View>

            <View style={styles.progressFooter}>
              <Text style={[styles.progressSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>0</Text>
              <Text style={[styles.progressSub, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                {steps.toLocaleString()} / {GOAL.toLocaleString()}
              </Text>
              <Text style={[styles.progressSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {GOAL.toLocaleString()}
              </Text>
            </View>
          </View>

          {/* ── Health Connect Status Card ──────────────────────────────── */}
          <View style={[styles.infoCard, {
            backgroundColor: data.steps === 0 ? '#EF444415' : STEPS_COLOR + '15',
            borderColor: data.steps === 0 ? '#EF444430' : STEPS_COLOR + '30',
          }]}>
            <Footprints size={wp('5%')} color={data.steps === 0 ? '#EF4444' : STEPS_COLOR} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.infoLabel, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                {t('StepCounter.syncedFrom')}
              </Text>

              {/* Permissions granted */}
              <Text style={[styles.infoText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {'✅ Permissions: '}
                {data.permissionsGranted.length > 0
                  ? data.permissionsGranted.join(', ')
                  : '⚠️ None granted'}
              </Text>

              {/* Record counts */}
              <Text style={[styles.infoText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {'📊 Records today → '}
                {Object.entries(data.recordCounts)
                  .map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').trim()}: ${v}`)
                  .join(' | ')}
              </Text>

              {/* Warning if no data */}
              {data.steps === 0 && data.permissionsGranted.length > 0 && (
                <Text style={[styles.infoText, { color: '#EF4444', fontFamily: theme.fonts?.medium }]}>
                  {'⚠️ No fitness data found. Open Health Connect → Connected apps to link Google Fit / Samsung Health.'}
                </Text>
              )}

              {/* Open HC settings button */}
              <TouchableOpacity
                onPress={() => HealthConnectService.openHealthConnectSettings()}
                style={styles.openHCBtn}
              >
                <Text style={[styles.openHCBtnText, { color: STEPS_COLOR, fontFamily: theme.fonts?.bold }]}>
                  Open Health Connect →
                </Text>
              </TouchableOpacity>
            </View>
          </View>

        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingBottom: hp('2%'),
  },
  backBtn: { padding: wp('1%'), width: wp('10%'), alignItems: 'center' },
  headerTitle: { fontSize: wp('5.5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('8%'), gap: hp('2%') },

  // Hero
  heroCard: { borderRadius: wp('5%'), padding: wp('6%'), alignItems: 'center', gap: hp('2%') },
  ringCenter: { alignItems: 'center', gap: 2 },
  ringSteps: { color: '#fff', fontSize: wp('8%') },
  ringLabel: { color: 'rgba(255,255,255,0.8)', fontSize: wp('3.5%') },
  ringPct: { color: '#fff', fontSize: wp('4.5%') },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: wp('3.5%'), textAlign: 'center' },

  // Stats
  statsRow: { flexDirection: 'row', gap: wp('3%') },
  statTile: {
    flex: 1, borderRadius: wp('4%'), padding: wp('4%'), borderWidth: 1,
    alignItems: 'center', gap: hp('0.8%'),
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  statIcon: { width: wp('10%'), height: wp('10%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: wp('3.8%') },
  statLabel: { fontSize: wp('2.6%'), textAlign: 'center' },

  // Progress
  progressCard: {
    borderRadius: wp('5%'), padding: wp('5%'), borderWidth: 1,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('1.5%') },
  progressTitle: { fontSize: wp('4.5%') },
  progressPct: { fontSize: wp('5%') },
  bigBar: { height: hp('1.5%'), borderRadius: 6, overflow: 'hidden' },
  bigBarFill: { height: '100%', borderRadius: 6 },
  progressFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: hp('0.8%') },
  progressSub: { fontSize: wp('3%') },

  // Info
  infoCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: wp('3%'),
    padding: wp('4.5%'), borderRadius: wp('4%'), borderWidth: 1,
  },
  infoLabel: { fontSize: wp('3.8%'), marginBottom: 2 },
  infoText: { fontSize: wp('3.2%'), lineHeight: wp('5%') },

  // Empty / permission states
  emptyCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: wp('8%'), gap: hp('2%') },
  emptyTitle: { fontSize: wp('5.5%'), textAlign: 'center' },
  emptySub: { fontSize: wp('4%'), textAlign: 'center', lineHeight: wp('6%') },
  grantBtn: {
    paddingHorizontal: wp('8%'), paddingVertical: hp('1.8%'),
    borderRadius: hp('4%'), marginTop: hp('1%'),
    elevation: 4, shadowColor: STEPS_COLOR,
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8,
  },
  grantBtnText: { color: '#fff', fontSize: wp('4.5%') },
  errorIconWrap: {
    width: wp('24%'), height: wp('24%'), borderRadius: wp('12%'),
    alignItems: 'center', justifyContent: 'center', marginBottom: hp('1%'),
  },
  secondaryBtn: { marginTop: hp('1.5%'), paddingVertical: hp('1%'), paddingHorizontal: wp('4%') },
  secondaryBtnText: { fontSize: wp('4%') },
  openHCBtn: { marginTop: hp('1%'), alignSelf: 'flex-start' },
  openHCBtnText: { fontSize: wp('3.5%'), textDecorationLine: 'underline' },

  // Estimated notice
  estimatedBadge: {
    flexDirection: 'row', alignItems: 'flex-start',
    padding: wp('4%'), borderRadius: wp('3%'), borderWidth: 1,
  },
  estimatedText: { fontSize: wp('3.2%'), lineHeight: wp('5%'), flex: 1 },
});

export default StepCounterScreen;
