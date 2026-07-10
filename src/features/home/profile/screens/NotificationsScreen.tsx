import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Switch, AppState, Linking, AppStateStatus, Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Bell, Utensils, CalendarDays, TicketPercent, ShieldAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { useAppTheme } from '../../../../theme/ThemeContext';
import AppAlert from '../../../../components/AppAlert';
import { notificationService } from '../../../../services/NotificationService';
import { useNotificationSettingsStore } from '../store/useNotificationSettingsStore';
import { Logger } from '../../../../utils/logger';

const NotificationsScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const C = theme.colors;

  const store = useNotificationSettingsStore();

  const [masterEnabled, setMasterEnabled] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ title: '', message: '', icon: 'warning' as any, variant: 'warning' as any, actions: [] as any[] });

  const showAlert = (title: string, message: string, variant: 'warning' | 'info' | 'error' | 'success' = 'warning', customActions?: any[]) => {
    setAlertConfig({ 
      title, 
      message, 
      icon: variant, 
      variant, 
      actions: customActions || [{ label: t('Profile.ok', 'OK'), onPress: () => setAlertVisible(false), type: 'primary' }]
    });
    setAlertVisible(true);
  };

  /**
   * Check REAL OS-level notification permission using Notifee.
   * messaging().hasPermission() only checks Firebase's internal state,
   * which can be stale/wrong on Android 13+ where POST_NOTIFICATIONS
   * is a separate runtime permission.
   */
  const checkOSPermission = async () => {
    try {
      const settings = await notifee.getNotificationSettings();
      const isEnabled =
        settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
      Logger.log(`[Notifications] OS permission check: ${settings.authorizationStatus} → enabled=${isEnabled}`);
      setMasterEnabled(isEnabled);
    } catch (e) {
      Logger.error('[Notifications] checkOSPermission error:', e);
      setMasterEnabled(false);
    }
  };

  useEffect(() => {
    checkOSPermission();

    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        checkOSPermission();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const handleMasterToggle = async (val: boolean) => {
    if (val) {
      try {
        // Request permission via Notifee (triggers real OS prompt on Android 13+)
        const settings = await notifee.requestPermission();
        const granted =
          settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
          settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;

        if (granted) {
          setMasterEnabled(true);
          // Also ensure FCM token is refreshed and saved to Firestore
          await notificationService.getFCMToken();
          Logger.log('[Notifications] Permission granted via Notifee.');
        } else {
          // User denied — offer to open Settings
          setMasterEnabled(false);
          showAlert(
            t('Profile.permissionRequired', 'Permission Required'),
            t('Profile.permissionRequiredDesc', 'Push notifications are disabled at the system level. Please open Settings to enable them.'),
            'warning',
            [
              { label: t('Profile.cancel', 'Cancel'), onPress: () => setAlertVisible(false), type: 'ghost' },
              { 
                label: t('Profile.openSettings', 'Open Settings'), 
                onPress: () => {
                  setAlertVisible(false);
                  Linking.openSettings();
                }, 
                type: 'primary' 
              }
            ]
          );
        }
      } catch (e) {
        Logger.error('[Notifications] handleMasterToggle error:', e);
        setMasterEnabled(false);
      }
    } else {
      // Cannot revoke OS permissions programmatically — direct user to Settings
      showAlert(
        t('Profile.disableNotifications', 'Disable Notifications'),
        t('Profile.disableNotificationsDesc', 'To completely turn off notifications, please disable them in your device settings.'),
        'info',
        [
          { label: t('Profile.cancel', 'Cancel'), onPress: () => setAlertVisible(false), type: 'ghost' },
          { 
            label: t('Profile.openSettings', 'Open Settings'), 
            onPress: () => {
              setAlertVisible(false);
              Linking.openSettings();
            }, 
            type: 'primary' 
          }
        ]
      );
    }
  };

  const renderSectionHeader = (title: string) => (
    <Text style={[styles.sectionHeader, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
      {title.toUpperCase()}
    </Text>
  );

  const renderRow = ({
    icon, title, subtitle, rightElement, onPress, noBorder
  }: any) => (
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: C.border || C.inputBorder, borderBottomWidth: noBorder ? 0 : 1 }]}
    >
      <View style={styles.rowLeft}>
        <View style={[styles.iconWrap, { backgroundColor: C.primary + '15' }]}>
          {icon}
        </View>
        <View style={styles.rowTextWrap}>
          <Text style={[styles.rowTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{title}</Text>
          {!!subtitle && <Text style={[styles.rowSubtitle, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{subtitle}</Text>}
        </View>
      </View>
      <View style={styles.rowRight}>
        {rightElement}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          <ChevronLeft size={wp('6%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('Profile.notifications', 'Notifications')}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        
        {/* MASTER SWITCH */}
        {renderSectionHeader(t('Profile.systemNotifications', 'SYSTEM NOTIFICATIONS'))}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          {renderRow({
            icon: <Bell size={wp('5%')} color={C.primary} />,
            title: t('Profile.allowPush', 'Allow Push Notifications'),
            subtitle: masterEnabled 
              ? t('Profile.pushEnabled', 'Notifications are enabled')
              : t('Profile.pushDisabled', 'Notifications are disabled'),
            noBorder: true,
            rightElement: <Switch value={masterEnabled} onValueChange={handleMasterToggle} trackColor={{ true: C.primary }} />
          })}
        </View>

        {!masterEnabled && (
          <View style={[styles.tipCard, { backgroundColor: '#EF444412', borderColor: '#EF444440', marginTop: hp('2%') }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('3%'), marginBottom: hp('0.5%') }}>
              <ShieldAlert size={wp('5%')} color="#EF4444" />
              <Text style={{ fontSize: wp('4%'), color: C.text, fontFamily: theme.fonts?.bold }}>Notifications Blocked</Text>
            </View>
            <Text style={{ fontSize: wp('3.5%'), color: C.subText, fontFamily: theme.fonts?.medium, lineHeight: wp('5%') }}>
              CalTrack cannot send you any reminders or summaries until you allow notifications in your device settings.
            </Text>
          </View>
        )}

        {/* APP PREFERENCES */}
        {renderSectionHeader(t('Profile.preferences', 'PREFERENCES'))}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder, opacity: masterEnabled ? 1 : 0.6 }]} pointerEvents={masterEnabled ? 'auto' : 'none'}>
          {renderRow({
            icon: <Utensils size={wp('5%')} color={C.primary} />,
            title: t('Profile.mealReminders', 'Meal Reminders'),
            subtitle: t('Profile.mealRemindersDesc', 'Get nudged to log your breakfast, lunch, and dinner'),
            rightElement: <Switch value={store.mealReminders} onValueChange={store.setMealReminders} trackColor={{ true: C.primary }} />
          })}
          
          {renderRow({
            icon: <CalendarDays size={wp('5%')} color={C.primary} />,
            title: t('Profile.dailySummaries', 'Daily Summaries'),
            subtitle: t('Profile.dailySummariesDesc', 'A quick wrap-up of your calories and macros at night'),
            rightElement: <Switch value={store.dailySummaries} onValueChange={store.setDailySummaries} trackColor={{ true: C.primary }} />
          })}

          {renderRow({
            icon: <TicketPercent size={wp('5%')} color={C.primary} />,
            title: t('Profile.promotionalOffers', 'Promotional Offers'),
            subtitle: t('Profile.promotionalOffersDesc', 'Hear about Pro discounts and new AI features'),
            noBorder: true,
            rightElement: <Switch value={store.promotionalOffers} onValueChange={store.setPromotionalOffers} trackColor={{ true: C.primary }} />
          })}
        </View>

        <View style={{ height: hp('5%') }} />
      </ScrollView>

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        icon={alertConfig.icon}
        variant={alertConfig.variant}
        actions={alertConfig.actions}
        cancelable={true}
      />

    </View>
  );
};

export default NotificationsScreen;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('5%'), paddingBottom: hp('1.5%') },
  backBtn: { width: wp('10%'), height: wp('10%'), borderRadius: wp('5%'), alignItems: 'center', justifyContent: 'center', borderWidth: 1, opacity: 0.9 },
  headerTitle: { fontSize: wp('5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingTop: hp('1%') },
  
  sectionHeader: { fontSize: wp('3.2%'), marginLeft: wp('2%'), marginBottom: hp('1%'), marginTop: hp('2%') },
  card: { borderRadius: wp('4%'), borderWidth: 1, overflow: 'hidden' },
  
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: hp('2.5%'), paddingHorizontal: wp('4%') },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconWrap: { width: wp('10%'), height: wp('10%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center', marginRight: wp('4%') },
  rowTextWrap: { flex: 1, justifyContent: 'center' },
  rowTitle: { fontSize: wp('4.2%'), marginBottom: 2 },
  rowSubtitle: { fontSize: wp('3.2%'), paddingRight: wp('4%'), lineHeight: wp('4.5%') },
  rowRight: { paddingLeft: wp('2%') },

  tipCard: { borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%') },
});
