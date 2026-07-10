import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, Flame, Clock } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../theme/ThemeContext';
import { database } from '../../../database';
import User from '../../../database/models/User';
import DailyLog from '../../../database/models/DailyLog';
import ActivityLog from '../../../database/models/ActivityLog';
import { ActivityItem } from '../services/activityLocalService';
import { useActivityStore } from '../store/activityStore';
import { Q } from '@nozbe/watermelondb';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { adService } from '../../../services/AdService';
import { getLocalDateString } from '../../../utils/dateUtils';
import auth from '@react-native-firebase/auth';

const ActivityDetailScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  
  const activity: ActivityItem = route.params?.activity;

  const [durationMinutes, setDurationMinutes] = useState(30);
  const [userWeight, setUserWeight] = useState(70); // Default to 70kg
  
  const { addRecentActivity, incrementLogCount, activityLogCount } = useActivityStore();

  useEffect(() => {
    const fetchWeight = async () => {
      try {
        const uid = auth().currentUser?.uid;
        if (!uid) return;
        const users = await database.collections.get<User>('users')
          .query(Q.where('firebase_uid', uid))
          .fetch();
        if (users.length > 0 && users[0].currentWeight) {
          let weight = users[0].currentWeight;
          if (users[0].weightUnit === 'lbs') {
            weight = weight * 0.453592;
          }
          setUserWeight(weight);
        }
      } catch (e) {
        Logger.error(e);
      }
    };
    fetchWeight();
  }, []);

  if (!activity) return null;

  // Formula: Calories = MET * Weight(kg) * (DurationInMinutes / 60)
  const caloriesBurned = Math.round(activity.met * userWeight * (durationMinutes / 60));

  const handleSave = async () => {
    if (durationMinutes <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Duration', text2: 'Please enter a valid duration.' });
      return;
    }

    try {
      const logDateStr = route.params?.selectedDateStr || getLocalDateString();
      const dailyLogsCollection = database.collections.get<DailyLog>('daily_logs');
      const activityLogsCollection = database.collections.get<ActivityLog>('activity_logs');

      await database.write(async () => {
        // 1. Get or create today's DailyLog
        let currentDailyLog: any;
        const uid = auth().currentUser?.uid;
        if (!uid) throw new Error('Not authenticated');

        const dailyLogs = await dailyLogsCollection
          .query(Q.where('user_id', uid), Q.where('date', logDateStr))
          .fetch();
        
        if (dailyLogs.length > 0) {
          currentDailyLog = dailyLogs[0];
        } else {
          currentDailyLog = await dailyLogsCollection.create((log: any) => {
            log.userId = uid;  // Firebase UID
            log.date = logDateStr;
            log.caloriesBurned = 0;
            log.waterGlasses = 0;
          });
        }

        // 2. Create the ActivityLog — stamp user_id (v17)
        await activityLogsCollection.create((log: any) => {
          log.userId = uid;
          log.dailyLogId = currentDailyLog.id;
          log.activityId = activity.id;
          log.name = activity.name;
          log.emoji = activity.emoji;
          log.durationMinutes = durationMinutes;
          log.caloriesBurned = caloriesBurned;
        });
      });

      // Add to Recents
      addRecentActivity(activity);

      Toast.show({
        type: 'success',
        text1: 'Activity Logged!',
        text2: `Burned ${caloriesBurned} kcal from ${activity.name}`,
      });
      
      incrementLogCount();
      if ((activityLogCount + 1) % 3 === 0) {
        adService.showInterstitial(() => {
          navigation.navigate(ScreenNames.MainTabNavigator);
        });
      } else {
        navigation.navigate(ScreenNames.MainTabNavigator);
      }

    } catch (error) {
      Logger.error(error);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to log activity.' });
    }
  };

  const adjustDuration = (amount: number) => {
    setDurationMinutes((prev) => Math.max(1, prev + amount));
  };

  const handleDurationChange = (text: string) => {
    const num = parseInt(text.replace(/[^0-9]/g, ''));
    if (!isNaN(num)) {
      setDurationMinutes(num);
    } else if (text === '') {
      setDurationMinutes(0); // Temporary state while typing
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: theme.colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('8%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          Log Activity
        </Text>
        <View style={{ width: wp('8%') }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: hp('5%') }}>
        <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.emojiBox, { backgroundColor: theme.colors.background }]}>
              <Text style={{ fontSize: wp('12%') }}>{activity.emoji}</Text>
            </View>
            <Text style={[styles.activityName, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
              {activity.name}
            </Text>
            <Text style={[styles.activityCategory, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {activity.category.toUpperCase()} • MET {activity.met}
            </Text>
          </View>

          {/* DURATION SELECTOR */}
          <View style={[styles.durationSection, { backgroundColor: theme.colors.background, borderColor: theme.colors.inputBorder }]}>
            <Text style={[styles.sectionLabel, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              Duration
            </Text>
            <View style={styles.stepperContainer}>
              <TouchableOpacity onPress={() => adjustDuration(-5)} style={[styles.stepperBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                <Text style={[styles.stepperBtnText, { color: theme.colors.text }]}>-</Text>
              </TouchableOpacity>
              
              <View style={styles.valueDisplay}>
                <TextInput
                  style={[styles.durationValue, { color: theme.colors.primary, fontFamily: theme.fonts?.black, padding: 0, margin: 0, minWidth: wp('20%'), textAlign: 'center' }]}
                  value={durationMinutes.toString()}
                  onChangeText={handleDurationChange}
                  keyboardType="numeric"
                  maxLength={3}
                  selectTextOnFocus
                />
                <Text style={[styles.durationUnit, { color: theme.colors.subText }]}>min</Text>
              </View>

              <TouchableOpacity onPress={() => adjustDuration(5)} style={[styles.stepperBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
                <Text style={[styles.stepperBtnText, { color: theme.colors.text }]}>+</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.quickDurations}>
              {[15, 30, 45, 60].map((mins) => (
                <TouchableOpacity 
                  key={mins} 
                  onPress={() => setDurationMinutes(mins)}
                  style={[
                    styles.quickDurationBtn, 
                    { 
                      backgroundColor: durationMinutes === mins ? theme.colors.primary : theme.colors.card,
                      borderColor: durationMinutes === mins ? theme.colors.primary : theme.colors.inputBorder
                    }
                  ]}
                >
                  <Text style={[styles.quickDurationText, { color: durationMinutes === mins ? '#fff' : theme.colors.text }]}>
                    {mins}m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* CALORIES BURNED */}
          <View style={[styles.caloriesSection, { backgroundColor: '#f9731615', borderColor: '#f9731640' }]}>
            <View style={styles.caloriesLeft}>
              <View style={[styles.flameIcon, { backgroundColor: '#f9731630' }]}>
                <Flame color="#f97316" size={wp('6%')} />
              </View>
              <Text style={[styles.caloriesLabel, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>Calories Burned</Text>
            </View>
            <Text style={[styles.caloriesValue, { color: '#f97316', fontFamily: theme.fonts?.black }]}>
              {caloriesBurned} <Text style={{ fontSize: wp('4%'), fontFamily: theme.fonts?.medium }}>kcal</Text>
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* FIXED BOTTOM BAR */}
      <View style={[styles.bottomBar, { backgroundColor: theme.colors.card, borderTopColor: theme.colors.inputBorder, paddingBottom: Math.max(insets.bottom, hp('2%')) }]}>
        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.colors.primary }]} onPress={handleSave}>
          <Text style={[styles.saveBtnText, { fontFamily: theme.fonts?.bold }]}>Log Activity</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  headerTitle: { fontSize: wp('5.5%') },
  
  card: {
    margin: wp('5%'),
    borderRadius: wp('6%'),
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardHeader: {
    alignItems: 'center',
    padding: hp('4%'),
  },
  emojiBox: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('2%'),
  },
  activityName: {
    fontSize: wp('6%'),
    marginBottom: hp('0.5%'),
    textAlign: 'center',
  },
  activityCategory: {
    fontSize: wp('3.5%'),
  },

  durationSection: {
    padding: wp('5%'),
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  sectionLabel: {
    fontSize: wp('4.5%'),
    marginBottom: hp('2%'),
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('3%'),
  },
  stepperBtn: {
    width: wp('15%'),
    height: wp('15%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontSize: wp('8%'),
  },
  valueDisplay: {
    alignItems: 'center',
  },
  durationValue: {
    fontSize: wp('12%'),
    lineHeight: wp('14%'),
  },
  durationUnit: {
    fontSize: wp('4%'),
  },
  quickDurations: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickDurationBtn: {
    flex: 1,
    paddingVertical: hp('1.5%'),
    marginHorizontal: wp('1%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    alignItems: 'center',
  },
  quickDurationText: {
    fontSize: wp('3.5%'),
  },

  caloriesSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('5%'),
    borderBottomLeftRadius: wp('6%'),
    borderBottomRightRadius: wp('6%'),
    borderWidth: 1,
    borderTopWidth: 0,
  },
  caloriesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flameIcon: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  caloriesLabel: {
    fontSize: wp('4%'),
  },
  caloriesValue: {
    fontSize: wp('7%'),
  },

  bottomBar: {
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    borderTopWidth: 1,
  },
  saveBtn: {
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: wp('4.5%'),
  },
});

export default ActivityDetailScreen;
