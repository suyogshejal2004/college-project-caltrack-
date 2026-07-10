import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  Minus,
  Plus,
  ChevronDown,
  Check,
  Dna,
  Wheat,
  Droplet,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { FirebaseService } from './services/FirebaseService';
import AppAlert from '../../components/AppAlert';
import { useAppTheme } from '../../theme/ThemeContext';
import { database } from '../../database';
import { ScreenNames } from '../../navigation/ScreenNames/ScreenNames';
import { replace } from '../../navigation/NavUtils/NavigationUtils';

const ASYNC_ONBOARDING_USER_ID_KEY = '@onboarding_local_user_id';

// 🚨 FIXED: These exactly match the Math Engine and Step 9 Diet Options!
const MACRO_PROFILES = [
  {
    id: 'balanced',
    label: 'Balanced',
    sub: 'Balanced mix of protein, carbs and fat.',
    p: 30,
    c: 40,
    f: 30,
  },
  {
    id: 'high_protein',
    label: 'High Protein',
    sub: 'More protein to preserve/build muscle.',
    p: 40,
    c: 30,
    f: 30,
  },
  {
    id: 'low_carb',
    label: 'Low Carb',
    sub: 'Higher fat, lower carbohydrates.',
    p: 35,
    c: 20,
    f: 45,
  },
  {
    id: 'vegetarian',
    label: 'Vegetarian',
    sub: 'Plant-based macro split.',
    p: 20,
    c: 50,
    f: 30,
  },
  {
    id: 'vegan',
    label: 'Vegan',
    sub: 'Strictly plant-based macro split.',
    p: 20,
    c: 50,
    f: 30,
  },
  {
    id: 'keto',
    label: 'Ketogenic',
    sub: 'Extremely low carb, high fat.',
    p: 25,
    c: 5,
    f: 70,
  },
  {
    id: 'mediterranean',
    label: 'Mediterranean',
    sub: 'Healthy fats, balanced carbs.',
    p: 20,
    c: 40,
    f: 40,
  },
];

