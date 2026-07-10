import React, { useEffect, useState } from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  Home,
  Target,
  BarChart2,
  BookOpen,
  User as UserIcon,
  Plus,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../../theme/ThemeContext';

// 🚨 Import your real screens directly!
import HomeScreen from '../../features/home/dashboard/screens/HomeScreen';
import TrackerHomeScreen from '../../features/home/tracker/screens/TrackerHomeScreen';
import InsightsScreen from '../../features/home/insights/screens/InsightsScreen';
import ArticlesScreen from '../../features/home/articles/screens/ArticlesScreen';
import ProfileScreen from '../../features/home/profile/screens/ProfileScreen';
import { syncActivitiesSilently } from '../../features/activity/services/activitySyncService';
import QuickLogBottomSheet from './components/QuickLogBottomSheet';
import GlobalWorkoutBanner from '../../features/workout/components/GlobalWorkoutBanner';

const Tab = createBottomTabNavigator();

// Dummy component for the center button
const DummyScreen = () => null;

const MainTabNavigator = () => {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);

  // Syncs run once at SplashScreen boot — not here
  useEffect(() => {
    syncActivitiesSilently();
  }, []);

  return (
    <>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ focused, color }) => {
            let IconComponent = Home;

            if (route.name === 'Home') IconComponent = Home;
            else if (route.name === 'Tracker') IconComponent = Target;
            else if (route.name === 'Insights') IconComponent = BarChart2;
            else if (route.name === 'Articles') IconComponent = BookOpen;
            else if (route.name === 'Profile') IconComponent = UserIcon;

            return (
              <IconComponent
                color={color}
                size={wp('6%')}
                strokeWidth={focused ? 2.5 : 2}
              />
            );
          },
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.subText,
          tabBarStyle: {
            backgroundColor: theme.colors.card,
            borderTopWidth: 1,
            borderTopColor: theme.colors.inputBorder,
            height: hp('7%') + Math.max(insets.bottom, hp('1.5%')),
            paddingBottom: Math.max(insets.bottom, hp('1.5%')),
            paddingTop: hp('1%'),
          },
          tabBarLabelStyle: {
            fontFamily: theme.fonts?.medium,
            fontSize: wp('2.8%'),
            marginTop: hp('0.5%'),
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Tracker" component={TrackerHomeScreen} />
        
        {/* Central FAB Button */}
        <Tab.Screen 
          name="AddLog" 
          component={DummyScreen}
          options={{
            tabBarLabel: '',
            tabBarButton: (props) => (
              <View style={styles.fabContainer}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.fabButton, { backgroundColor: theme.colors.primary }]}
                  onPress={() => setIsAddModalVisible(true)}
                >
                  <Plus color="#FFF" size={wp('8%')} strokeWidth={3} />
                </TouchableOpacity>
              </View>
            ),
          }}
        />

        <Tab.Screen name="Insights" component={InsightsScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>

      <QuickLogBottomSheet 
        visible={isAddModalVisible} 
        onClose={() => setIsAddModalVisible(false)} 
      />
      <GlobalWorkoutBanner />
    </>
  );
};

const styles = StyleSheet.create({
  fabContainer: {
    top: -hp('3%'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  fabButton: {
    width: wp('15%'),
    height: wp('15%'),
    borderRadius: wp('7.5%'),
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 5,
  },
});

export default MainTabNavigator;
