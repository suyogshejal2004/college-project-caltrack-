import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { PlayCircle, ChevronRight } from 'lucide-react-native';
import { useAppTheme } from '../../../theme/ThemeContext';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { database } from '../../../database';
import WorkoutSession from '../../../database/models/WorkoutSession';
import { Q } from '@nozbe/watermelondb';

const GlobalWorkoutBanner = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);

  useEffect(() => {
    // In a real implementation with WatermelonDB withObservables, this would automatically sync.
    // For now, we poll or rely on event listeners to check if a workout is in progress.
    // Assuming end_time is null when a workout is in progress.
    let isMounted = true;
    
    const checkActiveSession = async () => {
      try {
        const sessionCollection = database.collections.get<WorkoutSession>('workout_sessions');
        const active = await sessionCollection.query(
          Q.where('end_time', Q.eq(null)),
          Q.sortBy('created_at', Q.desc),
          Q.take(1)
        ).fetch();
        
        if (isMounted) setActiveSession(active[0] || null);
      } catch (error) {
        // Ignore silent fails
      }
    };

    checkActiveSession();
    const interval = setInterval(checkActiveSession, 5000); // Check every 5 seconds

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  if (!activeSession) return null;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={[styles.banner, { backgroundColor: '#10B981', borderColor: '#059669' }]}
      onPress={() => navigation.navigate(ScreenNames.WorkoutDashboardScreen)}
    >
      <View style={styles.left}>
        <PlayCircle color="#FFF" size={wp('6%')} />
        <View style={styles.textCol}>
          <Text style={[styles.title, { fontFamily: theme.fonts?.bold }]}>Workout in Progress</Text>
          <Text style={[styles.subtitle, { fontFamily: theme.fonts?.medium }]}>Tap to resume your session</Text>
        </View>
      </View>
      <ChevronRight color="#FFF" size={wp('5%')} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    bottom: hp('10%'), // Above the bottom tab navigator
    left: wp('5%'),
    right: wp('5%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('3%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    shadowColor: '#10B981',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
    zIndex: 1000,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('3%'),
  },
  textCol: {
    justifyContent: 'center',
  },
  title: {
    color: '#FFF',
    fontSize: wp('3.5%'),
  },
  subtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: wp('3%'),
  },
});

export default GlobalWorkoutBanner;
