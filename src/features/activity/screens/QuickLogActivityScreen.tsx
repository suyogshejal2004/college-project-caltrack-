import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, Zap, Flame, Clock } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../theme/ThemeContext';
import { database } from '../../../database';
import DailyLog from '../../../database/models/DailyLog';
import ActivityLog from '../../../database/models/ActivityLog';
import User from '../../../database/models/User';
import { Q } from '@nozbe/watermelondb';
import { Logger } from '../../../utils/logger';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { useActivityStore } from '../store/activityStore';
import { adService } from '../../../services/AdService';
import auth from '@react-native-firebase/auth';

const QuickLogActivityScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [duration, setDuration] = useState('');

  const { incrementLogCount, activityLogCount } = useActivityStore();

  const handleSave = async () => {
    if (!name.trim() || !calories || !duration) {
      Toast.show({ type: 'error', text1: 'Missing Info', text2: 'Please fill out all fields.' });
      return;
    }

    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const dailyLogsCollection = database.collections.get<DailyLog>('daily_logs');
      const activityLogsCollection = database.collections.get<ActivityLog>('activity_logs');

      await database.write(async () => {
        let currentDailyLog: any;
        const uid = auth().currentUser?.uid;
        if (!uid) throw new Error('Not authenticated');

        const dailyLogs = await dailyLogsCollection
          .query(Q.where('user_id', uid), Q.where('date', todayStr))
          .fetch();
        
        if (dailyLogs.length > 0) {
          currentDailyLog = dailyLogs[0];
        } else {
          currentDailyLog = await dailyLogsCollection.create((log: any) => {
            log.userId = uid;  // Firebase UID
            log.date = todayStr;
            log.caloriesBurned = 0;
            log.waterGlasses = 0;
          });
        }

        await activityLogsCollection.create((log: any) => {
          log.userId = uid;   // v17
          log.dailyLogId = currentDailyLog.id;
          log.activityId = 'quick_log';
          log.name = name.trim();
          log.emoji = '⚡';
          log.durationMinutes = parseInt(duration) || 0;
          log.caloriesBurned = parseInt(calories) || 0;
        });
      });

      Toast.show({ type: 'success', text1: 'Quick Log Saved!', text2: `Added ${calories} kcal burned.` });
      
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
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to quick log.' });
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: theme.colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('8%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          Quick Log Activity
        </Text>
        <View style={{ width: wp('8%') }} />
      </View>

      <ScrollView style={styles.formContainer} contentContainerStyle={{ paddingBottom: hp('10%') }}>
        <View style={[styles.heroIcon, { backgroundColor: theme.colors.primary + '15' }]}>
          <Zap color={theme.colors.primary} size={wp('15%')} />
        </View>
        <Text style={[styles.subtitle, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
          Manually enter an activity and the calories you burned.
        </Text>

        <View style={[styles.inputGroup, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
          <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>Activity Name</Text>
          <TextInput
            style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.inputBorder, fontFamily: theme.fonts?.medium }]}
            placeholder="e.g. Treadmill"
            placeholderTextColor={theme.colors.subText}
            value={name}
            onChangeText={setName}
          />
        </View>

        <View style={styles.row}>
          <View style={[styles.inputGroup, styles.flexRow, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
            <View style={styles.inputHeader}>
              <Clock color={theme.colors.primary} size={wp('4%')} />
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold, marginLeft: wp('2%') }]}>Duration</Text>
            </View>
            <View style={styles.valueRow}>
              <TextInput
                style={[styles.numberInput, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}
                placeholder="0"
                placeholderTextColor={theme.colors.subText}
                value={duration}
                onChangeText={setDuration}
                keyboardType="numeric"
                maxLength={3}
              />
              <Text style={[styles.unit, { color: theme.colors.subText }]}>min</Text>
            </View>
          </View>

          <View style={[styles.inputGroup, styles.flexRow, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
            <View style={styles.inputHeader}>
              <Flame color="#f97316" size={wp('4%')} />
              <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold, marginLeft: wp('2%') }]}>Calories</Text>
            </View>
            <View style={styles.valueRow}>
              <TextInput
                style={[styles.numberInput, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}
                placeholder="0"
                placeholderTextColor={theme.colors.subText}
                value={calories}
                onChangeText={setCalories}
                keyboardType="numeric"
                maxLength={4}
              />
              <Text style={[styles.unit, { color: theme.colors.subText }]}>kcal</Text>
            </View>
          </View>
        </View>

      </ScrollView>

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
  
  formContainer: {
    flex: 1,
    padding: wp('5%'),
  },
  heroIcon: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: hp('2%'),
  },
  subtitle: {
    textAlign: 'center',
    fontSize: wp('4%'),
    marginBottom: hp('4%'),
    paddingHorizontal: wp('5%'),
  },

  inputGroup: {
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
  },
  label: { fontSize: wp('4%'), marginBottom: hp('1%') },
  input: {
    borderWidth: 1,
    borderRadius: wp('3%'),
    padding: hp('1.5%'),
    fontSize: wp('4.5%'),
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  flexRow: {
    flex: 1,
    marginHorizontal: wp('1%'),
  },
  inputHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('1%'),
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  numberInput: {
    fontSize: wp('8%'),
    minWidth: wp('15%'),
    padding: 0,
  },
  unit: {
    fontSize: wp('4%'),
    marginLeft: wp('1%'),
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

export default QuickLogActivityScreen;
