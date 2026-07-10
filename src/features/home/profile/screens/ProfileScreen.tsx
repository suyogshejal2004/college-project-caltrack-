import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  Linking,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import {
  User, Flame, Droplets, Footprints, Scale,
  SlidersHorizontal, Bell, Palette, CreditCard,
  Shield, Link, BarChart3, HelpCircle, Star,
  LogOut, ChevronRight, Crown,
} from 'lucide-react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import auth from '@react-native-firebase/auth';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { database } from '../../../../database';
import { Q } from '@nozbe/watermelondb';
 import { Logger } from '../../../../utils/logger';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { bannerAdUnitId } from '../../../../services/AdService';
import AppAlert from '../../../../components/AppAlert';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';

interface MenuItem {
  key: string;
  labelKey: string;
  descKey: string;
  icon: React.ReactNode;
  screen?: string;
  color: string;
  isPro?: boolean;
  onPress?: () => void;
}

const getLocalizedGoal = (goal: string, t: any) => {
  if (!goal) return '';
  const g = goal.replace(/_/g, ' ').toLowerCase();
  if (g.includes('lose weight')) return t('Onboarding.goalLoseWeight', 'Lose Weight');
  if (g.includes('gain muscle')) return t('Onboarding.goalGainMuscle', 'Gain Muscle');
  if (g.includes('maintain weight')) return t('Onboarding.goalMaintainWeight', 'Maintain Weight');
  if (g.includes('lose fat')) return t('Onboarding.goalLoseFat', 'Lose Fat');
  if (g.includes('gain weight')) return t('Onboarding.goalGainWeight', 'Gain Weight');
  if (g.includes('boost energy')) return t('Onboarding.goalBoostEnergy', 'Boost Energy');
  if (g.includes('improve nutrition')) return t('Onboarding.goalImproveNutrition', 'Improve Nutrition');
  
  // Fallback to capitalizing words if no exact translation matches
  return g.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};

const ProfileScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [userName, setUserName] = useState('');
  const [userGoal, setUserGoal] = useState('');
  const [userWeight, setUserWeight] = useState('');
  const [userCalories, setUserCalories] = useState(0);
  const [isAdLoaded, setIsAdLoaded] = useState(false);
  const [userProfilePic, setUserProfilePic] = useState('');
  const [logoutAlertVisible, setLogoutAlertVisible] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const uid = auth().currentUser?.uid;
        if (!uid) return;
        const users = await database.collections
          .get<any>('users')
          .query(Q.where('firebase_uid', uid))
          .fetch();
        if (users.length > 0) {
          const u = users[0];
          setUserName(u.firstName || 'User');
          setUserProfilePic(u.profilePicture || '');
          // Parse goals JSON array or plain string
          try {
            const parsed = JSON.parse(u.goals || '[]');
            setUserGoal(Array.isArray(parsed) ? parsed[0]?.replace(/_/g, ' ') : parsed);
          } catch { setUserGoal(u.goals || ''); }
          // Weight with unit
          if (u.currentWeight) {
            setUserWeight(`${u.currentWeight} ${u.weightUnit || 'kg'}`);
          }
          setUserCalories(u.dailyCalories || 0);
        }
      } catch (e) {
        Logger.error(e);
      }
    };
    fetchUser();
  }, []);

  const handleLogout = async () => {
    setLogoutAlertVisible(true);
  };

  const confirmLogout = async () => {
    try {
      await auth().signOut();
      navigation.reset({ index: 0, routes: [{ name: ScreenNames.WelcomeScreen }] });
    } catch (e) {
      Logger.error(e);
    }
  };

  const TRACKERS: MenuItem[] = [
    { key: 'personalInfo', labelKey: 'Profile.personalInfo', descKey: 'Profile.personalInfoDesc', icon: <User color="#8b5cf6" size={wp('5%')} />, screen: ScreenNames.PersonalInfoScreen, color: '#8b5cf6' },
    { key: 'calorieCounter', labelKey: 'Profile.calorieCounter', descKey: 'Profile.calorieCounterDesc', icon: <Flame color="#f97316" size={wp('5%')} />, screen: ScreenNames.CalorieCounterScreen, color: '#f97316' },
    { key: 'waterTracker', labelKey: 'Profile.waterTracker', descKey: 'Profile.waterTrackerDesc', icon: <Droplets color="#3b82f6" size={wp('5%')} />, screen: ScreenNames.WaterSettingsScreen, color: '#3b82f6' },
    { key: 'stepCounter', labelKey: 'Profile.stepCounter', descKey: 'Profile.stepCounterDesc', icon: <Footprints color="#22c55e" size={wp('5%')} />, screen: ScreenNames.StepCounterScreen, color: '#22c55e' },
    { key: 'weightTracker', labelKey: 'Profile.weightTracker', descKey: 'Profile.weightTrackerDesc', icon: <Scale color="#ec4899" size={wp('5%')} />, screen: ScreenNames.WeightSettingsScreen, color: '#ec4899' },
  ];

  const PREFERENCES: MenuItem[] = [
    { key: 'preferences', labelKey: 'Profile.preferences', descKey: 'Profile.preferencesDesc', icon: <SlidersHorizontal color="#6366f1" size={wp('5%')} />, screen: ScreenNames.PreferencesScreen, color: '#6366f1' },
    { key: 'notifications', labelKey: 'Profile.notifications', descKey: 'Profile.notificationsDesc', icon: <Bell color="#f59e0b" size={wp('5%')} />, screen: ScreenNames.NotificationsScreen, color: '#f59e0b' },
    { key: 'appAppearance', labelKey: 'Profile.appAppearance', descKey: 'Profile.appAppearanceDesc', icon: <Palette color="#14b8a6" size={wp('5%')} />, screen: ScreenNames.AppAppearanceScreen, color: '#14b8a6' },
  ];

  const ACCOUNT_ITEMS: MenuItem[] = [
    { key: 'billing', labelKey: 'Profile.billingSubscriptions', descKey: 'Profile.billingSubscriptionsDesc', icon: <CreditCard color="#f43f5e" size={wp('5%')} />, screen: ScreenNames.BillingSubscriptionsScreen, color: '#f43f5e', isPro: true },
    { key: 'security', labelKey: 'Profile.accountSecurity', descKey: 'Profile.accountSecurityDesc', icon: <Shield color="#64748b" size={wp('5%')} />, screen: ScreenNames.AccountSecurityScreen, color: '#64748b' },
    { key: 'linked', labelKey: 'Profile.linkedAccounts', descKey: 'Profile.linkedAccountsDesc', icon: <Link color="#0ea5e9" size={wp('5%')} />, screen: ScreenNames.LinkedAccountsScreen, color: '#0ea5e9' },
  ];

  const MORE_ITEMS: MenuItem[] = [
    { key: 'data', labelKey: 'Profile.dataAnalytics', descKey: 'Profile.dataAnalyticsDesc', icon: <BarChart3 color="#a855f7" size={wp('5%')} />, screen: ScreenNames.DataAnalyticsScreen, color: '#a855f7' },
    { key: 'help', labelKey: 'Profile.helpSupport', descKey: 'Profile.helpSupportDesc', icon: <HelpCircle color="#10b981" size={wp('5%')} />, screen: ScreenNames.HelpSupportScreen, color: '#10b981' },
    { key: 'rate', labelKey: 'Profile.rateUs', descKey: 'Profile.rateUsDesc', icon: <Star color="#f59e0b" size={wp('5%')} />, color: '#f59e0b', onPress: () => Linking.openURL('https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack&pcampaignid=web_share') },
  ];

  const renderMenuItem = (item: MenuItem, isLast: boolean) => (
    <TouchableOpacity
      key={item.key}
      style={[styles.menuItem, !isLast && { borderBottomWidth: 1, borderBottomColor: theme.colors.inputBorder }]}
      onPress={() => {
        if (item.onPress) {
          item.onPress();
        } else if (item.screen) {
          navigation.navigate(item.screen);
        }
      }}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIcon, { backgroundColor: item.color + '18' }]}>
        {item.icon}
      </View>
      <View style={styles.menuText}>
        <View style={styles.menuTitleRow}>
          <Text style={[styles.menuLabel, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {t(item.labelKey)}
          </Text>
          {item.isPro && (
            <View style={[styles.proBadge, { backgroundColor: '#f59e0b' }]}>
              <Crown color="#fff" size={wp('2.5%')} />
              <Text style={styles.proText}>PRO</Text>
            </View>
          )}
        </View>
        <Text style={[styles.menuDesc, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]} numberOfLines={1}>
          {t(item.descKey)}
        </Text>
      </View>
      <ChevronRight color={theme.colors.subText} size={wp('4.5%')} />
    </TouchableOpacity>
  );

  const renderSection = (titleKey: string, items: MenuItem[]) => (
    <View style={styles.section} key={titleKey}>
      <Text style={[styles.sectionTitle, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
        {t(titleKey)}
      </Text>
      <View style={[styles.sectionCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
        {items.map((item, i) => renderMenuItem(item, i === items.length - 1))}
      </View>
    </View>
  );

  const initial = userName ? userName.charAt(0).toUpperCase() : '?';

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + hp('2%'), hp('10%')) }}
      >
        {/* HEADER */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('3%')), backgroundColor: theme.colors.card }]}>
          <Text style={[styles.screenTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('Profile.title')}
          </Text>

          {/* Avatar + Name */}
          <View style={styles.avatarRow}>
            {userProfilePic ? (
              <Image source={{ uri: userProfilePic }} style={[styles.avatar, { backgroundColor: theme.colors.primary }]} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
                <Text style={[styles.avatarInitial, { fontFamily: theme.fonts?.black }]}>{initial}</Text>
              </View>
            )}
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {userName || 'User'}
              </Text>
              {userGoal ? (
                <View style={[styles.goalBadge, { backgroundColor: theme.colors.primary + '20' }]}>
                  <Text style={[styles.goalText, { color: theme.colors.primary, fontFamily: theme.fonts?.medium }]}>
                    🎯 {getLocalizedGoal(userGoal, t)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Stats Row from DB */}
          {(userWeight || userCalories > 0) && (
            <View style={styles.statsRow}>
              {userWeight ? (
                <View style={[styles.statPill, { backgroundColor: theme.colors.background, borderColor: theme.colors.inputBorder }]}>
                  <Text style={{ fontSize: wp('3.5%') }}>⚖️</Text>
                  <Text style={[styles.statPillText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{userWeight}</Text>
                </View>
              ) : null}
              {userCalories > 0 ? (
                <View style={[styles.statPill, { backgroundColor: theme.colors.background, borderColor: theme.colors.inputBorder }]}>
                  <Text style={{ fontSize: wp('3.5%') }}>🔥</Text>
                  <Text style={[styles.statPillText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{userCalories} kcal</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* Upgrade Banner */}
          {!SubscriptionHelper.isPro() && (
            <TouchableOpacity
              style={[styles.upgradeBanner, { backgroundColor: theme.colors.primary }]}
              activeOpacity={0.85}
              onPress={() => navigation.navigate(ScreenNames.BillingSubscriptionsScreen)}
            >
              <View style={styles.upgradeBannerLeft}>
                <Crown color="#fff" size={wp('6%')} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.upgradeTitle, { fontFamily: theme.fonts?.black }]}>{t('Profile.upgradePlan')}</Text>
                  <Text style={[styles.upgradeSubtitle, { fontFamily: theme.fonts?.medium }]}>{t('Profile.upgradeSubtitle')}</Text>
                </View>
              </View>
              <ChevronRight color="#fff" size={wp('5%')} />
            </TouchableOpacity>
          )}
        </View>

        {/* {!SubscriptionHelper.isPro() && (
          <View style={{ alignItems: 'center', marginBottom: isAdLoaded ? hp('1%') : 0 }}>
            <BannerAd
              unitId={bannerAdUnitId}
              size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
              requestOptions={{ requestNonPersonalizedAdsOnly: true }}
              onAdLoaded={() => setIsAdLoaded(true)}
              onAdFailedToLoad={() => setIsAdLoaded(false)}
            />
          </View>
        )} */}

        {/* Menu Sections */}
        {renderSection('Profile.sectionTrackers', TRACKERS)}
        {renderSection('Profile.sectionPreferences', PREFERENCES)}
        {renderSection('Profile.sectionAccount', ACCOUNT_ITEMS)}
        {renderSection('Profile.sectionMore', MORE_ITEMS)}

        {/* Logout */}
        <View style={styles.section}>
          <View style={[styles.sectionCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
            <TouchableOpacity style={styles.menuItem} onPress={handleLogout} activeOpacity={0.7}>
              <View style={[styles.menuIcon, { backgroundColor: '#ef444420' }]}>
                <LogOut color="#ef4444" size={wp('5%')} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: '#ef4444', fontFamily: theme.fonts?.bold }]}>
                  {t('Profile.logout')}
                </Text>
              </View>
              <ChevronRight color="#ef444480" size={wp('4.5%')} />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.versionText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
          {t('Profile.version', { version: '1.0.0' })}
        </Text>
      </ScrollView>

      <AppAlert
        visible={logoutAlertVisible}
        title={t('Profile.logoutConfirmTitle')}
        message={t('Profile.logoutConfirmMessage')}
        actions={[
          { label: t('Profile.logoutConfirmNo'), onPress: () => setLogoutAlertVisible(false) },
          { label: t('Profile.logoutConfirmYes'), onPress: () => { setLogoutAlertVisible(false); confirmLogout(); }, type: 'danger' },
        ]}
        onClose={() => setLogoutAlertVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
    borderBottomLeftRadius: wp('6%'),
    borderBottomRightRadius: wp('6%'),
    marginBottom: hp('0.5%'),
  },
  screenTitle: {
    fontSize: wp('6.5%'),
    textAlign: 'center',
    marginBottom: hp('2.5%'),
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('4%'),
    marginBottom: hp('2%'),
  },
  avatar: {
    width: wp('18%'), height: wp('18%'),
    borderRadius: wp('9%'),
    alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { color: '#fff', fontSize: wp('9%') },
  userInfo: { flex: 1, gap: hp('0.8%') },
  userName: { fontSize: wp('5.5%') },
  goalBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.4%'),
    borderRadius: wp('3%'),
  },
  goalText: { fontSize: wp('3.2%') },

  statsRow: {
    flexDirection: 'row',
    gap: wp('3%'),
    marginBottom: hp('1.5%'),
    flexWrap: 'wrap',
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('2%'),
    paddingHorizontal: wp('3.5%'),
    paddingVertical: hp('0.8%'),
    borderRadius: wp('5%'),
    borderWidth: 1,
  },
  statPillText: { fontSize: wp('3.5%') },

  upgradeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.8%'),
    borderRadius: wp('4%'),
  },
  upgradeBannerLeft: {
    flexDirection: 'row', alignItems: 'center', gap: wp('3%'), flex: 1,
  },
  upgradeTitle: { color: '#fff', fontSize: wp('4%'), marginBottom: hp('0.2%') },
  upgradeSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: wp('3%') },

  bannerAd: { alignItems: 'center', marginVertical: hp('1%') },

  section: { paddingHorizontal: wp('5%'), marginBottom: hp('1.5%') },
  sectionTitle: {
    fontSize: wp('3.5%'),
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: hp('1%'),
    marginLeft: wp('1%'),
  },
  sectionCard: {
    borderRadius: wp('4%'),
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.8%'),
    paddingHorizontal: wp('4%'),
    gap: wp('3%'),
  },
  menuIcon: {
    width: wp('10%'), height: wp('10%'),
    borderRadius: wp('3%'),
    alignItems: 'center', justifyContent: 'center',
  },
  menuText: { flex: 1 },
  menuTitleRow: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), marginBottom: hp('0.3%') },
  menuLabel: { fontSize: wp('4%') },
  menuDesc: { fontSize: wp('3.2%') },
  proBadge: {
    flexDirection: 'row', alignItems: 'center', gap: wp('1%'),
    paddingHorizontal: wp('2%'), paddingVertical: hp('0.2%'),
    borderRadius: wp('2%'),
  },
  proText: { color: '#fff', fontSize: wp('2.5%'), fontFamily: 'Inter-Bold' },

  versionText: {
    textAlign: 'center',
    fontSize: wp('3.2%'),
    marginTop: hp('1%'),
    marginBottom: hp('2%'),
  },
});

export default ProfileScreen;
