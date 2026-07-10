import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Camera, Sparkles, CheckCircle2, Circle, Upload, Dumbbell } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import ImagePicker from 'react-native-image-crop-picker';

import { useAppTheme } from '../../../theme/ThemeContext';
import { database } from '../../../database';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';
import { extractWeeklyRoutineFromImage } from '../../activity/services/AiActivityService';
import { logActivitiesBatch } from '../../activity/services/activitySyncService';

const CoachHomeScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;

  const [selectedDay, setSelectedDay] = useState(new Date().getDay()); // 0-6 (Sun-Sat)
  const daysArr = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const [allRoutines, setAllRoutines] = useState<any[]>([]);

  const [todayRoutine, setTodayRoutine] = useState<any[]>([]);
  const [selectedActivities, setSelectedActivities] = useState<Record<string, boolean>>({});
  const [isScanning, setIsScanning] = useState(false);
  const [isLogging, setIsLogging] = useState(false);

  useEffect(() => {
    loadAllRoutines();
  }, []);

  useEffect(() => {
    applyRoutineForDay(selectedDay);
  }, [selectedDay, allRoutines]);

  const loadAllRoutines = async () => {
    const uid = auth().currentUser?.uid;
    if (!uid) return;

    const routinesCollection = database.collections.get<any>('workout_routines');
    const routines = await routinesCollection.query(Q.where('user_id', uid)).fetch();
    
    const parsedRoutines = routines.map((r: any) => {
      try {
        return { day_of_week: r.day_of_week, activities: JSON.parse(r.activities) };
      } catch (e) {
        return { day_of_week: r.day_of_week, activities: [] };
      }
    });
    setAllRoutines(parsedRoutines);
  };

  const applyRoutineForDay = (dayIndex: number) => {
    const dayName = daysArr[dayIndex].toLowerCase();
    const routineForDay = allRoutines.find(r => r.day_of_week.toLowerCase() === dayName);

    if (routineForDay && routineForDay.activities && routineForDay.activities.length > 0) {
      setTodayRoutine(routineForDay.activities);
      const initialSelected: Record<string, boolean> = {};
      routineForDay.activities.forEach((act: any) => { initialSelected[act.activity_id] = true; });
      setSelectedActivities(initialSelected);
    } else {
      setTodayRoutine([]);
      setSelectedActivities({});
    }
  };

  const toggleActivity = (id: string) => {
    setSelectedActivities(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleScanPlan = async () => {
    try {
      const image = await ImagePicker.openPicker({
        cropping: true,
        includeBase64: true,
        mediaType: 'photo',
      });
      if (image.data) {
        setIsScanning(true);
        const result = await extractWeeklyRoutineFromImage(image.data);
        setIsScanning(false);
        
        if (result.notRoutine) {
          Alert.alert('Scan Failed', result.reason || 'Could not detect a workout plan.');
          return;
        }

        const uid = auth().currentUser?.uid;
        if (!uid) return;

        // Save to DB
        await database.write(async () => {
          const routinesCollection = database.collections.get<any>('workout_routines');
          
          // Delete old routines
          const oldRoutines = await routinesCollection.query(Q.where('user_id', uid)).fetch();
          for (const old of oldRoutines) {
            await old.markAsDeleted();
          }

          // Insert new ones
          for (const dayPlan of result.activities) {
            await routinesCollection.create((r: any) => {
              r.user_id = uid;
              r.day_of_week = dayPlan.day_of_week;
              r.activities = JSON.stringify(dayPlan.activities);
            });
          }
        });

        Alert.alert('Success', 'Weekly routine extracted and saved successfully!');
        loadAllRoutines();
      }
    } catch (e: any) {
      setIsScanning(false);
      if (e.message !== 'User cancelled image selection') {
        Alert.alert('Error', e.message);
      }
    }
  };

  const handleLogWorkout = async () => {
    const toLog = todayRoutine.filter(act => selectedActivities[act.activity_id]);
    if (toLog.length === 0) {
      Alert.alert('No Exercises', 'Please select at least one exercise to log.');
      return;
    }
    
    setIsLogging(true);
    try {
      // Create batch payload
      const payload = toLog.map(act => ({
        activityId: act.activity_id,
        durationMinutes: act.duration_minutes,
        caloriesBurned: act.calories_burned,
      }));
      
      await logActivitiesBatch(payload);
      setIsLogging(false);
      Alert.alert('Workout Logged!', `Successfully logged ${toLog.length} exercises. Keep up the good work!`);
    } catch (e: any) {
      setIsLogging(false);
      Alert.alert('Error', 'Failed to log workout.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ChevronLeft color={C.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>AI Coach</Text>
        <View style={{ width: wp('7%') }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* SCAN PLAN CARD */}
        <TouchableOpacity activeOpacity={0.8} onPress={handleScanPlan}>
          <LinearGradient colors={['#8B5CF6', '#6D28D9']} style={styles.gradientCard}>
            <View style={styles.gradientCardContent}>
              <View>
                <Text style={[styles.gradientTitle, { fontFamily: theme.fonts?.bold }]}>
                  {isScanning ? 'Extracting via AI...' : 'Scan Workout Plan'}
                </Text>
                <Text style={[styles.gradientSub, { fontFamily: theme.fonts?.medium }]}>
                  {isScanning ? 'This might take a moment...' : 'Use AI to extract your weekly routine from a photo.'}
                </Text>
              </View>
              <View style={styles.iconCircle}>
                <Camera color="#8B5CF6" size={wp('6%')} />
                <View style={styles.sparkleIcon}>
                  <Sparkles color="#FBBF24" size={wp('3.5%')} />
                </View>
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* TODAY'S ROUTINE */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Weekly Routine</Text>
          </View>

          {/* Day Selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: hp('2%') }}>
            {daysArr.map((d, index) => {
              const isSelected = index === selectedDay;
              return (
                <TouchableOpacity 
                  key={index} 
                  style={[
                    styles.dayBadge, 
                    { backgroundColor: isSelected ? C.primary : C.card, borderColor: isSelected ? C.primary : C.inputBorder }
                  ]}
                  onPress={() => setSelectedDay(index)}
                >
                  <Text style={[
                    styles.dayBadgeText, 
                    { color: isSelected ? '#FFF' : C.subText, fontFamily: isSelected ? theme.fonts?.bold : theme.fonts?.medium }
                  ]}>
                    {d.substring(0, 3)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {todayRoutine.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
              <Dumbbell color={C.subText} size={wp('10%')} style={{ marginBottom: hp('1%') }} />
              <Text style={[styles.emptyText, { color: C.text, fontFamily: theme.fonts?.bold }]}>No routine scheduled</Text>
              <Text style={[styles.emptySub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Scan a plan or add exercises manually to get started.</Text>
            </View>
          ) : (
            <View style={[styles.routineCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
              {todayRoutine.map((act, idx) => {
                const isSelected = selectedActivities[act.activity_id];
                return (
                  <TouchableOpacity 
                    key={act.activity_id} 
                    style={[styles.activityRow, idx < todayRoutine.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.inputBorder }]}
                    onPress={() => toggleActivity(act.activity_id)}
                  >
                    <View style={styles.actLeft}>
                      <Text style={styles.emoji}>{act.emoji}</Text>
                      <View>
                        <Text style={[styles.actName, { color: C.text, fontFamily: theme.fonts?.bold }]}>{act.name}</Text>
                        <Text style={[styles.actSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{act.duration_minutes} min • {act.calories_burned} kcal</Text>
                      </View>
                    </View>
                    {isSelected ? (
                      <CheckCircle2 color={C.primary} size={wp('6%')} />
                    ) : (
                      <Circle color={C.subText} size={wp('6%')} />
                    )}
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity 
                style={[styles.logBtn, { backgroundColor: isLogging ? C.subText : C.primary }]} 
                onPress={handleLogWorkout}
                disabled={isLogging}
              >
                <Text style={[styles.logBtnText, { fontFamily: theme.fonts?.bold }]}>
                  {isLogging ? 'Logging...' : 'Log Today\'s Workout'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* PROGRESS PHOTOS */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Physique Progress</Text>
          
          <View style={[styles.progressCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            <View style={styles.photoSlots}>
              {['Front', 'Side', 'Back'].map((angle) => (
                <View key={angle} style={[styles.photoSlot, { backgroundColor: C.background, borderColor: C.inputBorder }]}>
                  <Upload color={C.subText} size={wp('5%')} />
                  <Text style={[styles.photoText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{angle}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity 
              style={[styles.aiCoachBtn, { backgroundColor: C.primary + '15', borderColor: C.primary }]}
              onPress={() => navigation.navigate('ProgressGalleryScreen')}
            >
              <Camera color={C.primary} size={wp('5%')} style={{ marginRight: wp('2%') }} />
              <Text style={[styles.aiCoachText, { fontFamily: theme.fonts?.bold, color: C.primary }]}>Open Progress Gallery</Text>
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('5%'), paddingBottom: hp('2%') },
  backBtn: { padding: wp('2%'), marginLeft: -wp('2%') },
  headerTitle: { fontSize: wp('5%') },
  scroll: { padding: wp('5%'), paddingBottom: hp('10%') },
  
  gradientCard: { borderRadius: 16, padding: wp('5%'), shadowColor: '#8B5CF6', shadowOpacity: 0.3, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8, elevation: 8, marginBottom: hp('3%') },
  gradientCardContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gradientTitle: { color: '#FFF', fontSize: wp('4.5%'), marginBottom: hp('0.5%') },
  gradientSub: { color: '#FFF', opacity: 0.9, fontSize: wp('3.5%'), maxWidth: wp('60%') },
  iconCircle: { width: wp('12%'), height: wp('12%'), borderRadius: wp('6%'), backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  sparkleIcon: { position: 'absolute', top: -5, right: -5, backgroundColor: '#FFF', borderRadius: 10, padding: 2 },

  section: { marginBottom: hp('3%') },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('1.5%') },
  sectionTitle: { fontSize: wp('4.5%') },
  sectionDate: { fontSize: wp('3.5%') },

  emptyCard: { borderRadius: 16, borderWidth: 1, padding: wp('8%'), alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: wp('4%'), marginBottom: hp('0.5%') },
  emptySub: { fontSize: wp('3.5%'), textAlign: 'center' },

  routineCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  activityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: wp('4%') },
  actLeft: { flexDirection: 'row', alignItems: 'center' },
  emoji: { fontSize: wp('6%'), marginRight: wp('3%') },
  actName: { fontSize: wp('4%'), marginBottom: 2 },
  actSub: { fontSize: wp('3%') },
  logBtn: { margin: wp('4%'), padding: hp('1.8%'), borderRadius: 12, alignItems: 'center' },
  logBtnText: { color: '#FFF', fontSize: wp('4%') },

  progressCard: { borderRadius: 16, borderWidth: 1, padding: wp('4%') },
  photoSlots: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: hp('2%') },
  photoSlot: { width: wp('26%'), height: hp('15%'), borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  photoText: { marginTop: hp('1%'), fontSize: wp('3.5%') },
  aiCoachBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: hp('1.5%'), borderRadius: 12, borderWidth: 1 },
  aiCoachText: { fontSize: wp('4%') },
});

export default CoachHomeScreen;