const PlanResultScreen = () => {
  const { theme } = useAppTheme();

  const [localDbId, setLocalDbId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Interactive State
  const [calories, setCalories] = useState(2000);
  const [selectedProfile, setSelectedProfile] = useState(MACRO_PROFILES[0]);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Alert States
  const [errorVisible, setErrorVisible] = useState(false);
  const [successVisible, setSuccessVisible] = useState(false);

  // 1. Load User Data from DB
  useEffect(() => {
    const loadData = async () => {
      try {
        const savedId = await AsyncStorage.getItem(
          ASYNC_ONBOARDING_USER_ID_KEY,
        );
        if (!savedId) throw new Error('User ID missing');
        setLocalDbId(savedId);

        const usersCollection = database.collections.get<any>('users');
        const user = await usersCollection.find(savedId);

        if (user.dailyCalories) setCalories(user.dailyCalories);

        // 🚨 FIXED: Automatically selects the diet they chose in Step 9!
        const matchedProfile =
          MACRO_PROFILES.find(p => p.id === user.dietType) || MACRO_PROFILES[0];
        setSelectedProfile(matchedProfile);
      } catch (error) {
        Logger.error('Failed to load user for result screen:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  // 2. Dynamic Math
  const proteinGrams = Math.round((calories * (selectedProfile.p / 100)) / 4);
  const carbGrams = Math.round((calories * (selectedProfile.c / 100)) / 4);
  const fatGrams = Math.round((calories * (selectedProfile.f / 100)) / 9);

  const adjustCalories = (amount: number) => {
    setCalories(prev => Math.max(1200, prev + amount));
  };

  const handleSaveAndSync = async () => {
    setIsSaving(true);
    try {
      const usersCollection = database.collections.get<any>('users');
      const user = await usersCollection.find(localDbId!);

      await database.write(async () => {
        await user.update((u: any) => {
          u.dailyCalories = calories;
          u.dailyProtein = proteinGrams;
          u.dailyCarbs = carbGrams;
          u.dailyFat = fatGrams;
          u.budgetSetupComplete = true; // 🚨 Added the setup boolean!
        });
      });

      await FirebaseService.syncUserToFirebase(user);
      await AsyncStorage.setItem('@user_id', localDbId);
      // await AsyncStorage.removeItem(ASYNC_ONBOARDING_USER_ID_KEY);
      await AsyncStorage.setItem('@budget_setup_complete', 'true');

      // 🚨 Trigger Success Alert instead of immediate navigation
      setSuccessVisible(true);
    } catch (error) {
      Logger.error('Failed to save final plan:', error);
      setErrorVisible(true);
    } finally {
      setIsSaving(false);
    }
  };

  const onConfirmSuccess = () => {
    setSuccessVisible(false);
    replace(ScreenNames.MainTabNavigator); // 🚨 Routes exactly to your HomeScreen
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text
          style={[
            styles.mainTitle,
            { color: theme.colors.text, fontFamily: theme.fonts?.black },
          ]}
        >
          Your Suggested Budget
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
          ]}
        >
          Your calorie and macro budget based on your weight goal.
        </Text>

        {/* CALORIE ADJUSTER */}
        <View
          style={[
            styles.calorieCard,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.inputBorder,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => adjustCalories(-50)}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.colors.background },
            ]}
          >
            <Minus color={theme.colors.text} size={wp('6%')} />
          </TouchableOpacity>

          <View style={styles.calorieTextContainer}>
            {/* 🚨 FIXED: Manual Edit TextInput! */}
            <TextInput
              value={String(calories)}
              onChangeText={val => {
                const num = parseInt(val.replace(/[^0-9]/g, ''), 10);
                setCalories(isNaN(num) ? 0 : num); // Temporarily allow 0 while typing
              }}
              onBlur={() => {
                if (calories < 1200) setCalories(1200); // Enforce safety floor when they stop typing
              }}
              keyboardType="number-pad"
              maxLength={5}
              style={[
                styles.calorieNumber,
                {
                  color: theme.colors.text,
                  fontFamily: theme.fonts?.bold,
                  padding: 0,
                },
              ]}
            />
            <Text
              style={[
                styles.calorieLabel,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.medium,
                },
              ]}
            >
              {' '}
              kcal
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => adjustCalories(50)}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.colors.background },
            ]}
          >
            <Plus color={theme.colors.text} size={wp('6%')} />
          </TouchableOpacity>
        </View>

        <View style={styles.dividerContainer}>
          <View
            style={[
              styles.dividerLine,
              { backgroundColor: theme.colors.inputBorder },
            ]}
          />
          <Text style={[styles.dividerText, { color: theme.colors.subText }]}>
            Macros
          </Text>
          <View
            style={[
              styles.dividerLine,
              { backgroundColor: theme.colors.inputBorder },
            ]}
          />
        </View>

        {/* CUSTOM DROPDOWN SELECTOR */}
        <View
          style={[
            styles.dropdownContainer,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.inputBorder,
            },
          ]}
        >
          <TouchableOpacity
            style={styles.dropdownHeader}
            activeOpacity={0.8}
            onPress={() => setDropdownOpen(!dropdownOpen)}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.dropdownTitle,
                  { color: theme.colors.text, fontFamily: theme.fonts?.bold },
                ]}
              >
                {selectedProfile.label}
              </Text>
              <Text
                style={[
                  styles.dropdownSub,
                  {
                    color: theme.colors.subText,
                    fontFamily: theme.fonts?.regular,
                  },
                ]}
              >
                {selectedProfile.sub}
              </Text>
            </View>
            <View
              style={[
                styles.dropdownIconBg,
                { backgroundColor: theme.colors.background },
              ]}
            >
              <ChevronDown color={theme.colors.text} size={wp('5%')} />
            </View>
          </TouchableOpacity>

          {dropdownOpen && (
            <View
              style={[
                styles.dropdownList,
                { borderTopColor: theme.colors.inputBorder },
              ]}
            >
              {MACRO_PROFILES.map((profile, index) => (
                <TouchableOpacity
                  key={profile.id}
                  style={[
                    styles.dropdownItem,
                    index !== MACRO_PROFILES.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.colors.inputBorder,
                    },
                  ]}
                  onPress={() => {
                    setSelectedProfile(profile);
                    setDropdownOpen(false);
                  }}
                >
                  {selectedProfile.id === profile.id ? (
                    <Check
                      color={theme.colors.text}
                      size={wp('5%')}
                      style={{ marginRight: wp('3%') }}
                    />
                  ) : (
                    <View style={{ width: wp('8%') }} />
                  )}
                  <Text
                    style={[
                      styles.dropdownItemText,
                      {
                        color: theme.colors.text,
                        fontFamily: theme.fonts?.medium,
                      },
                    ]}
                  >
                    {profile.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* MACRO CARDS */}
        <View style={styles.macroCardsContainer}>
          <MacroCard
            title="Protein"
            grams={proteinGrams}
            percent={selectedProfile.p}
            icon={<Dna color="#3b82f6" size={wp('6%')} />}
            theme={theme}
          />
          <MacroCard
            title="Carbohydrates"
            grams={carbGrams}
            percent={selectedProfile.c}
            icon={<Wheat color="#eab308" size={wp('6%')} />}
            theme={theme}
          />
          <MacroCard
            title="Fat"
            grams={fatGrams}
            percent={selectedProfile.f}
            icon={<Droplet color="#ef4444" size={wp('6%')} />}
            theme={theme}
          />
        </View>
      </ScrollView>

      {/* FOOTER BUTTON */}
      <View
        style={[styles.footer, { backgroundColor: theme.colors.background }]}
      >
        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: theme.colors.primary }]}
          onPress={handleSaveAndSync}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text
              style={[styles.saveBtnText, { fontFamily: theme.fonts?.bold }]}
            >
              Set my Budget
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* 🚨 THE SUCCESS ALERT */}
      <AppAlert
        visible={successVisible}
        onClose={() => {}}
        title="Budget Locked In!"
        message="Your personalized calorie and macro plan has been saved. Let's start tracking!"
        variant="success" // Or whatever variant makes it green/positive in your AppAlert component
        actions={[{ label: 'Go to Dashboard', onPress: onConfirmSuccess }]}
      />

      <AppAlert
        visible={errorVisible}
        onClose={() => setErrorVisible(false)}
        title="Sync Failed"
        message="We couldn't save your profile to the cloud. Please try again."
        variant="error"
        actions={[
          {
            label: 'OK',
            onPress: () => setErrorVisible(false),
            type: 'danger',
          },
        ]}
      />
    </View>
  );
};

