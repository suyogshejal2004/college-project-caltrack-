import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { X } from 'lucide-react-native';
// 🚨 THE NEW LIBRARY
import { AnimatedCircularProgress } from 'react-native-circular-progress';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useAppTheme } from '../../theme/ThemeContext';
import { database } from '../../database';
import { NutritionCalculator } from './services/NutritionCalculator';
import { Logger } from '../../utils/logger';
import { replace } from '../../navigation/NavUtils/NavigationUtils';
import { ScreenNames } from '../../navigation/ScreenNames/ScreenNames';

const ASYNC_ONBOARDING_USER_ID_KEY = '@onboarding_local_user_id';

const ProcessingScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const [calculationDone, setCalculationDone] = useState(false);
  const [animationDone, setAnimationDone] = useState(false);
  useEffect(() => {
    const processData = async () => {
      try {
        Logger.log('Processing Screen: Starting calculations...');
        const savedId = await AsyncStorage.getItem(
          ASYNC_ONBOARDING_USER_ID_KEY,
        );
        if (!savedId) throw new Error('User ID missing');

        const usersCollection = database.collections.get<any>('users');
        const user = await usersCollection.find(savedId);

        const macros = NutritionCalculator.calculateMacros(user);

        await database.write(async () => {
          await user.update((u: any) => {
            u.dailyCalories = macros.dailyCalories;
            u.dailyProtein = macros.dailyProtein;
            u.dailyCarbs = macros.dailyCarbs;
            u.dailyFat = macros.dailyFat;
          });
        });

        Logger.log('Calculations Saved:', macros);
        setCalculationDone(true);
      } catch (error) {
        Logger.error('Failed to calculate macros:', error);
      }
    };

    processData();
  }, []);

  const handleAnimationComplete = () => {
    setAnimationDone(true);
  };
  useEffect(() => {
    if (animationDone && calculationDone) {
      AsyncStorage.setItem('@onboarding_complete', 'true');
      replace(ScreenNames.PlanResultScreen);
    }
  }, [animationDone, calculationDone]);
  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <X color={theme.colors.text} size={wp('8%')} />
        </TouchableOpacity>
      </View>

      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontFamily: theme.fonts?.black },
        ]}
      >
        Personalizing your Nutrio experience...
      </Text>

      <View style={styles.middleSection}>
        {/* 🚨 THE NEW BULLETPROOF CIRCLE */}
        <AnimatedCircularProgress
          size={wp('70%')} // The total diameter (width/height)
          width={16} // The stroke thickness
          fill={100} // The target percentage (0 to 100)
          duration={3000} // 3 seconds
          tintColor={theme.colors.primary} // The active green color
          backgroundColor={theme.colors.inputBorder} // The inactive grey track color
          rotation={0} // Starts the animation from the very top (12 o'clock)
          lineCap="round" // Gives the stroke those premium rounded edges
          onAnimationComplete={handleAnimationComplete}
        >
          {/* 🚨 The library automatically passes the current (fill) percentage here! */}
          {fill => (
            <Text
              style={[
                styles.percentageText,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              {Math.round(fill)}%
            </Text>
          )}
        </AnimatedCircularProgress>
      </View>

      <Text
        style={[
          styles.footerText,
          { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
        ]}
      >
        Hang tight! We're crafting a personalized plan just for you.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: wp('6%'),
    paddingTop: hp('6%'),
  },
  header: {
    marginBottom: hp('4%'),
  },
  title: {
    fontSize: wp('7.5%'),
    textAlign: 'center',
    marginBottom: hp('4%'),
  },
  middleSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentageText: {
    fontSize: wp('16%'), // Massive text, natively centered!
  },
  footerText: {
    fontSize: wp('4%'),
    textAlign: 'center',
    marginBottom: hp('6%'),
    paddingHorizontal: wp('10%'),
  },
});

export default ProcessingScreen;
