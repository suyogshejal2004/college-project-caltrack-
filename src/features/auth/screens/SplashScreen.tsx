import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { determineInitialRoute } from '../services/SplashService';
import { syncFoodsSilently } from '../../../database/sync';
import { syncActivitiesSilently } from '../../../database/syncActivities';
// 🚨 Your custom theme & routing hooks
import { useAppTheme } from '../../../theme/ThemeContext';
import { replace } from '../../../navigation/NavUtils/NavigationUtils';
 const { width, height } = Dimensions.get('window');

// Calculate the scale needed to cover the entire screen
const CIRCLE_SIZE = wp('15%');
const MAX_SCALE = (Math.max(width, height) / CIRCLE_SIZE) * 2.5;

const SplashScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  // ─── STATE ───
  const [loadingIndex, setLoadingIndex] = useState(0);

  // ─── ANIMATION VALUES ───
  const circleScale = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const textOpacityAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // 1. Fire the visual animations immediately
    Animated.parallel([
      Animated.timing(circleScale, {
        toValue: MAX_SCALE,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 500,
        delay: 250,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. The Brain: Fetch route and guarantee animation time
    const bootstrapApp = async () => {
      try {
        // Minimum animation delay + route check + food sync — all in parallel
        const minimumDelay = new Promise(resolve => setTimeout(resolve, 1200));
        const routePromise = determineInitialRoute();

        // ⚡ Fire food sync here — it runs once per cold launch, hidden behind the spinner
        // No await: we don't block navigation on sync completion
        syncFoodsSilently().catch((_e: unknown) => {}); // silent fail is fine
        syncActivitiesSilently().catch((_e: unknown) => {});

        const [targetRoute] = await Promise.all([routePromise, minimumDelay]);
        replace(targetRoute);
      } catch (error) {
        console.error('Splash Screen Boot Error:', error);
        replace('WelcomeScreen');
      }
    };

    bootstrapApp();
  }, [MAX_SCALE, circleScale, contentOpacity]); // Cleaned up dependency array

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      {/* ─── THE EXPANDING GREEN BALL ─── */}
      <Animated.View
        style={[
          styles.expandingCircle,
          {
            backgroundColor: theme.colors.primary,
            transform: [{ scale: circleScale }],
          },
        ]}
      />

      {/* ─── THE CONTENT ─── */}
      <Animated.View
        style={[styles.contentWrapper, { opacity: contentOpacity }]}
      >
        {/* App Name */}
        <Text
          style={[
            styles.brandName,
            { fontFamily: theme.fonts?.black || 'System' },
          ]}
        >
          {t('SplshScreen.AppName')}
        </Text>

        {/* Fading Dynamic Descriptions */}
        <Animated.View
          style={[styles.taglineContainer, { opacity: textOpacityAnim }]}
        >
          <Text
            style={[
              styles.tagline,
              { fontFamily: theme.fonts?.bold || 'System' },
            ]}
          >
            {t(`SplshScreen.loading_${loadingIndex}`)}
          </Text>
        </Animated.View>

        {/* 🚨 Clean White Spinner placed safely below the text in the normal layout flow */}
        <View style={styles.spinnerContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </Animated.View>
    </View>
  );
};

// ─── STYLES ───
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  expandingCircle: {
    position: 'absolute',
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
  },
  contentWrapper: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  brandName: {
    fontSize: wp('14%'),
    color: '#FFFFFF',
    letterSpacing: -1.5,
    marginBottom: hp('1%'),
    textShadowColor: 'rgba(0,0,0,0.15)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 10,
  },
  taglineContainer: {
    height: hp('6%'),
    justifyContent: 'flex-start',
    marginBottom: hp('2%'),
  },
  tagline: {
    fontSize: wp('4.5%'),
    color: '#FFFFFF',
    opacity: 0.9,
    textAlign: 'center',
    paddingHorizontal: wp('10%'),
    letterSpacing: 0.5,
  },
  spinnerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: hp('6%'),
  },
});

export default SplashScreen;
