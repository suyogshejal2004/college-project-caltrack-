import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Keyboard,
  ActivityIndicator,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';

import { database } from '../../database';
import { useAppTheme } from '../../theme/ThemeContext';
import { Logger } from '../../utils/logger';
import AppAlert, { AlertVariant } from '../../components/AppAlert';

import Step1Name from './steps/Step1Name';
import Step2Gender from './steps/Step2Gender';
import Step3Birthday from './steps/Step3Birthday';
import Step4Height from './steps/Step4Height';
import Step5CurrentWeight from './steps/Step5CurrentWeight';
import Step6CurrentWeight from './steps/Step6TargetWeight';
import Step7Goal from './steps/Step7Goal';
import Step8Activity from './steps/Step8Activity';
import Step9Diet from './steps/Step9Diet';
import { replace } from '../../navigation/NavUtils/NavigationUtils';
import { ScreenNames } from '../../navigation/ScreenNames/ScreenNames';
// import Step2Goal from './steps/Step2Goal';

const TOTAL_STEPS = 9;
const ASYNC_ONBOARDING_USER_ID_KEY = '@onboarding_local_user_id';

const OnboardingMaster = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [localDbId, setLocalDbId] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true); // Loading state for resume

  const [onboardingData, setOnboardingData] = useState({
    first_name: '',
    sync_health: false,
    gender: '', // 🚨 ADDED THIS

    birthday: new Date(new Date().setFullYear(new Date().getFullYear() - 25)), // Add all 11 fields here
    height: 170, // Always stored in cm!
    height_unit: 'cm', // 🚨 Add Step 5 and 6 Defaults
    current_weight: 70, // Stored in KG
    target_weight: 65, // Stored in KG
    weight_unit: 'kg',
    goals: [] as string[],
    activity_level: '',
    diet_type: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    variant: 'error' as AlertVariant,
  });

  const progressAnim = useRef(new Animated.Value(1)).current;

  // ─── BOOTSTRAP: Resume saved onboarding state on mount ───
  useEffect(() => {
    const resumeOnboarding = async () => {
      try {
        // 🚨 NEW: Fetch the Master Key the user got when they logged in!
        const currentUser = auth().currentUser;
        if (currentUser) {
          setFirebaseUid(currentUser.uid);
        } else {
          const activeUid = await AsyncStorage.getItem('@active_firebase_uid');
          if (activeUid) {
            setFirebaseUid(activeUid);
          }
        }

        const savedId = await AsyncStorage.getItem(
          ASYNC_ONBOARDING_USER_ID_KEY,
        );

        if (savedId) {
          Logger.log(`Found saved onboarding session. User ID: ${savedId}`);
          const usersCollection = database.collections.get<any>('users');

          try {
            const existingUser = await usersCollection.find(savedId);

            setLocalDbId(savedId);

            // Read the DB string "YYYY-MM-DD" and convert back to Date object for the UI
            const dbBirthdayString =
              existingUser.birthday || existingUser._raw.birthday;
            const restoredDate = dbBirthdayString
              ? new Date(dbBirthdayString)
              : new Date(new Date().setFullYear(new Date().getFullYear() - 25));

            setOnboardingData(prev => ({
              ...prev,
              first_name:
                existingUser.firstName || existingUser._raw.first_name || '',
              sync_health:
                existingUser.syncHealth ??
                existingUser._raw.sync_health ??
                false,
              gender: existingUser.gender || existingUser._raw.gender || '',
              birthday: restoredDate,
              height: existingUser.height || existingUser._raw.height || 170,
              height_unit:
                existingUser.heightUnit ||
                existingUser._raw.height_unit ||
                'cm',
              current_weight:
                existingUser.currentWeight ||
                existingUser._raw.current_weight ||
                70,
              target_weight:
                existingUser.targetWeight ||
                existingUser._raw.target_weight ||
                65,
              weight_unit:
                existingUser.weightUnit ||
                existingUser._raw.weight_unit ||
                'kg',
              goals: existingUser.goals
                ? JSON.parse(existingUser.goals)
                : existingUser._raw?.goals
                ? JSON.parse(existingUser._raw.goals)
                : [],
              activity_level:
                existingUser.activityLevel ||
                existingUser._raw?.activity_level ||
                '',
              diet_type:
                existingUser.dietType || existingUser._raw?.diet_type || '',
            }));

            Logger.log('Onboarding state restored successfully.');
          } catch (findError) {
            Logger.warn('Saved user ID not found in DB. Starting fresh.');
          }
        } else {
          Logger.log('No saved onboarding session. Starting fresh.');
        }
      } catch (error) {
        Logger.error('Failed to resume onboarding session:', error);
      } finally {
        setIsBootstrapping(false);
      }
    };

    resumeOnboarding();
  }, []);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: currentStep,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [currentStep]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [1, TOTAL_STEPS],
    outputRange: ['9%', '100%'],
  });

  const updateData = (key: string, value: any) => {
    setOnboardingData(prev => ({ ...prev, [key]: value }));
  };

  const handleBack = () => {
    if (currentStep === 1) {
      navigation.goBack();
    } else {
      setCurrentStep(prev => prev - 1);
    }
  };

  // ─── DATABASE SAVE ENGINE ───
  // ─── Replace saveStepToDatabase ───
  const saveStepToDatabase = async (markComplete = false) => {
    Logger.log(`Saving Step ${currentStep} to WatermelonDB...`);

    // 🚨 FATAL GUARD: Don't save if we don't know who they are!
    if (!firebaseUid)
      throw new Error('Firebase Auth ID missing. Please log in again.');

    const usersCollection = database.collections.get<any>('users');
    const formattedBirthday = onboardingData.birthday
      .toISOString()
      .split('T')[0];

    const assignUserData = (user: any) => {
      user.firebaseUid = firebaseUid; // Safe to use now
      user.firstName = onboardingData.first_name;
      user.syncHealth = onboardingData.sync_health;
      user.gender = onboardingData.gender;
      user.birthday = formattedBirthday;
      user.height = onboardingData.height;
      user.heightUnit = onboardingData.height_unit;
      user.currentWeight = onboardingData.current_weight;
      user.targetWeight = onboardingData.target_weight;
      user.weightUnit = onboardingData.weight_unit;
      user.goals = JSON.stringify(onboardingData.goals);
      user.activityLevel = onboardingData.activity_level;
      user.dietType = onboardingData.diet_type;
      user.onboardingComplete = markComplete;
    };

    let finalUserId = localDbId; // Track it locally to avoid React State traps

    await database.write(async () => {
      if (!localDbId) {
        Logger.log('Creating new user record...');
        const newUser = await usersCollection.create(assignUserData);
        finalUserId = newUser.id; // Assign to our local variable

        setLocalDbId(finalUserId);
        await AsyncStorage.setItem(ASYNC_ONBOARDING_USER_ID_KEY, finalUserId as string);
      } else {
        Logger.log(`Updating user record (ID: ${localDbId})...`);
        const existingUser = await usersCollection.find(localDbId);
        await existingUser.update(assignUserData);
      }
    });

    return finalUserId; // 🚨 RETURN IT directly to the continue button!
  };

  // ─── CONTINUE BUTTON LOGIC ───
  // ─── Replace handleContinue ───
  const handleContinue = async () => {
    Keyboard.dismiss();
    await new Promise(resolve => setTimeout(resolve, 100));

    // ─── Per-step validation ───
    if (currentStep === 1 && !onboardingData.first_name.trim()) {
      setAlertConfig({
        title: t('personalDetails.error'),
        message: t('Onboarding.errorName'),
        variant: 'error',
      });
      return setAlertVisible(true);
    }
    if (currentStep === 2 && !onboardingData.gender) {
      setAlertConfig({
        title: t('personalDetails.error'),
        message: t('Onboarding.errorGender'),
        variant: 'warning',
      });
      return setAlertVisible(true);
    }
    if (currentStep === 3) {
      const ageDifMs = Date.now() - onboardingData.birthday.getTime();
      const age = Math.abs(new Date(ageDifMs).getUTCFullYear() - 1970);
      if (age < 13) {
        setAlertConfig({
          title: t('personalDetails.error'),
          message: t('Onboarding.errorAge'),
          variant: 'error',
        });
        return setAlertVisible(true);
      }
    }
    if (currentStep === 7 && onboardingData.goals.length === 0) {
      setAlertConfig({
        title: t('personalDetails.error'),
        message: t('Onboarding.errorGoal'),
        variant: 'warning',
      });
      return setAlertVisible(true);
    }
    if (currentStep === 8 && !onboardingData.activity_level) {
      setAlertConfig({
        title: t('personalDetails.error'),
        message: t('Onboarding.errorActivity'),
        variant: 'warning',
      });
      return setAlertVisible(true);
    }
    if (currentStep === 9 && !onboardingData.diet_type) {
      setAlertConfig({
        title: t('personalDetails.error'),
        message: t('Onboarding.errorDiet'),
        variant: 'warning',
      });
      return setAlertVisible(true);
    }

    setIsLoading(true);

   try {
      const isFinalStep = currentStep === TOTAL_STEPS; 

      // 🚨 CAPTURE THE ID DIRECTLY FROM THE FUNCTION
      const safeUserId = await saveStepToDatabase(isFinalStep);

      if (isFinalStep) {
        Logger.log('Onboarding complete. Navigating to ProcessingScreen...');

        // Set the completion flag
        await AsyncStorage.setItem('@onboarding_complete', 'true');

        // 🚨 USE THE SAFE ID, NOT THE STATE VARIABLE
        replace(ScreenNames.ProcessingScreen, {
          userId: safeUserId, 
        });
        return;
      }

      setCurrentStep(prev => prev + 1);
    } catch (error: any) {
      Logger.error('Continue flow failed:', error);
      
      // 🚨 VISUAL ERROR FEEDBACK FOR THE USER
      setAlertConfig({
        title: 'Save Failed',
        message: error.message || 'We could not save your data. Please check your connection and try again.',
        variant: 'error',
      });
      setAlertVisible(true);
    } finally {
      setIsLoading(false);
    }
  };
  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return <Step1Name data={onboardingData} updateData={updateData} />;
      case 2:
        return <Step2Gender data={onboardingData} updateData={updateData} />; // 🚨 ADDED THIS
      // case 2: return <Step2Goal data={onboardingData} updateData={updateData} />;
      case 3:
        return <Step3Birthday data={onboardingData} updateData={updateData} />; // 🚨 ADDED

      case 4:
        return <Step4Height data={onboardingData} updateData={updateData} />;
      case 5:
        return (
          <Step5CurrentWeight data={onboardingData} updateData={updateData} />
        );
      case 6:
        return (
          <Step6CurrentWeight data={onboardingData} updateData={updateData} />
        );
      case 7:
        return <Step7Goal data={onboardingData} updateData={updateData} />;
      // 🚨 ADD CASE 8
      case 8:
        return <Step8Activity data={onboardingData} updateData={updateData} />;
      case 9:
        return <Step9Diet data={onboardingData} updateData={updateData} />;
      default:
        return null;
    }
  };

  // ─── Show spinner while loading saved state ───
  if (isBootstrapping) {
    return (
      <View
        style={[
          styles.container,
          styles.centered,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      {/* HEADER */}
      <View
        style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}
      >
        <TouchableOpacity
          onPress={handleBack}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        >
          <ChevronLeft color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>

        <View
          style={[
            styles.progressBarContainer,
            { backgroundColor: theme.colors.inputBorder },
          ]}
        >
          <Animated.View
            style={[
              styles.progressBarFill,
              { backgroundColor: theme.colors.primary, width: progressWidth },
            ]}
          />
        </View>

        <Text
          style={[
            styles.stepText,
            { color: theme.colors.text, fontFamily: theme.fonts?.bold },
          ]}
        >
          {currentStep} / {TOTAL_STEPS}
        </Text>
      </View>

      {/* CONTENT */}
      <KeyboardAwareScrollView
        enableOnAndroid
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, hp('12%')) },
        ]}
      >
        {renderCurrentStep()}
      </KeyboardAwareScrollView>

      {/* FOOTER */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: theme.colors.background,
            paddingBottom: Math.max(insets.bottom, hp('2%')),
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.continueBtn,
            { backgroundColor: theme.colors.primary },
          ]}
          onPress={handleContinue}
          disabled={isLoading}
        >
          <Text
            style={[styles.continueBtnText, { fontFamily: theme.fonts?.bold }]}
          >
            {isLoading ? t('Onboarding.saving') : t('Onboarding.continue')}
          </Text>
        </TouchableOpacity>
      </View>

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        cancelable
        actions={[
          {
            label: 'OK',
            onPress: () => setAlertVisible(false),
            type: 'danger',
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('6%'),
    paddingBottom: hp('2%'),
  },
  progressBarContainer: {
    flex: 1,
    height: hp('0.8%'),
    borderRadius: hp('0.4%'),
    marginHorizontal: wp('4%'),
    overflow: 'hidden',
  },
  progressBarFill: { height: '100%', borderRadius: hp('0.4%') },
  stepText: { fontSize: wp('3.5%') },
  scrollContent: { flexGrow: 1, paddingHorizontal: wp('6%') },
  footer: {
    bottom: 0,
    width: '100%',
    paddingHorizontal: wp('6%'),
    paddingTop: hp('2%'),
  },
  continueBtn: {
    height: hp('7%'),
    borderRadius: hp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnText: { color: '#FFFFFF', fontSize: wp('4.5%') },
});

export default OnboardingMaster;
