import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Mail, ChevronLeft, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { useAppTheme } from '../../../theme/ThemeContext';
import AuthService from '../services/AuthService';
import AppAlert, { AlertVariant } from '../../../components/AppAlert';

const ForgotPasswordScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    variant: 'error' as AlertVariant,
  });

  const ORANGE_ACCENT = '#FF7A00';

  const showAlert = (title: string, message: string, variant: AlertVariant) => {
    setAlertConfig({ title, message, variant });
    setAlertVisible(true);
  };

  const handleSendResetLink = async () => {
    if (!email) {
      return showAlert(
        t('personalDetails.error', 'Error'),
        t('LoginScreen.errorEmptyFields', 'Please fill out all fields'),
        'error'
      );
    }

    setIsLoading(true);
    try {
      await AuthService.forgotPassword(email);
      setIsSuccess(true);
      showAlert(
        t('AccountSecurity.resetLinkSent', 'Link Sent'),
        t('AccountSecurity.resetLinkSentMsg', 'Check your email for the password reset link.'),
        'success'
      );
    } catch (error: any) {
      showAlert(t('personalDetails.error', 'Error'), error.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAwareScrollView
        enableOnAndroid={true}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + hp('8%'),
            paddingBottom:
              Platform.OS === 'android'
                ? insets.bottom + hp('10%')
                : insets.bottom + hp('6%'),
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.floatingBackButton, { top: insets.top + hp('1%') }]}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft color="#FFFFFF" size={wp('6%')} />
        </TouchableOpacity>

        {/* ─── HERO SECTION ─── */}
        <View style={styles.heroSection}>
          <View style={styles.heroLeft}>
            <Text
              style={[
                styles.titleLine,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              Reset
            </Text>
            <View style={styles.brandRow}>
              <Text
                style={[
                  styles.titleLine,
                  { color: ORANGE_ACCENT, fontFamily: theme.fonts?.black, marginBottom: hp('1.5%') },
                ]}
              >
                Password
              </Text>
              <View style={styles.sparkleIcon}>
                <View style={[styles.sparkleLine, { transform: [{ rotate: '45deg' }] }]} />
                <View
                  style={[
                    styles.sparkleLine,
                    { transform: [{ rotate: '0deg' }], marginLeft: 4, marginTop: -2 },
                  ]}
                />
                <View style={[styles.sparkleLine, { transform: [{ rotate: '-45deg' }], marginTop: 6 }]} />
              </View>
            </View>

            <Text
              style={[
                styles.subtitle,
                { color: theme.colors.subText, fontFamily: theme.fonts?.regular },
              ]}
            >
              Enter your email and we'll send you a link to get back into your account.
            </Text>
          </View>
        </View>

        {/* ─── FORM SECTION ─── */}
        {!isSuccess ? (
          <View style={styles.formContainer}>
            <Text
              style={[
                styles.inputLabel,
                { color: theme.colors.text, fontFamily: theme.fonts?.bold },
              ]}
            >
              Email Address
            </Text>
            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  borderColor: 'rgba(255,255,255,0.05)',
                },
              ]}
            >
              <Mail color={theme.colors.subText} size={wp('5%')} style={styles.inputIcon} />
              <TextInput
                style={[
                  styles.input,
                  { color: theme.colors.text, fontFamily: theme.fonts?.regular },
                ]}
                placeholder="Enter your email"
                placeholderTextColor={theme.colors.subText}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                editable={!isLoading}
              />
            </View>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: ORANGE_ACCENT }]}
              onPress={handleSendResetLink}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={[styles.actionBtnText, { fontFamily: theme.fonts?.bold }]}>
                    Send Reset Link
                  </Text>
                  <View style={styles.btnIconWrapper}>
                    <ArrowRight color="#FFFFFF" size={wp('5%')} strokeWidth={2.5} />
                  </View>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.successContainer}>
            <View style={[styles.successIconCircle, { backgroundColor: `${ORANGE_ACCENT}15` }]}>
              <ShieldCheck color={ORANGE_ACCENT} size={wp('12%')} strokeWidth={2} />
            </View>
            <Text style={[styles.successTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              Check your inbox
            </Text>
            <Text style={[styles.successDesc, { color: theme.colors.subText, fontFamily: theme.fonts?.regular }]}>
              We've sent a password reset link to{'\n'}
              <Text style={{ color: theme.colors.text, fontFamily: theme.fonts?.bold }}>{email}</Text>
            </Text>

            <TouchableOpacity
              style={[styles.backToLoginBtn, { backgroundColor: 'rgba(255,255,255,0.05)' }]}
              onPress={() => navigation.goBack()}
            >
              <Text style={[styles.backToLoginText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                Back to Sign In
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAwareScrollView>

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        cancelable={true}
        actions={[
          {
            label: t('personalDetails.ok', 'OK'),
            onPress: () => {
              setAlertVisible(false);
            },
            type: alertConfig.variant === 'error' ? 'danger' : 'primary',
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: wp('5%') },
  floatingBackButton: {
    position: 'absolute',
    left: wp('5%'),
    zIndex: 999,
    width: wp('11%'),
    height: wp('11%'),
    borderRadius: wp('5.5%'),
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  heroSection: {
    flexDirection: 'row',
    marginTop: hp('4%'),
    marginBottom: hp('4%'),
    zIndex: 1,
  },
  heroLeft: { flex: 1, paddingTop: hp('1%'), zIndex: 3 },
  titleLine: {
    fontSize: wp('9%'),
    lineHeight: wp('10.5%'),
    letterSpacing: -0.5,
  },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start' },
  sparkleIcon: {
    position: 'absolute',
    right: wp('15%'),
    top: hp('1%'),
    width: wp('5%'),
    height: wp('5%'),
  },
  sparkleLine: {
    width: 8,
    height: 2,
    backgroundColor: '#FF7A00',
    borderRadius: 2,
    position: 'absolute',
  },
  subtitle: {
    fontSize: wp('4%'),
    lineHeight: wp('6%'),
    marginTop: hp('1%'),
    paddingRight: wp('10%'),
  },
  formContainer: { marginBottom: hp('3%'), zIndex: 10 },
  inputLabel: {
    fontSize: wp('3.8%'),
    marginBottom: hp('1%'),
    marginLeft: wp('1%'),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: hp('6.5%'),
    borderWidth: 1,
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
    marginBottom: hp('4%'),
  },
  inputIcon: { marginRight: wp('3%') },
  input: { flex: 1, fontSize: wp('3.8%'), height: '100%' },
  actionBtn: {
    height: hp('7%'),
    borderRadius: wp('3.5%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { color: '#FFFFFF', fontSize: wp('4.2%'), letterSpacing: 0.5 },
  btnIconWrapper: { position: 'absolute', right: wp('5%') },

  // Success State
  successContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp('5%'),
    paddingHorizontal: wp('5%'),
  },
  successIconCircle: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('3%'),
  },
  successTitle: {
    fontSize: wp('6.5%'),
    marginBottom: hp('1.5%'),
  },
  successDesc: {
    fontSize: wp('4%'),
    textAlign: 'center',
    lineHeight: wp('6%'),
    marginBottom: hp('5%'),
  },
  backToLoginBtn: {
    width: '100%',
    height: hp('7%'),
    borderRadius: wp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  backToLoginText: {
    fontSize: wp('4%'),
  },
});

export default ForgotPasswordScreen;
