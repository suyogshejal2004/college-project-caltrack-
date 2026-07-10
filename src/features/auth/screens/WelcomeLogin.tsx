import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  InteractionManager,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Dumbbell, User } from 'lucide-react-native';

import { useAppTheme } from '../../../theme/ThemeContext';
import AuthService from '../services/AuthService';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import AppAlert, { AlertVariant } from '../../../components/AppAlert';

// 🚨 IMPORT YOUR CUSTOM LOGGER
import { Logger } from '../../../utils/logger';

const WelcomeLogin = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false); // Controls deferred rendering

  // ─── CUSTOM ALERT STATE ───
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    variant: 'error' as AlertVariant,
  });

  // ─── DEFER RENDER UNTIL ANIMATION COMPLETES ───
  useEffect(() => {
    Logger.log(
      'WelcomeLogin: Screen mounted. Waiting for navigation animation...',
    );

    // runAfterInteractions ensures the UI thread is free before executing
    const interactionTask = InteractionManager.runAfterInteractions(() => {
      Logger.log(
        'WelcomeLogin: Navigation transition finished. Rendering full UI.',
      );
      setIsReady(true);
    });

    return () => {
      interactionTask.cancel();
      Logger.log('WelcomeLogin: Screen unmounted.');
    };
  }, []);

  const showErrorAlert = (messageKey: string) => {
    Logger.warn(`WelcomeLogin: Showing error alert - ${messageKey}`);
    setAlertConfig({
      title: t('personalDetails.error'),
      message: t(messageKey),
      variant: 'error',
    });
    setAlertVisible(true);
  };

  // ─── AUTH HANDLERS ───
  const handleGoogleLogin = async () => {
    Logger.log('WelcomeLogin: Initiating Google Login');
    setIsLoading(true);
    try {
      await AuthService.googleLogin();
      Logger.log('WelcomeLogin: Google Login successful. Navigating...');
      const route = await AuthService.getPostLoginRoute();
      navigation.replace(route);
    } catch (error: any) {
      if (error.message !== 'AuthErrors.cancelled') {
        Logger.error(`WelcomeLogin: Google Login failed - ${error.message}`);
        showErrorAlert(error.message);
      } else {
        Logger.log('WelcomeLogin: Google Login cancelled by user.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    Logger.log('WelcomeLogin: Initiating Guest Login');
    setIsLoading(true);
    try {
      await AuthService.guestLogin();
      Logger.log('WelcomeLogin: Guest Login successful.');
      const route = await AuthService.getPostLoginRoute();
      navigation.replace(route);
    } catch (error: any) {
      Logger.error(`WelcomeLogin: Guest Login failed - ${error.message}`);
      showErrorAlert(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── LIGHTWEIGHT PLACEHOLDER ───
  // This renders instantly during the navigation animation to prevent lag
  if (!isReady) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.background,
            justifyContent: 'center',
            alignItems: 'center',
          },
        ]}
      >
        {/* Optional: Add a subtle loading indicator or keep it blank */}
      </View>
    );
  }

  // ─── MAIN UI ───
  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      {/* ─── TOP SECTION ─── */}
      <View style={styles.topSection}>
        <Dumbbell size={wp('12%')} color={theme.colors.primary} />
        <Text
          style={[
            styles.title,
            { color: theme.colors.text, fontFamily: theme.fonts?.black },
          ]}
        >
          {t('WelcomeScreen.title')}
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: theme.colors.subText, fontFamily: theme.fonts?.regular },
          ]}
        >
          {t('WelcomeScreen.subtitle')}
        </Text>
      </View>

      {/* ─── MIDDLE SECTION ─── */}
      <View style={styles.socialSection}>
        <TouchableOpacity
          style={[
            styles.socialBtn,
            {
              borderColor: theme.colors.inputBorder,
              backgroundColor: theme.colors.card,
            },
          ]}
          onPress={handleGoogleLogin}
          disabled={isLoading}
        >
          <View style={styles.btnIconWrapper}>
            <Image
              source={require('../../../assets/icons/google.png')}
              style={{
                width: wp('6%'),
                height: wp('6%'),
                resizeMode: 'contain',
              }}
            />
          </View>
          <Text
            style={[
              styles.socialBtnText,
              { color: theme.colors.text, fontFamily: theme.fonts?.bold },
            ]}
          >
            {t('WelcomeScreen.continueGoogle')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.socialBtn,
            {
              borderColor: theme.colors.inputBorder,
              backgroundColor: theme.colors.card,
            },
          ]}
          onPress={handleGuestLogin}
          disabled={isLoading}
        >
          <View style={styles.btnIconWrapper}>
            <User color={theme.colors.text} size={wp('6%')} />
          </View>
          <Text
            style={[
              styles.socialBtnText,
              { color: theme.colors.text, fontFamily: theme.fonts?.bold },
            ]}
          >
            {t('WelcomeScreen.continueGuest')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── BOTTOM SECTION ─── */}
      <View style={styles.actionSection}>
        {isLoading ? (
          <ActivityIndicator
            size="large"
            color={theme.colors.primary}
            style={{ marginVertical: hp('2%') }}
          />
        ) : (
          <>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                { backgroundColor: theme.colors.primary },
              ]}
              onPress={() => {
                Logger.log('WelcomeLogin: Navigating to RegisterScreen');
                navigation.navigate(ScreenNames.RegisterScreen);
              }}
            >
              <Text
                style={[
                  styles.actionBtnText,
                  { color: '#FFFFFF', fontFamily: theme.fonts?.bold },
                ]}
              >
                {t('WelcomeScreen.signUp')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                { backgroundColor: theme.colors.secondaryButton },
              ]}
              onPress={() => {
                Logger.log('WelcomeLogin: Navigating to LoginScreen');
                navigation.navigate(ScreenNames.LoginScreen);
              }}
            >
              <Text
                style={[
                  styles.actionBtnText,
                  { color: theme.colors.text, fontFamily: theme.fonts?.bold },
                ]}
              >
                {t('WelcomeScreen.signIn')}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* ─── FOOTER ─── */}
      <View style={styles.footer}>
        <Text
          style={[
            styles.footerText,
            { color: theme.colors.subText, fontFamily: theme.fonts?.regular },
          ]}
        >
          {t('WelcomeScreen.privacy')} - {t('WelcomeScreen.terms')}
        </Text>
      </View>

      {/* 🚨 CUSTOM APP ALERT 🚨 */}
      <AppAlert
        visible={alertVisible}
        onClose={() => {
          Logger.log('WelcomeLogin: Closing error alert');
          setAlertVisible(false);
        }}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        icon={alertConfig.variant}
        cancelable={true}
        actions={[
          {
            label: t('personalDetails.ok'),
            onPress: () => setAlertVisible(false),
            type: 'danger',
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: wp('6%'),
  },
  topSection: {
    alignItems: 'center',
    marginTop: hp('17%'),
    marginBottom: hp('6%'),
  },
  title: {
    fontSize: wp('7.5%'),
    marginTop: hp('3%'),
    marginBottom: hp('1%'),
  },
  subtitle: {
    fontSize: wp('4%'),
    opacity: 0.8,
  },
  socialSection: {
    marginBottom: hp('4%'),
    gap: hp('2%'),
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: hp('6.5%'),
    borderWidth: 1,
    borderRadius: hp('3.25%'),
  },
  btnIconWrapper: {
    position: 'absolute',
    left: wp('6%'),
  },
  socialBtnText: {
    fontSize: wp('4%'),
  },
  actionSection: {
    gap: hp('2%'),
  },
  actionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    height: hp('6.5%'),
    borderRadius: hp('3.25%'),
  },
  actionBtnText: {
    fontSize: wp('4.2%'),
  },
  footer: {
    position: 'absolute',
    bottom: hp('5%'),
    width: '100%',
    alignItems: 'center',
    alignSelf: 'center',
  },
  footerText: {
    fontSize: wp('3.2%'),
  },
});

export default WelcomeLogin;
