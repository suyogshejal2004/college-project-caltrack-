import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Switch,
  Platform,
  Linking,
  ActivityIndicator,
  AppState,
  AppStateStatus,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import {
  initialize,
  requestPermission,
  getGrantedPermissions,
  openHealthConnectSettings,
  getSdkStatus,
} from 'react-native-health-connect';

import { useAppTheme } from '../../../theme/ThemeContext';
import { Logger } from '../../../utils/logger';
import AppAlert, { AlertVariant } from '../../../components/AppAlert';

interface Step1Props {
  data: { first_name: string; sync_health: boolean };
  updateData: (key: string, value: any) => void;
}

const REQUIRED_PERMISSIONS = [
  'Steps',
  'ActiveCaloriesBurned',
  'TotalCaloriesBurned',
] as const;
// ─── HELPER: Check if Health Connect is installed ───
const isHealthConnectInstalled = async (): Promise<boolean> => {
  try {
    const status = await getSdkStatus();
    // status 1 = SDK_UNAVAILABLE, 2 = SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED, 3 = SDK_AVAILABLE
    // On Android 14+, Health Connect is built-in (status 3 without needing the separate app)
    return status === 3;
  } catch {
    return false;
  }
};

// ─── HELPER: Check if all required permissions are granted ───
const checkAllPermissionsGranted = async (): Promise<boolean> => {
  try {
    const granted = await getGrantedPermissions();
    if (!granted || granted.length === 0) return false;
    return REQUIRED_PERMISSIONS.every(type =>
      granted.some(p => p.recordType === type && p.accessType === 'read'),
    );
  } catch {
    return false;
  }
};

