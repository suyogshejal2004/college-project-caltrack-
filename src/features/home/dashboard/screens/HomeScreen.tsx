import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Pressable,
  Image,
  Alert,
  RefreshControl,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  Bell,
  Flame,
  Plus,
  Apple,
  Activity,
  ChevronRight,
  X,
  Droplets,
  Scale,
  Footprints,
  Sparkles,
  Smartphone,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getPersonalInfo } from '../../profile/services/personalInfoService';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore } from '../../../food/store/foodStore';
import { bannerAdUnitId } from '../../../../services/AdService';
import { HeroWidget } from '../components/HeroWidget';
import { DailyMacros } from '../components/DailyMacros';
import { MealLog, Meal } from '../components/MealLog';
import { database } from '../../../../database';
import { useDashboardData } from '../hooks/useDashboardData';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import { WeekCalendar } from '../components/WeekCalendar';
import { getLocalDateString } from '../../../../utils/dateUtils';
import RemoteConfigService from '../../../../services/RemoteConfigService';
import { contributorService } from '../../../../services/ContributorService';
import LinearGradient from 'react-native-linear-gradient';
import { StreakModal } from '../components/StreakModal';

const HomeScreen = () => {
  const { theme } = useAppTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets(); // 🚨 Perfect Safe Area Handling

const getToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

const [selectedDate, setSelectedDate] = useState(getToday());
const selectedDateStr = getLocalDateString(selectedDate);

  const dashboardData = useDashboardData(selectedDateStr);
  const navigation = useNavigation<any>();

  const [userName, setUserName] = useState('');
  const [profilePicture, setProfilePicture] = useState('');

  useFocusEffect(
    useCallback(() => {
      const loadProfile = async () => {
        const info = await getPersonalInfo();
        if (info) {
          setUserName(info.firstName || 'User');
          setProfilePicture(info.profilePicture || '');
        }
      };
      loadProfile();
    }, [])
  );

  const [isFoodModalVisible, setFoodModalVisible] = useState(false);
  const [isStreakModalVisible, setStreakModalVisible] = useState(false);
  const [aiCredits, setAiCredits] = useState(0);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [isAdLoaded, setIsAdLoaded] = useState(false);
  const [showShakeBanner, setShowShakeBanner] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // WatermelonDB is reactive, so we just give a small delay for UX 
    // or trigger a re-fetch of the selected date.
    setSelectedDate(new Date(selectedDate)); 
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, [selectedDate]);

  useEffect(() => {
    const checkBannerState = async () => {
      const isHidden = await AsyncStorage.getItem('hideShakeBanner');
      if (isHidden === 'true') {
        setShowShakeBanner(false);
      }
    };
    checkBannerState();
  }, []);

  const dismissBannerForever = async () => {
    setShowShakeBanner(false);
    await AsyncStorage.setItem('hideShakeBanner', 'true');
  };

  const remindMeLater = () => {
    setShowShakeBanner(false);
  };

  const handleDismissPress = () => {
    Alert.alert(
      t('Home.hideBannerTitle', 'Hide Announcement'),
      t('Home.hideBannerDesc', 'Would you like us to remind you later, or hide this permanently?'),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        { text: t('Home.remindLater', 'Remind Me Later'), onPress: remindMeLater },
        { text: t('Home.dontShowAgain', "Don't Show Again"), style: 'destructive', onPress: dismissBannerForever }
      ]
    );
  };

  useFocusEffect(
    useCallback(() => {
      const fetchAiData = async () => {
        try {
          await RemoteConfigService.initialize();
          setAiEnabled(RemoteConfigService.isAiScanEnabled());
          
          const credits = await contributorService.getAiCredits();
          setAiCredits(credits);
        } catch (e) {
          console.error('Failed to fetch AI credit balance', e);
        }
      };
      fetchAiData();
    }, [])
  );

  const remaining = dashboardData.targetCalories - dashboardData.caloriesEaten;
  const fillPercentage = dashboardData.targetCalories > 0 ? (dashboardData.caloriesEaten / dashboardData.targetCalories) * 100 : 0;

  const handleMealSelect = (mealNameKey: string) => {
    setFoodModalVisible(false);
    const meal = dashboardData.meals.find(m => m.nameKey === mealNameKey);
    navigation.navigate('AddFoodScreen', { mealName: meal?.name || 'Snacks', selectedDateStr });
  };