// Sub-component for the Macro Cards
const MacroCard = ({ title, grams, percent, icon, theme }: any) => (
  <View
    style={[
      styles.macroCard,
      {
        backgroundColor: theme.colors.card,
        borderColor: theme.colors.inputBorder,
      },
    ]}
  >
    <View style={styles.macroCardLeft}>
      {icon}
      <View style={{ marginLeft: wp('3%') }}>
        <Text
          style={[
            styles.macroCardTitle,
            { color: theme.colors.text, fontFamily: theme.fonts?.bold },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.macroCardSub,
            { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
          ]}
        >
          {grams} grams
        </Text>
      </View>
    </View>
    <View style={styles.macroCardRight}>
      <Text
        style={[
          styles.macroPercent,
          { color: theme.colors.text, fontFamily: theme.fonts?.bold },
        ]}
      >
        {percent}
      </Text>
      <Text
        style={[
          styles.macroPercentSymbol,
          { color: theme.colors.subText, fontFamily: theme.fonts?.bold },
        ]}
      >
        {' '}
        %
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  scrollContent: {
    paddingHorizontal: wp('6%'),
    paddingTop: hp('6%'),
    paddingBottom: hp('15%'),
  },

  mainTitle: {
    fontSize: wp('7%'),
    textAlign: 'center',
    marginBottom: hp('1%'),
  },
  subtitle: {
    fontSize: wp('4%'),
    textAlign: 'center',
    marginBottom: hp('4%'),
    paddingHorizontal: wp('5%'),
  },

  calorieCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('4%'),
    borderRadius: hp('2%'),
    borderWidth: 1,
    marginBottom: hp('4%'),
  },
  iconBtn: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  calorieTextContainer: { flexDirection: 'row', alignItems: 'baseline' },
  calorieNumber: {
    fontSize: wp('8%'),
    minWidth: wp('20%'),
    textAlign: 'center',
  },
  calorieLabel: { fontSize: wp('4%') },

  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('4%'),
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: wp('4%'), fontSize: wp('3.5%') },

  dropdownContainer: {
    borderRadius: hp('2%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
    overflow: 'hidden',
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('5%'),
  },
  dropdownTitle: { fontSize: wp('4.5%'), marginBottom: hp('0.5%') },
  dropdownSub: { fontSize: wp('3.5%') },
  dropdownIconBg: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownList: { borderTopWidth: 1 },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('2%'),
    paddingHorizontal: wp('5%'),
  },
  dropdownItemText: { fontSize: wp('4.5%') },

  macroCardsContainer: { gap: hp('1.5%') },
  macroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('4.5%'),
    borderRadius: hp('2%'),
    borderWidth: 1,
  },
  macroCardLeft: { flexDirection: 'row', alignItems: 'center' },
  macroCardTitle: { fontSize: wp('4.2%'), marginBottom: hp('0.3%') },
  macroCardSub: { fontSize: wp('3.5%') },
  macroCardRight: { flexDirection: 'row', alignItems: 'baseline' },
  macroPercent: { fontSize: wp('6%') },
  macroPercentSymbol: { fontSize: wp('5%') },

  footer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingHorizontal: wp('6%'),
    paddingVertical: hp('3%'),
  },
  saveBtn: {
    height: hp('7%'),
    borderRadius: hp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: wp('4.5%') },
});

export default PlanResultScreen;
