import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  ChevronLeft,
  Settings,
  ChevronDown,
  Play,
  PlayCircle,
  PlusCircle,
  Camera,
  History,
  Bot,
  Trophy,
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Q } from '@nozbe/watermelondb';

import { useAppTheme } from '../../../theme/ThemeContext';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { database } from '../../../database';
import WorkoutPlan from '../../../database/models/WorkoutPlan';
import WorkoutSession from '../../../database/models/WorkoutSession';
import WorkoutPlanDay from '../../../database/models/WorkoutPlanDay';

// Quick Action Data
const QUICK_ACTIONS = [
  { id: 'create', icon: PlusCircle, title: 'Create Plan', route: 'CreateWorkoutPlanScreen' },
  { id: 'photos', icon: Camera, title: 'Photos', route: 'ProgressPhotosScreen' },
  { id: 'history', icon: History, title: 'History', route: 'WorkoutHistoryScreen' },
  { id: 'ai', icon: Bot, title: 'AI Coach', route: 'AiCoachScreen' },
];

const WorkoutDashboardScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const C = theme.colors;

  // DB States
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [activePlan, setActivePlan] = useState<WorkoutPlan | null>(null);
  const [todaysDay, setTodaysDay] = useState<WorkoutPlanDay | null>(null);
  const [sessionsThisWeek, setSessionsThisWeek] = useState<WorkoutSession[]>([]);
  const [lastSession, setLastSession] = useState<WorkoutSession | null>(null);
  const [inProgressSession, setInProgressSession] = useState<WorkoutSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load Data
  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      try {
        const plansCollection = database.collections.get<WorkoutPlan>('workout_plans');
        const sessionCollection = database.collections.get<WorkoutSession>('workout_sessions');
        const dayCollection = database.collections.get<WorkoutPlanDay>('workout_plan_days');

        // 1. Get active plan
        const userPlans = await plansCollection.query(
          Q.where('type', 'custom'),
          Q.where('is_active', true)
        ).fetch();
        
        const currentActive = userPlans[0] || null;
        
        // 2. Get today's day from plan (Mocked mapping for today)
        let todayDayRecord = null;
        if (currentActive) {
          const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const todayStr = daysOfWeek[new Date().getDay()];
          const days = await dayCollection.query(
            Q.where('plan_id', currentActive.id),
            Q.where('day_of_week', todayStr)
          ).fetch();
          todayDayRecord = days[0] || null;
        }

        // 3. Get recent workout
        const recent = await sessionCollection.query(
          Q.sortBy('created_at', Q.desc),
          Q.take(1)
        ).fetch();

        if (isMounted) {
          setPlans(userPlans);
          setActivePlan(currentActive);
          setTodaysDay(todayDayRecord);
          setLastSession(recent[0] || null);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Error loading workout dashboard:', error);
        if (isMounted) setIsLoading(false);
      }
    };
    loadData();
    return () => { isMounted = false; };
  }, []);

  const isDark = C.background === '#030712' || C.background === '#000000';

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
        <ChevronLeft color={C.text} size={wp('6%')} />
      </TouchableOpacity>
      <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
        {t('WorkoutSystem.dashboardTitle', 'Workouts')}
      </Text>
      <TouchableOpacity>
        <Settings color={C.text} size={wp('6%')} />
      </TouchableOpacity>
    </View>
  );

  const renderPlanSwitcher = () => (
    <TouchableOpacity style={[styles.planSwitcher, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
      <Text style={[styles.planSwitcherText, { color: C.text, fontFamily: theme.fonts?.medium }]}>
        {activePlan ? activePlan.name : 'No Active Plan'}
      </Text>
      <ChevronDown color={C.subText} size={wp('5%')} />
    </TouchableOpacity>
  );

  const renderHeroCard = () => {
    if (inProgressSession) {
      return (
        <LinearGradient
          colors={['#10B981', '#059669']}
          style={[styles.heroCard, { elevation: 5, shadowColor: '#10B981' }]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.heroHeader}>
            <Text style={[styles.heroSub, { color: 'rgba(255,255,255,0.9)' }]}>IN PROGRESS</Text>
            <Text style={[styles.heroSub, { color: 'rgba(255,255,255,0.9)' }]}>Elapsed: 12:45</Text>
          </View>
          <Text style={[styles.heroTitle, { color: '#FFF' }]}>Push Day</Text>
          <View style={styles.heroStats}>
            <Text style={[styles.heroStatText, { color: '#FFF' }]}>Current: Bench Press (Set 2/4)</Text>
          </View>
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: '#FFF' }]}>
            <PlayCircle color="#059669" size={wp('5%')} />
            <Text style={[styles.primaryBtnText, { color: '#059669' }]}>Resume Workout</Text>
          </TouchableOpacity>
        </LinearGradient>
      );
    }

    return (
      <LinearGradient
        colors={[theme.colors.primary, theme.colors.primary + '90']}
        style={[styles.heroCard, { elevation: 5, shadowColor: theme.colors.primary }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.heroHeader}>
          <Text style={[styles.heroSub, { color: 'rgba(255,255,255,0.9)' }]}>Today: {todaysDay ? todaysDay.dayName || todaysDay.dayOfWeek : 'Rest Day'}</Text>
          <View style={styles.streakBadge}>
            <Text style={styles.streakText}>🔥 12 Day Streak</Text>
          </View>
        </View>
        
        <Text style={[styles.heroTitle, { color: '#FFF' }]}>
          {todaysDay ? 'Upper Body Power' : 'Recovery Focus'}
        </Text>
        
        <View style={styles.heroStats}>
          <Text style={[styles.heroStatText, { color: '#FFF' }]}>4 Exercises • Est 45 min • 320 kcal</Text>
        </View>

        <View style={styles.heroActions}>
          <TouchableOpacity 
            style={[styles.primaryBtn, { backgroundColor: '#FFF', flex: 1 }]}
            onPress={() => {}}
          >
            <Play color={theme.colors.primary} size={wp('5%')} />
            <Text style={[styles.primaryBtnText, { color: theme.colors.primary }]}>
              {t('WorkoutSystem.startWorkout', 'Start Workout')}
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  };

  const renderQuickActions = () => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.qaScroll}>
      {QUICK_ACTIONS.map((action, i) => (
        <TouchableOpacity key={i} style={[styles.qaCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <action.icon color={theme.colors.primary} size={wp('6%')} />
          <Text style={[styles.qaText, { color: C.text, fontFamily: theme.fonts?.medium }]}>{action.title}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderWeeklyProgress = () => {
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const currentDayIdx = 2; // Mock Wednesday
    
    return (
      <View style={[styles.sectionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
        <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Weekly Progress</Text>
        <Text style={[styles.sectionSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Goal: 4 / 5 Workouts</Text>
        
        <View style={styles.calendarRow}>
          {days.map((d, i) => {
            const isToday = i === currentDayIdx;
            const isDone = i < currentDayIdx;
            const bgColor = isDone ? '#10B981' : isToday ? theme.colors.primary : C.inputBorder;
            return (
              <View key={i} style={styles.dayCol}>
                <Text style={[styles.dayLabel, { color: C.subText }]}>{d}</Text>
                <View style={[styles.dayCircle, { backgroundColor: bgColor }]} />
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderAiTip = () => (
    <View style={[styles.aiCard, { backgroundColor: '#8B5CF615', borderColor: '#8B5CF630' }]}>
      <Bot color="#8B5CF6" size={wp('6%')} />
      <View style={styles.aiTextCol}>
        <Text style={[styles.aiTitle, { color: '#8B5CF6', fontFamily: theme.fonts?.bold }]}>AI Coach Tip</Text>
        <Text style={[styles.aiBody, { color: C.text, fontFamily: theme.fonts?.medium }]}>
          You hit a PR on Bench Press yesterday! Make sure you get 120g of protein today to optimize recovery.
        </Text>
      </View>
    </View>
  );

  const renderRecentWorkout = () => (
    <View style={[styles.sectionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
      <View style={styles.recentHeader}>
        <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Recent Workout</Text>
        <Text style={[styles.recentTime, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Yesterday, 6:00 PM</Text>
      </View>
      
      <Text style={[styles.recentTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
        {lastSession ? 'Chest & Triceps' : 'No recent workout'}
      </Text>
      
      {lastSession && (
        <>
          <View style={styles.recentStatsRow}>
            <Text style={[styles.recentStat, { color: C.subText }]}>⏱️ 58 min</Text>
            <Text style={[styles.recentStat, { color: C.subText }]}>🏋️ 18,200 kg</Text>
            <Text style={[styles.recentStat, { color: C.subText }]}>🔥 420 kcal</Text>
          </View>
          <View style={styles.prBadge}>
            <Trophy color="#F59E0B" size={wp('4%')} />
            <Text style={[styles.prText, { color: '#F59E0B', fontFamily: theme.fonts?.bold }]}>2 Personal Records Broken!</Text>
          </View>
        </>
      )}
    </View>
  );

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: C.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      {renderHeader()}
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {renderPlanSwitcher()}
        {renderHeroCard()}
        {renderQuickActions()}
        {renderWeeklyProgress()}
        {renderRecentWorkout()}
        {renderAiTip()}
        <View style={{ height: hp('10%') }} />
      </ScrollView>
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
  backButton: { padding: wp('1%') },
  headerTitle: { fontSize: wp('5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('5%') },
  
  planSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('4%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
  },
  planSwitcherText: { fontSize: wp('4%') },

  heroCard: {
    borderRadius: wp('5%'),
    padding: wp('5%'),
    marginBottom: hp('3%'),
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('1%'),
  },
  heroSub: { fontSize: wp('3.5%'), fontWeight: '600' },
  streakBadge: { backgroundColor: 'rgba(0,0,0,0.2)', paddingHorizontal: wp('3%'), paddingVertical: hp('0.5%'), borderRadius: wp('2%') },
  streakText: { color: '#FFF', fontSize: wp('3%'), fontWeight: 'bold' },
  heroTitle: { fontSize: wp('7%'), fontWeight: 'bold', marginBottom: hp('1%') },
  heroStats: { marginBottom: hp('3%') },
  heroStatText: { fontSize: wp('3.5%'), opacity: 0.9 },
  heroActions: { flexDirection: 'row', gap: wp('3%') },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp('1.5%'),
    borderRadius: wp('3%'),
    gap: wp('2%'),
  },
  primaryBtnText: { fontSize: wp('4%'), fontWeight: 'bold' },

  qaScroll: { gap: wp('3%'), paddingRight: wp('5%'), marginBottom: hp('3%') },
  qaCard: {
    alignItems: 'center',
    justifyContent: 'center',
    width: wp('25%'),
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  qaText: { marginTop: hp('1%'), fontSize: wp('3.2%') },

  sectionCard: {
    borderRadius: wp('4%'),
    padding: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('3%'),
  },
  sectionTitle: { fontSize: wp('4.5%') },
  sectionSub: { fontSize: wp('3.5%'), marginTop: hp('0.5%'), marginBottom: hp('2%') },
  calendarRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: hp('1%') },
  dayLabel: { fontSize: wp('3.5%') },
  dayCircle: { width: wp('8%'), height: wp('8%'), borderRadius: wp('4%') },

  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('1%') },
  recentTime: { fontSize: wp('3%') },
  recentTitle: { fontSize: wp('4.5%'), marginBottom: hp('1.5%') },
  recentStatsRow: { flexDirection: 'row', gap: wp('4%'), marginBottom: hp('1.5%') },
  recentStat: { fontSize: wp('3.5%') },
  prBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F59E0B15', padding: wp('2%'), borderRadius: wp('2%'), gap: wp('2%'), alignSelf: 'flex-start' },
  prText: { fontSize: wp('3.5%') },

  aiCard: {
    flexDirection: 'row',
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    gap: wp('3%'),
    marginBottom: hp('3%'),
  },
  aiTextCol: { flex: 1 },
  aiTitle: { fontSize: wp('4%'), marginBottom: hp('0.5%') },
  aiBody: { fontSize: wp('3.5%'), lineHeight: hp('2.2%') },
});

export default WorkoutDashboardScreen;