const today = new Date();
today.setHours(0, 0, 0, 0);

const isToday =
  selectedDate.getTime() === today.getTime();  const dateFormatted = new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' }).format(selectedDate);
  const displayDateStr = isToday ? `Today, ${dateFormatted}` : dateFormatted;
// const checkFoods = async () => {

//   const foodsCollection = database.get('foods');

//   const allFoods = await foodsCollection.query().fetch();

//   console.log('🍔 TOTAL FOODS:', allFoods.length);

//   console.log('🍚 FIRST FOOD:', allFoods[1]);

// };
// useEffect(() => {
//   checkFoods();
// }, []); // Check every second to see if foods have been synced
  return (
    // 🚨 Swapped SafeAreaView for a standard View to prevent Android notch bugs
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      {/* 🚀 PROPER SAFE AREA HEADER */}
      <View
        style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}
      >
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Profile')}
            style={[
              styles.avatarPlaceholder,
              { backgroundColor: theme.colors.primary + '20', overflow: 'hidden' },
            ]}
          >
            {profilePicture ? (
              <Image source={{ uri: profilePicture }} style={{ width: '100%', height: '100%', borderRadius: 999 }} />
            ) : (
              <Text style={{ fontSize: wp('6%') }}>😎</Text>
            )}
          </TouchableOpacity>
          <View>
            <Text
              style={[
                styles.dateText,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.medium,
                },
              ]}
            >
              {displayDateStr}
            </Text>
            <Text
              style={[
                styles.greetingText,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              {t('Home.greeting', { name: userName || 'User' })}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={[
              styles.streakBadge, 
              { backgroundColor: dashboardData.streak > 0 ? '#f9731615' : theme.colors.card }
            ]}
            onPress={() => setStreakModalVisible(true)}
          >
            <Flame color={dashboardData.streak > 0 ? '#f97316' : theme.colors.subText} size={wp('5%')} />
            <Text
              style={[
                styles.streakText,
                { color: dashboardData.streak > 0 ? '#f97316' : theme.colors.text, fontFamily: theme.fonts?.bold },
              ]}
            >
              {dashboardData.streak}
            </Text>
          </TouchableOpacity>
          {/* <TouchableOpacity
            onPress={() => navigation.navigate(ScreenNames.NotificationInboxScreen)}
            style={[
              styles.iconButton,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.inputBorder,
              },
            ]}
          >
            <Bell color={theme.colors.text} size={wp('5.5%')} />
            <View style={styles.notificationDot} />
          </TouchableOpacity> */}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        <WeekCalendar selectedDate={selectedDate} onDateSelect={setSelectedDate} />

        {/* NEW FEATURE HIGHLIGHT */}
        {showShakeBanner && (
        <View style={[styles.shakeAnnouncement, { backgroundColor: theme.colors.card, borderColor: theme.colors.primary + '50' }]}>
           <LinearGradient colors={[theme.colors.primary + '20', theme.colors.background]} style={styles.shakeGradient} />
           
           {/* Dismiss Button */}
           <TouchableOpacity 
             style={styles.shakeDismissBtn}
             onPress={handleDismissPress}
             hitSlop={{top: 15, bottom: 15, left: 15, right: 15}}
           >
             <X color={theme.colors.subText} size={wp('4%')} />
           </TouchableOpacity>

           <TouchableOpacity 
             style={styles.shakeContent}
             onPress={() => navigation.navigate(ScreenNames.ContributorHubScreen)}
             activeOpacity={0.8}
           >
             <Smartphone color={theme.colors.primary} size={wp('6%')} />
             <View style={{ flex: 1, marginLeft: wp('3%') }}>
               <Text style={[styles.shakeTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{t('Home.shakeAnnounceTitle', 'Help us improve!')}</Text>
               <Text style={[styles.shakeDesc, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>{t('Home.shakeAnnounceDesc', 'Shake your phone anywhere to report a bug & earn AI Credits.')}</Text>
             </View>
             <ChevronRight color={theme.colors.subText} size={wp('5%')} />
           </TouchableOpacity>
        </View>
        )}

        <HeroWidget
          remaining={remaining}
          fillPercentage={fillPercentage}
          caloriesEaten={dashboardData.caloriesEaten}
          caloriesBurned={dashboardData.caloriesBurned}
          targetCalories={dashboardData.targetCalories}
          onEditGoal={() => navigation.navigate(ScreenNames.CalorieCounterScreen)}
          onCirclePress={() => navigation.navigate(ScreenNames.DailyMacrosDetailScreen, { selectedDateStr })}
        />

        {/* 📢 AD BANNER */}
        {!SubscriptionHelper.isPro() && (
          <View style={{ alignItems: 'center', marginBottom: isAdLoaded ? hp('3%') : 0 }}>
            <BannerAd
              unitId={bannerAdUnitId}
              size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
              requestOptions={{ requestNonPersonalizedAdsOnly: true }}
              onAdLoaded={() => setIsAdLoaded(true)}
              onAdFailedToLoad={() => setIsAdLoaded(false)}
            />
          </View>
        )}

        {/* 🚨 QUICK ACTIONS (Now triggers Modal!) */}
        <View style={styles.quickActionRow}>
          <TouchableOpacity
            style={[styles.quickBtn, { backgroundColor: theme.colors.primary }]}
            onPress={() => setFoodModalVisible(true)}
          >
            <Apple color="#FFF" size={wp('5%')} />
            <Text
              style={[styles.quickBtnText, { fontFamily: theme.fonts?.bold }]}
            >
              {t('Home.logFood')}
            </Text>
            <Plus
              color="#FFF"
              size={wp('4.5%')}
              style={{ position: 'absolute', right: wp('3%') }}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickBtn, { backgroundColor: theme.colors.primary }]}
            onPress={() => navigation.navigate(ScreenNames.AddActivityScreen, { selectedDateStr })}
          >
          <Flame color="#FFF" size={wp('5%')} />
            <Text
              style={[styles.quickBtnText, { fontFamily: theme.fonts?.bold }]}
            >
              {t('Home.logActivity')}
            </Text>
            <Plus
              color="#FFF"
              size={wp('4.5%')}
              style={{ position: 'absolute', right: wp('3%') }}
            />
          </TouchableOpacity>
        </View>

        {/* 🤖 AI LIMIT WIDGET FOR FREE USERS */}
        {!SubscriptionHelper.isPro() && aiEnabled && (
          <LinearGradient
            colors={theme.colors.background === '#030712' ? ['#1e1b4b', '#312e81'] : [theme.colors.primary + '10', theme.colors.primary + '30']}
            style={styles.aiWidgetContainer}
          >
            <View style={styles.aiWidgetHeader}>
              <View style={styles.aiWidgetIcon}>
                <Sparkles color={theme.colors.primary} size={wp('5%')} />
              </View>
              <View style={styles.aiWidgetTextContainer}>
                <Text style={[styles.aiWidgetTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                  {aiCredits} {t('Home.scansRemaining', 'AI Credits Remaining')}
                </Text>
                <Text style={[styles.aiWidgetSub, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                  {t('Home.aiScansDesc', 'Unlock unlimited AI food scanning with CalTrack Pro.')}
                </Text>
              </View>
            </View>
            <TouchableOpacity 
              style={[styles.aiWidgetBtn, { backgroundColor: theme.colors.primary }]}
              onPress={() => navigation.navigate(ScreenNames.BillingSubscriptionsScreen)}
            >
              <Text style={[styles.aiWidgetBtnText, { fontFamily: theme.fonts?.bold }]}>
                {t('Home.updateNow', 'Update Now')}
              </Text>
            </TouchableOpacity>
          </LinearGradient>
        )}

        {/* 🚨 SECONDARY QUICK ACTIONS */}
        <View style={styles.secondaryActionRow}>
          <TouchableOpacity 
            style={[styles.secQuickBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.WaterTrackerScreen)}
          >
            <View style={[styles.sqIconWrapper, { backgroundColor: '#3B82F6' + '20' }]}>
              <Droplets color="#3B82F6" size={wp('4.5%')} />
            </View>
            <Text style={[styles.sqBtnText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>Water</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.secQuickBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.WeightTrackerScreen)}
          >
            <View style={[styles.sqIconWrapper, { backgroundColor: theme.colors.primary + '20' }]}>
              <Scale color={theme.colors.primary} size={wp('4.5%')} />
            </View>
            <Text style={[styles.sqBtnText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>Weight</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.secQuickBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.StepCounterScreen)}
          >
            <View style={[styles.sqIconWrapper, { backgroundColor: '#F59E0B' + '20' }]}>
              <Footprints color="#F59E0B" size={wp('4.5%')} />
            </View>
            <Text style={[styles.sqBtnText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>Steps</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.secQuickBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
            activeOpacity={0.7}
            onPress={() => navigation.navigate(ScreenNames.ActivityHistoryScreen, { selectedDateStr })}
          >
            <View style={[styles.sqIconWrapper, { backgroundColor: '#10b981' + '20' }]}>
              <Activity color="#10b981" size={wp('4.5%')} />
            </View>
            <Text style={[styles.sqBtnText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>Activity</Text>
          </TouchableOpacity>
        </View>

        {/* 📊 MACROS GRID */}
        <DailyMacros macros={dashboardData.macros} />

        {/* 🍱 MEAL LOG */}
        <MealLog meals={dashboardData.meals} />
      </ScrollView>

      {/* 🚨 THE BOTTOM SHEET MODAL FOR SELECTING MEALS */}
      <Modal visible={isFoodModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          {/* Pressable background to dismiss modal */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setFoodModalVisible(false)}
          />

          <View
            style={[
              styles.modalContent,
              {
                backgroundColor: theme.colors.background,
                paddingBottom: Math.max(insets.bottom, hp('4%')),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text
                style={[
                  styles.modalTitle,
                  { color: theme.colors.text, fontFamily: theme.fonts?.black },
                ]}
              >
                {t('Home.logFoodModalTitle')}
              </Text>
              <TouchableOpacity
                onPress={() => setFoodModalVisible(false)}
                style={[
                  styles.closeModalBtn,
                  { backgroundColor: theme.colors.card },
                ]}
              >
                <X color={theme.colors.text} size={wp('5.5%')} />
              </TouchableOpacity>
            </View>
            <Text
              style={[
                styles.modalSubtitle,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.medium,
                },
              ]}
            >
              {t('Home.logMealPrompt')}
            </Text>

            <View style={styles.modalOptionsContainer}>
              {dashboardData.meals.map(meal => (
                <TouchableOpacity
                  key={`modal-${meal.id}`}
                  activeOpacity={0.7}
                  style={[
                    styles.modalOptionCard,
                    {
                      backgroundColor: theme.colors.card,
                      borderColor: theme.colors.inputBorder,
                    },
                  ]}
                  onPress={() => handleMealSelect(meal.nameKey)}
                >
                  <Text style={{ fontSize: wp('7%'), marginRight: wp('4%') }}>
                    {meal.emoji}
                  </Text>
                  <Text
                    style={[
                      styles.modalOptionText,
                      {
                        color: theme.colors.text,
                        fontFamily: theme.fonts?.bold,
                      },
                    ]}
                  >
                    {t(`Home.${meal.nameKey}`)}
                  </Text>
                  <ChevronRight
                    color={theme.colors.subText}
                    size={wp('5%')}
                    style={{ marginLeft: 'auto' }}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <StreakModal 
        visible={isStreakModalVisible}
        onClose={() => setStreakModalVisible(false)}
        currentStreak={dashboardData.streak}
        longestStreak={dashboardData.longestStreak}
        last7Days={dashboardData.last7Days}
      />
    </View>
  );
};

// --- STYLES ---
const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: wp('5%'), paddingBottom: hp('4%') }, // Removed bottom padding overlap with tab bar, tab navigator handles it

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: wp('5%'),
    marginBottom: hp('3%'),
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  avatarPlaceholder: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: { fontSize: wp('3.5%'), marginBottom: hp('0.2%') },
  greetingText: { fontSize: wp('6%') },

  headerRight: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9731615',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.8%'),
    borderRadius: wp('4%'),
    gap: wp('1%'),
  },
  streakText: { fontSize: wp('4%') },
  iconButton: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    backgroundColor: '#ef4444',
    borderRadius: 4,
  },

  // Quick Actions
  quickActionRow: {
    flexDirection: 'row',
    gap: wp('3%'),
    marginBottom: hp('1.5%'),
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    height: hp('6.5%'),
    borderRadius: hp('2%'),
  },
  quickBtnText: { color: '#FFF', fontSize: wp('4%'), marginLeft: wp('2%') },

  aiWidgetContainer: {
    borderRadius: wp('4%'),
    padding: wp('4%'),
    marginBottom: hp('3%'),
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  aiWidgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('1.5%'),
  },
  aiWidgetIcon: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  aiWidgetTextContainer: { flex: 1 },
  aiWidgetTitle: { fontSize: wp('4%'), marginBottom: hp('0.3%') },
  aiWidgetSub: { fontSize: wp('3%'), lineHeight: hp('2%') },
  aiWidgetBtn: {
    paddingVertical: hp('1.2%'),
    borderRadius: wp('2%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiWidgetBtnText: { color: '#FFF', fontSize: wp('3.5%') },

  secondaryActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: wp('3%'),
    marginBottom: hp('4%'),
  },
  secQuickBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('1.5%'),
    borderRadius: hp('1.5%'),
    borderWidth: 1,
  },
  sqIconWrapper: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('2%'),
  },
  sqBtnText: {
    fontSize: wp('3.2%'),
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    paddingHorizontal: wp('6%'),
    paddingTop: hp('3%'),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('1%'),
  },
  modalTitle: { fontSize: wp('6%') },
  closeModalBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('4.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubtitle: { fontSize: wp('4%'), marginBottom: hp('3%') },
  modalOptionsContainer: { gap: hp('1.5%') },
  modalOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderRadius: hp('2%'),
    borderWidth: 1,
  },
  modalOptionText: { fontSize: wp('4.5%') },
  waterUnit: {
    fontSize: wp('3.5%'),
    marginLeft: 2,
    opacity: 0.8,
  },
  shakeAnnouncement: {
    marginHorizontal: wp('5%'),
    marginBottom: hp('2%'),
    marginTop: hp('1%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    overflow: 'hidden',
  },
  shakeGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  shakeDismissBtn: {
    position: 'absolute',
    top: wp('2%'),
    right: wp('3%'),
    zIndex: 10,
    padding: wp('1%'),
  },
  shakeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    paddingTop: wp('5%'),
    paddingRight: wp('8%'),
  },
  shakeTitle: {
    fontSize: wp('4%'),
    marginBottom: hp('0.3%'),
  },
  shakeDesc: {
    fontSize: wp('3%'),
    lineHeight: wp('4.2%'),
  },
});

export default HomeScreen;