const Step1Name: React.FC<Step1Props> = ({ data, updateData }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const [isConnecting, setIsConnecting] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    variant: 'warning' as AlertVariant,
    actions: [] as any[],
  });

  // Track whether we're WAITING for the user to return from the permission dialog
  // This is the KEY fix — requestPermission() on newer versions shows a system UI
  // and returns immediately (before user responds). We must re-check on app foreground.
  const isWaitingForPermissionResult = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const showAlert = (
    title: string,
    message: string,
    actions: any[],
    variant: AlertVariant = 'warning',
  ) => {
    setAlertConfig({ title, message, variant, actions });
    setAlertVisible(true);
  };

  const forceToggleOff = () => {
    updateData('sync_health', false);
    setAlertVisible(false);
  };

  // ─── Open your app's specific Health Connect page ───
  // This is what makes your app NAME appear in Health Connect settings
  const openAppHealthConnectSettings = async () => {
    forceToggleOff();
    try {
      // This deep-links directly to YOUR app's permission page in Health Connect
      const opened = await Linking.openURL(
        'healthconnect://androidx.health.ACTION_MANAGE_HEALTH_PERMISSIONS?packageName=com.yourcaltrackapp',
        // ↑ Replace with your actual package name from build.gradle (e.g., com.myapp)
      ).catch(() => null);

      if (!opened) {
        // Fallback to general Health Connect settings
        await openHealthConnectSettings();
      }
    } catch {
      await openHealthConnectSettings();
    }
  };

  // ─── SILENT BACKGROUND VERIFIER ───
  // Called on app foreground to sync real state with our toggle
  const silentlyVerifyPermissions = async () => {
    if (Platform.OS !== 'android' || Platform.Version < 26) return;

    try {
      const installed = await isHealthConnectInstalled();
      if (!installed) {
        if (data.sync_health) updateData('sync_health', false);
        return;
      }

      await initialize();
      const hasAll = await checkAllPermissionsGranted();

      // If we were waiting for permission result from system dialog
      if (isWaitingForPermissionResult.current) {
        isWaitingForPermissionResult.current = false;
        setIsConnecting(false);

        if (hasAll) {
          updateData('sync_health', true);
          showAlert(
            '🎉 Connected Successfully!',
            'Health Connect is now syncing your fitness data. Make sure a data source like Google Fit or Samsung Health is configured in Health Connect.',
            [
              {
                label: 'Got it!',
                type: 'primary',
                onPress: () => setAlertVisible(false),
              },
            ],
            'success',
          );
        } else {
          updateData('sync_health', false);
          showAlert(
            t('Onboarding.healthDeniedTitle'),
            t('Onboarding.healthDeniedDesc'),
            [
              { label: 'Cancel', onPress: forceToggleOff },
              {
                label: 'Open Settings',
                type: 'primary',
                onPress: openAppHealthConnectSettings,
              },
            ],
            'warning',
          );
        }
        return;
      }

      // Otherwise just sync state silently
      if (data.sync_health && !hasAll) {
        updateData('sync_health', false);
      } else if (!data.sync_health && hasAll) {
        // User granted from settings while app was in background — auto-enable
        updateData('sync_health', true);
      }
    } catch (error) {
      Logger.error('Silent Health Connect verification failed:', error);
      isWaitingForPermissionResult.current = false;
      setIsConnecting(false);
      if (data.sync_health) updateData('sync_health', false);
    }
  };

  // ─── APP STATE LISTENER ───
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Check on mount
    silentlyVerifyPermissions();

    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        const prevState = appStateRef.current;
        appStateRef.current = nextState;

        // App came back to foreground (from background or inactive)
        if (
          (prevState === 'background' || prevState === 'inactive') &&
          nextState === 'active'
        ) {
          Logger.log(
            'App returned to foreground. Re-verifying Health Connect...',
          );
          silentlyVerifyPermissions();
        }
      },
    );

    return () => subscription.remove();
  }, [data.sync_health]); // Re-register when sync_health changes so closure has latest value

  // ─── MAIN TOGGLE HANDLER ───
  const handleHealthConnectToggle = async (newValue: boolean) => {
    if (Platform.OS !== 'android') return;
    if (isConnecting) return;

    if (newValue === false) {
      updateData('sync_health', false);
      return;
    }

    // ─── User turned toggle ON ───

    if (Platform.Version < 26) {
      showAlert(
        'Unsupported Device',
        'Health Connect requires Android 8.0 (API 26) or newer.',
        [{ label: 'OK', onPress: forceToggleOff, type: 'danger' }],
        'error',
      );
      return;
    }

    setIsConnecting(true);
    // DO NOT optimistically set sync_health = true here. Wait for real confirmation.

    try {
      // Step 1: Check if installed
      Logger.log('Checking Health Connect installation...');
      const installed = await isHealthConnectInstalled();

      if (!installed) {
        setIsConnecting(false);
        showAlert(
          t('Onboarding.healthInstallTitle'),
          t('Onboarding.healthInstallDesc'),
          [
            { label: 'Cancel', onPress: forceToggleOff },
            {
              label: t('Onboarding.install'),
              type: 'primary',
              onPress: () => {
                forceToggleOff();
                Linking.openURL(
                  'market://details?id=com.google.android.apps.healthdata',
                ).catch(() =>
                  Linking.openURL(
                    'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata',
                  ),
                );
              },
            },
          ],
          'warning',
        );
        return;
      }

      // Step 2: Initialize SDK
      Logger.log('Initializing Health Connect SDK...');
      await initialize();

      // Step 3: Check if already granted (user may have granted before)
      const alreadyGranted = await checkAllPermissionsGranted();
      if (alreadyGranted) {
        Logger.log('Permissions already granted!');
        setIsConnecting(false);
        updateData('sync_health', true);
        showAlert(
          '✅ Already Connected',
          'Health Connect is already syncing your fitness data.',
          [
            {
              label: 'Got it!',
              type: 'primary',
              onPress: () => setAlertVisible(false),
            },
          ],
          'success',
        );
        return;
      }

      // Step 4: Request permissions
      // ⚠️ KEY INSIGHT: On Android 13+ / Health Connect v2+, requestPermission()
      // launches a SYSTEM UI overlay and returns immediately with an empty array.
      // The actual result only comes AFTER the user responds and the app returns
      // to foreground. That's why we set isWaitingForPermissionResult = true.
      Logger.log('Requesting Health Connect permissions...');
      isWaitingForPermissionResult.current = true;

      await requestPermission(
        REQUIRED_PERMISSIONS.map(type => ({
          accessType: 'read' as const,
          recordType: type,
        })),
      );

      // ⚠️ DO NOT check permissions here — the dialog is still showing.
      // The AppState listener will handle the result when user returns.
      Logger.log('Permission dialog shown. Waiting for user response...');
    } catch (error: any) {
      Logger.error('Health Connect initialization failed:', error);
      isWaitingForPermissionResult.current = false;
      setIsConnecting(false);
      updateData('sync_health', false);

      showAlert(
        'Connection Failed',
        'Could not connect to Health Connect. Please try again or check that Health Connect is up to date.',
        [
          { label: 'Cancel', onPress: forceToggleOff },
          {
            label: 'Open Settings',
            type: 'primary',
            onPress: openAppHealthConnectSettings,
          },
        ],
        'error',
      );
    }
    // Note: setIsConnecting(false) is handled in silentlyVerifyPermissions after foreground
  };

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontFamily: theme.fonts?.black },
        ]}
      >
        {t('Onboarding.step1Title')}
        <Text style={{ color: theme.colors.primary }}>
          {t('Onboarding.step1Highlight')}
        </Text>
        ?
      </Text>

      <TextInput
        style={[
          styles.nameInput,
          {
            backgroundColor: theme.colors.inputBackground,
            color: theme.colors.text,
            fontFamily: theme.fonts?.bold,
          },
        ]}
        placeholder={t('Onboarding.namePlaceholder')}
        placeholderTextColor={theme.colors.subText}
        value={data.first_name}
        onChangeText={text => updateData('first_name', text)}
        autoFocus
        textAlign="center"
      />

      {Platform.OS === 'android' && (
        <View
          style={[
            styles.healthConnectCard,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.inputBorder,
            },
          ]}
        >
          <View style={styles.healthTextContainer}>
            <Text
              style={[
                styles.healthTitle,
                { color: theme.colors.text, fontFamily: theme.fonts?.bold },
              ]}
            >
              {t('Onboarding.healthConnectTitle')}
            </Text>
            <Text
              style={[
                styles.healthDesc,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              {t('Onboarding.healthConnectDesc')}
            </Text>
          </View>

          {isConnecting ? (
            <ActivityIndicator color={theme.colors.primary} size="small" />
          ) : (
            <Switch
              value={data.sync_health}
              onValueChange={handleHealthConnectToggle}
              disabled={isConnecting}
              trackColor={{
                false: theme.colors.inputBorder,
                true: theme.colors.primary,
              }}
              thumbColor="#FFFFFF"
            />
          )}
        </View>
      )}

      <AppAlert
        visible={alertVisible}
        onClose={forceToggleOff}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        cancelable={false}
        actions={alertConfig.actions}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  title: { fontSize: wp('8%'), marginTop: hp('4%'), marginBottom: hp('6%') },
  nameInput: {
    width: '100%',
    height: hp('12%'),
    borderRadius: hp('2%'),
    fontSize: wp('8%'),
  },
  healthConnectCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('5%'),
    marginTop: hp('6%'),
    borderRadius: hp('2%'),
    borderWidth: 1,
  },
  healthTextContainer: { flex: 1, paddingRight: wp('4%') },
  healthTitle: { fontSize: wp('4.5%'), marginBottom: hp('0.5%') },
  healthDesc: { fontSize: wp('3.5%'), lineHeight: wp('5%') },
});

export default Step1Name;
