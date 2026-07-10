import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import {
  Mail,
  Lock,
  EyeOff,
  Eye,
  ChevronLeft,
  Check,
  ArrowRight,
  Flame,
  Droplet,
  Activity,
  TrendingUp,
  User,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { useAppTheme } from '../../../theme/ThemeContext';
import AuthService from '../services/AuthService';
import AppAlert, { AlertVariant } from '../../../components/AppAlert';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { replace } from '../../../navigation/NavUtils/NavigationUtils';

// ─── GOOGLE ICON SVG ───
const GoogleIcon = () => (
  <Svg width={wp('5%')} height={wp('5%')} viewBox="0 0 24 24">
    <Path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <Path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <Path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <Path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </Svg>
);

const RegisterScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isTermsAccepted, setIsTermsAccepted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    variant: 'error' as AlertVariant,
  });

  const ORANGE_ACCENT = theme.colors.primary;

  const showErrorAlert = (messageKey: string, isDirectText = false) => {
    setAlertConfig({
      title: t('personalDetails.error'),
      message: isDirectText ? messageKey : t(messageKey),
      variant: 'error',
    });
    setAlertVisible(true);
  };

  const handleRegister = async () => {
    if (!email || !password)
      return showErrorAlert(t('RegisterScreen.errorEmptyFields'), true);
    if (!isTermsAccepted)
      return showErrorAlert(t('RegisterScreen.errorTerms'), true);
    setIsLoading(true);
    try {
      await AuthService.registerWithEmail(email, password);
      const route = await AuthService.getPostLoginRoute();
      replace(route);
    } catch (error: any) {
      showErrorAlert(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      await AuthService.googleLogin();
      const route = await AuthService.getPostLoginRoute();
      replace(route);
    } catch (error: any) {
      if (error.message !== 'AuthErrors.cancelled') {
        showErrorAlert(error.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    try {
      await AuthService.guestLogin();
      const route = await AuthService.getPostLoginRoute();
      replace(route);
    } catch (error: any) {
      showErrorAlert(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
    

    <KeyboardAwareScrollView
        enableOnAndroid={true}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {
            // 🚨 FIX 1: Push the content down to clear the absolute back button
            paddingTop: insets.top + hp('8%'), 
            paddingBottom:
              Platform.OS === 'android'
                ? insets.bottom + hp('10%')
                : insets.bottom + hp('6%'),
          },
        ]}
      >  <TouchableOpacity
  style={[
    styles.floatingBackButton,
    {
      top: insets.top + hp('1%'),
    },
  ]}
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
              Join
            </Text>
            <View style={styles.brandRow}>
              <Text
                style={[
                  styles.titleLine,
                  { color: ORANGE_ACCENT, fontFamily: theme.fonts?.black },
                ]}
              >
                CalTrack
              </Text>
              <View style={styles.sparkleIcon}>
                <View
                  style={[
                    styles.sparkleLine,
                    { transform: [{ rotate: '45deg' }], backgroundColor: ORANGE_ACCENT },
                  ]}
                />
                <View
                  style={[
                    styles.sparkleLine,
                    {
                      transform: [{ rotate: '0deg' }],
                      marginLeft: 4,
                      marginTop: -2,
                      backgroundColor: ORANGE_ACCENT,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.sparkleLine,
                    { transform: [{ rotate: '-45deg' }], marginTop: 6, backgroundColor: ORANGE_ACCENT },
                  ]}
                />
              </View>
            </View>
            <Text
              style={[
                styles.titleLine,
                {
                  color: theme.colors.text,
                  fontFamily: theme.fonts?.black,
                  marginBottom: hp('1.5%'),
                },
              ]}
            >
              Today 🤩
            </Text>

            <Text
              style={[
                styles.subtitle,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              Create your account and start your journey to a healthier you.
            </Text>

            {/* Features Mini Box */}
            <View
              style={[
                styles.featuresBox,
                { backgroundColor: 'rgba(255,255,255,0.03)' },
              ]}
            >
              <View style={styles.featureItem}>
                <Flame color={ORANGE_ACCENT} size={wp('4.5%')} />
                <Text
                  style={[styles.featureText, { color: theme.colors.subText }]}
                >
                  Track{'\n'}Calories
                </Text>
              </View>
              <View style={styles.featureItem}>
                <Droplet color="#3B82F6" size={wp('4.5%')} />
                <Text
                  style={[styles.featureText, { color: theme.colors.subText }]}
                >
                  Stay{'\n'}Hydrated
                </Text>
              </View>
              <View style={styles.featureItem}>
                <Activity color="#22C55E" size={wp('4.5%')} />
                <Text
                  style={[styles.featureText, { color: theme.colors.subText }]}
                >
                  Stay{'\n'}Active
                </Text>
              </View>
              <View style={styles.featureItem}>
                <TrendingUp color="#A855F7" size={wp('4.5%')} />
                <Text
                  style={[styles.featureText, { color: theme.colors.subText }]}
                >
                  See{'\n'}Progress
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.heroRight}>
            <View style={[styles.glow, { backgroundColor: ORANGE_ACCENT }]} />
            <Image
              source={require('../../../../src/assets/image/girlwithhandinbottlw.png')}
              style={styles.heroImage}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* ─── FORM SECTION ─── */}
        <View style={styles.formContainer}>
          <Text
            style={[
              styles.inputLabel,
              { color: theme.colors.text, fontFamily: theme.fonts?.bold },
            ]}
          >
            Email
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
            <Mail
              color={theme.colors.subText}
              size={wp('5%')}
              style={styles.inputIcon}
            />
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
            />
          </View>

          <Text
            style={[
              styles.inputLabel,
              { color: theme.colors.text, fontFamily: theme.fonts?.bold },
            ]}
          >
            Password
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
            <Lock
              color={theme.colors.subText}
              size={wp('5%')}
              style={styles.inputIcon}
            />
            <TextInput
              style={[
                styles.input,
                { color: theme.colors.text, fontFamily: theme.fonts?.regular },
              ]}
              placeholder="Create password"
              placeholderTextColor={theme.colors.subText}
              secureTextEntry={!isPasswordVisible}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity
              onPress={() => setIsPasswordVisible(!isPasswordVisible)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {isPasswordVisible ? (
                <Eye color={theme.colors.subText} size={wp('5%')} />
              ) : (
                <EyeOff color={theme.colors.subText} size={wp('5%')} />
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.checkboxRow}
            activeOpacity={0.8}
            onPress={() => setIsTermsAccepted(!isTermsAccepted)}
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: isTermsAccepted ? ORANGE_ACCENT : ORANGE_ACCENT,
                  backgroundColor: isTermsAccepted
                    ? ORANGE_ACCENT
                    : 'transparent',
                },
              ]}
            >
              {isTermsAccepted && (
                <Check color="#121212" size={wp('3.5%')} strokeWidth={3} />
              )}
            </View>
            <Text
              style={[
                styles.termsText,
                { color: theme.colors.text, fontFamily: theme.fonts?.regular },
              ]}
            >
              I agree to CalTrack{' '}
              <Text style={{ color: ORANGE_ACCENT }}>Terms & Conditions</Text>{' '}
              and <Text style={{ color: ORANGE_ACCENT }}>Privacy Policy</Text>.
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── ACTION BUTTON ─── */}
        <TouchableOpacity
          style={[
            styles.signUpBtn,
            {
              backgroundColor: isTermsAccepted
                ? ORANGE_ACCENT
                : `${ORANGE_ACCENT}80`,
            },
          ]}
          onPress={handleRegister}
          disabled={isLoading || !isTermsAccepted}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text
                style={[
                  styles.signUpBtnText,
                  { fontFamily: theme.fonts?.bold },
                ]}
              >
                Create Account
              </Text>
              <View style={styles.btnIconWrapper}>
                <ArrowRight color="#FFFFFF" size={wp('5%')} strokeWidth={2.5} />
              </View>
            </>
          )}
        </TouchableOpacity>

        {/* ─── BOTTOM SECTION ─── */}
        <View style={[styles.bottomSection, { paddingBottom: Platform.OS === 'android' ? insets.bottom + hp('4%') : insets.bottom }]}>
          <View style={styles.dividerRow}>
            <View
              style={[
                styles.divider,
                { backgroundColor: 'rgba(255,255,255,0.1)' },
              ]}
            />
            <Text
              style={[
                styles.dividerText,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              or continue with
            </Text>
            <View
              style={[
                styles.divider,
                { backgroundColor: 'rgba(255,255,255,0.1)' },
              ]}
            />
          </View>

          <View style={styles.socialRow}>
            <TouchableOpacity
              style={[
                styles.socialBtn,
                { backgroundColor: 'rgba(255,255,255,0.03)' },
              ]}
              onPress={handleGoogleLogin}
            >
              <GoogleIcon />
              <Text
                style={[
                  styles.socialBtnText,
                  { color: theme.colors.text, fontFamily: theme.fonts?.medium },
                ]}
              >
                Continue with Google
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.socialBtn,
                { backgroundColor: 'rgba(255,255,255,0.03)' },
              ]}
              onPress={handleGuestLogin}
            >
              <User color="#FFFFFF" size={wp('5.5%')} />
              <Text
                style={[
                  styles.socialBtnText,
                  { color: theme.colors.text, fontFamily: theme.fonts?.medium },
                ]}
              >
                Continue as Guest
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate(ScreenNames.LoginScreen)}
            style={styles.signInRow}
          >
            <Text
              style={[
                styles.signInText,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              Already have an account?
              <Text
                style={{ color: ORANGE_ACCENT, fontFamily: theme.fonts?.bold }}
              >
                Sign In
              </Text>
            </Text>
          </TouchableOpacity>
        </View>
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
  container: { flex: 1 },
  header: { paddingHorizontal: wp('5%'), paddingBottom: hp('1%') },
  scrollContent: { flexGrow: 1, paddingHorizontal: wp('5%') },
floatingBackButton: {
    position: 'absolute',
    left: wp('5%'), // 🚨 FIX 2: Aligned the button perfectly with the text margin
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
  // Hero Section
  heroSection: {
    flexDirection: 'row',
    minHeight: hp('30%'),
    marginBottom: hp('2%'),
    zIndex: 1,
  },

  // 🚨 FIX 2: Increased left flex to 0.60 to push the image container further right
  heroLeft: { flex: 0.6, paddingTop: hp('1%'), zIndex: 3 },
  heroRight: { flex: 0.4, position: 'relative', zIndex: 2 },

  titleLine: {
    fontSize: wp('8.5%'),
    lineHeight: wp('10%'),
    letterSpacing: -0.5,
  },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start' },
  sparkleIcon: {
    position: 'absolute',
    right: -wp('8%'),
    top: hp('1%'),
    width: wp('5%'),
    height: wp('5%'),
  },
  sparkleLine: {
    width: 8,
    height: 2,
    borderRadius: 2,
    position: 'absolute',
  },
  subtitle: {
    fontSize: wp('3.5%'),
    lineHeight: wp('5%'),
    marginBottom: hp('2.5%'),
  },

  featuresBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: wp('2.8%'),
    borderRadius: wp('3%'),
    width: wp('60%'), // Reduced width slightly so it doesn't collide
    zIndex: 4,
  },
  featureItem: { alignItems: 'center', justifyContent: 'center' },
  featureText: {
    fontSize: wp('2.5%'),
    textAlign: 'center',
    marginTop: hp('0.5%'),
    fontWeight: '500',
  },

  glow: {
    position: 'absolute',
    width: wp('40%'),
    height: wp('40%'),
    borderRadius: 999,
    opacity: 0.15,
    top: hp('3%'),
    right: -wp('2%'),
    blurRadius: 40,
  },

  // 🚨 FIX 3: Scaled image down slightly and pushed it right to perfectly prevent overlap
  heroImage: {
    position: 'absolute',
    width: wp('48%'),
    height: hp('31%'),
    right: -wp('7%'), // Pushed completely to the right edge
    top: -hp('6%'),
  },

  // Form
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
    marginBottom: hp('2.5%'),
  },
  inputIcon: { marginRight: wp('3%') },
  input: { flex: 1, fontSize: wp('3.8%'), height: '100%' },

  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp('0.5%'),
    paddingRight: wp('5%'),
  },
  checkbox: {
    width: wp('5.5%'),
    height: wp('5.5%'),
    borderWidth: 1.5,
    borderRadius: wp('1.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  termsText: { fontSize: wp('3.2%'), lineHeight: wp('4.5%'), flex: 1 },

  // Buttons & Bottom Section
  signUpBtn: {
    height: hp('7%'),
    borderRadius: wp('3.5%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('3%'),
  },
  signUpBtnText: { color: '#FFFFFF', fontSize: wp('4.2%'), letterSpacing: 0.5 },
  btnIconWrapper: { position: 'absolute', right: wp('5%') },

  bottomSection: { alignItems: 'center' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: hp('3%'),
  },
  divider: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: wp('4%'), fontSize: wp('3.5%') },

  socialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: wp('3%'),
    marginBottom: hp('4%'),
  },
  socialBtn: {
    flex: 1,
    height: hp('6.5%'),
    borderRadius: wp('3%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  socialBtnText: { fontSize: wp('3.3%'), marginLeft: wp('2%') },

  signInRow: { paddingVertical: hp('1%') },
  signInText: { fontSize: wp('3.8%') },
});

export default RegisterScreen;
