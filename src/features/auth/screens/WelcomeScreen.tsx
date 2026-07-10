import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  SafeAreaView,
  StatusBar,
  FlatList,
  Dimensions,
  Platform,
} from 'react-native';
import LottieView from 'lottie-react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  ArrowRight,
  Sparkles,
  ChevronLeft,
  Camera,
  BarChart2,
  ClipboardList,
  TrendingUp,
  Flame,
  Brain,
  Droplet,
  Footprints,
  Weight,
  Target,
  ChevronRight,
} from 'lucide-react-native';

import { useAppTheme } from '../../../theme/ThemeContext';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { replace } from '../../../navigation/NavUtils/NavigationUtils';
import { useNavigation } from '@react-navigation/native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── DEFINE YOUR SLIDES ───
const SLIDES = [
  { id: '1', type: 'lottie_welcome' },
  { id: '2', type: 'image_habits' },
  { id: '3', type: 'image_features' },
];

const OnboardingScreen = () => {
  const { theme, isDarkMode } = useAppTheme();
  const navigation = useNavigation<any>();
  const flatListRef = useRef<FlatList>(null);
  const animationRef = useRef<LottieView>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const ORANGE_ACCENT = theme.colors.primary;
  const currentAccent =
    currentIndex === 0 ? theme.colors.primary : ORANGE_ACCENT;

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      animationRef.current?.pause();
      requestAnimationFrame(() => {
        replace(ScreenNames.WelcomeScreenLogin);
      });
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex - 1,
        animated: true,
      });
    }
  };

  const handleSkip = () => {
    animationRef.current?.pause();
    requestAnimationFrame(() => {
      replace(ScreenNames.WelcomeScreenLogin);
    });
  };

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems[0]) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  const renderSlide = ({ item }: { item: (typeof SLIDES)[0] }) => {
    // ─── SLIDE 1 ───
    if (item.type === 'lottie_welcome') {
      return (
        <View style={styles.slide}>
          <View style={styles.mediaContainer}>
            <View
              style={[styles.glow, { backgroundColor: theme.colors.primary }]}
            />
            <LottieView
              ref={animationRef}
              source={require('../../../assets/lottie/food calories tracker.json')}
              autoPlay
              loop={true}
              style={styles.lottieMedia}
              renderMode="HARDWARE"
            />
          </View>
          <View style={styles.contentSection}>
            <View
              style={[
                styles.badgeContainer,
                { backgroundColor: `${theme.colors.primary}20` },
              ]}
            >
              <Sparkles color={theme.colors.primary} size={wp('4%')} />
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: theme.colors.primary,
                    fontFamily: theme.fonts?.bold,
                  },
                ]}
              >
                AI-Powered Tracker
              </Text>
            </View>
            <Text
              style={[
                styles.titleText,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              Level Up{' '}
              <Text style={{ color: theme.colors.primary }}>Your Plate</Text>
            </Text>
            <Text
              style={[
                styles.descriptionText,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              Snap your meals, track your macros, and let our AI engine build
              your ultimate body.
            </Text>
          </View>
        </View>
      );
    }

    // ─── SLIDE 2 ───
    if (item.type === 'image_habits') {
      return (
        <View style={styles.slide}>
          <View style={styles.mediaContainer}>
            <Image
              source={require('../../../../src/assets/image/imagecopy.png')}
              style={styles.heroImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.contentSection}>
            <View
              style={[
                styles.badgeContainer,
                { backgroundColor: `${theme.colors.primary}20` },
              ]}
            >
              <Sparkles color={ORANGE_ACCENT} size={wp('4%')} />
              <Text
                style={[
                  styles.badgeText,
                  { color: ORANGE_ACCENT, fontFamily: theme.fonts?.bold },
                ]}
              >
                BUILD BETTER HABITS
              </Text>
            </View>
            <Text
              style={[
                styles.titleText,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              More Than Just{'\n'}
              <Text style={{ color: ORANGE_ACCENT }}>Food Tracking</Text>
            </Text>
            <Text
              style={[
                styles.descriptionText,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              Stay on top of your workouts, water{'\n'}intake, steps, sleep and
              healthy habits.
            </Text>
          </View>
        </View>
      );
    }

    // ─── SLIDE 3 (FIXED OVERLAPS & ICONS) ───
    if (item.type === 'image_features') {
      return (
        <View style={styles.slide}>
          {/* 🚨 Added zIndex: 10 so this text ALWAYS stays above the image */}
          <View style={styles.featuresTopSection}>
            <View
              style={[
                styles.badgeContainer,
                { backgroundColor: `${theme.colors.primary}20` },
              ]}
            >
              <Sparkles color={ORANGE_ACCENT} size={wp('3.5%')} />
              <Text
                style={[
                  styles.badgeText,
                  { color: ORANGE_ACCENT, fontFamily: theme.fonts?.bold },
                ]}
              >
                AI-POWERED FITNESS
              </Text>
            </View>
            <Text
              style={[
                styles.featuresTitleText,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              Why Choose{'\n'}Cal
              <Text style={{ color: ORANGE_ACCENT }}>Track?</Text>
            </Text>
            <Text
              style={[
                styles.featuresSubtitleText,
                {
                  color: theme.colors.subText,
                  fontFamily: theme.fonts?.regular,
                },
              ]}
            >
              Everything you need for fitness, nutrition{'\n'}and progress – all
              in one smart app.
            </Text>
          </View>

          <View style={styles.featuresMiddleSection}>
            <View style={styles.featuresImageWrapper}>
              <Image
                source={require('../../../../src/assets/image/imagecopy1.png')}
                style={styles.featuresGirlImage}
                resizeMode="contain"
              />
            </View>

            <View style={styles.featuresListWrapper}>
              <FeatureCard style={{ zIndex: 10, elevation: 10 }} theme={theme} accent={ORANGE_ACCENT} icon={<Camera color={ORANGE_ACCENT} size={wp('5%')}/>} title="AI Food Scanner" desc="Scan any meal instantly and get accurate calories." />
              <FeatureCard style={{ zIndex: 10, elevation: 10 }} theme={theme} accent={ORANGE_ACCENT} icon={<BarChart2 color={ORANGE_ACCENT} size={wp('5%')}/>} title="Smart Tracking" desc="Track calories, steps, water, sleep & more." />
              
              {/* 🚨 The girl's hand will naturally cover this specific card now! */}
              <FeatureCard style={{ zIndex: 5, elevation: 0 }} theme={theme} accent={ORANGE_ACCENT} icon={<ClipboardList color={ORANGE_ACCENT} size={wp('5%')}/>} title="Personalized Plans" desc="Get custom diet & workout plans tailored to you." />
              
              <FeatureCard style={{ zIndex: 10, elevation: 10 }} theme={theme} accent={ORANGE_ACCENT} icon={<TrendingUp color={ORANGE_ACCENT} size={wp('5%')}/>} title="Progress Insights" desc="Advanced analytics, weekly reports & streaks." />
              <FeatureCard style={{ zIndex: 10, elevation: 10 }} theme={theme} accent={ORANGE_ACCENT} icon={<Flame color={ORANGE_ACCENT} size={wp('5%')}/>} title="Stay Motivated" desc="Daily goals, streaks, and reminders." />
            </View>
          </View>

          {/* 🚨 Fixed Bottom Mini Icons Row */}
          <View style={styles.miniFeaturesRow}>
            <MiniFeature
              icon={<Brain color={ORANGE_ACCENT} size={wp('6.5%')} />}
              title="AI Powered"
              theme={theme}
            />
            <MiniFeature
              icon={<Droplet color="#3B82F6" size={wp('6.5%')} />}
              title="Water"
              theme={theme}
            />
            <MiniFeature
              icon={<Footprints color="#22C55E" size={wp('6.5%')} />}
              title="Steps"
              theme={theme}
            />
            <MiniFeature
              icon={<Weight color="#A855F7" size={wp('6.5%')} />}
              title="BMI"
              theme={theme}
            />
            <MiniFeature
              icon={<Target color={ORANGE_ACCENT} size={wp('6.5%')} />}
              title="Goals"
              theme={theme}
            />
          </View>
        </View>
      );
    }

    return null;
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.background}
      />

      <View style={styles.header}>
        {currentIndex > 0 ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            <ChevronLeft color={theme.colors.text} size={wp('6.5%')} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: wp('10%') }} />
        )}

        <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
          <Text style={[styles.skipText, { color: theme.colors.text }]}>
            Skip
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatListRef}
        data={SLIDES}
        renderItem={renderSlide}
        keyExtractor={item => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        style={{ flex: 1 }}
      />

      <View style={styles.footer}>
        <View style={styles.paginationContainer}>
          {SLIDES.map((_, index) => (
            <View
              key={index.toString()}
              style={[
                styles.dot,
                currentIndex === index
                  ? [styles.dotActive, { backgroundColor: currentAccent }]
                  : styles.dotInactive,
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            { backgroundColor: currentAccent, shadowColor: currentAccent },
          ]}
          onPress={handleNext}
          activeOpacity={0.8}
        >
          <Text style={[styles.buttonText, { fontFamily: theme.fonts?.bold }]}>
            {currentIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Text>
          <View style={styles.iconWrapper}>
            <ArrowRight color="#FFFFFF" size={wp('5.5%')} strokeWidth={3} />
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

// ─── REUSABLE COMPONENTS ───
const FeatureCard = ({ icon, title, desc, theme, accent, style }: any) => (
  <View style={[styles.featureCard, { backgroundColor: 'rgba(255,255,255,0.04)' }, style]}>
    <View style={[styles.featureIconBox, { backgroundColor: 'rgba(255, 255, 255, 0.05)' }]}>
      {icon}
    </View>
    <View style={styles.featureTextContainer}>
      <Text style={[styles.featureTitle, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.featureDesc, { color: theme.colors.subText }]} numberOfLines={2}>{desc}</Text>
    </View>
    <ChevronRight color={accent} size={wp('4%')} />
  </View>
);

const MiniFeature = ({ icon, title, theme }: any) => (
  <View style={styles.miniFeature}>
    {icon}
    <Text style={[styles.miniFeatureText, { color: theme.colors.subText }]}>
      {title}
    </Text>
  </View>
);

// ─── STYLES ───
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: wp('5%'),
    marginTop: Platform.OS === 'android' ? hp('2%') : hp('1%'),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: hp('5%'),
    zIndex: 10,
  },
  backButton: { padding: wp('1%'), marginLeft: -wp('2%') },
  skipButton: {
    backgroundColor: 'rgba(150, 150, 150, 0.15)',
    paddingVertical: hp('0.8%'),
    paddingHorizontal: wp('5%'),
    borderRadius: wp('5%'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipText: { fontSize: wp('3.8%'), fontWeight: '600' },

  // 🚨 ADDED overflow: 'hidden' to prevent hair bleeding to other slides!
  slide: { width: SCREEN_WIDTH, flex: 1, overflow: 'hidden' },

  mediaContainer: {
    flex: 5,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: hp('2%'),
  },
  glow: {
    position: 'absolute',
    width: wp('65%'),
    height: wp('65%'),
    borderRadius: wp('32.5%'),
    opacity: 0.15,
    transform: [{ scaleY: 0.8 }],
  },
  lottieMedia: {
    width: wp('85%'),
    height: wp('85%'),
    maxWidth: 380,
    maxHeight: 380,
    zIndex: 2,
  },
  heroImage: { width: wp('100%'), height: hp('48%') },
  contentSection: {
    flex: 3,
    paddingHorizontal: wp('8%'),
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('0.8%'),
    paddingHorizontal: wp('4%'),
    borderRadius: wp('5%'),
    marginBottom: hp('2%'),
    gap: wp('2%'),
  },
  badgeText: {
    fontSize: wp('3.2%'),
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  titleText: {
    fontSize: wp('8%'),
    textAlign: 'center',
    marginBottom: hp('1.5%'),
    lineHeight: wp('10%'),
    letterSpacing: -0.5,
  },
  descriptionText: {
    fontSize: wp('4.2%'),
    textAlign: 'center',
    lineHeight: wp('6.5%'),
    opacity: 0.85,
  },
  footer: {
    paddingHorizontal: wp('8%'),
    paddingBottom: Platform.OS === 'android' ? hp('4%') : hp('3%'),
    justifyContent: 'flex-end',
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
    marginBottom: hp('3%'),
  },
  dot: { borderRadius: 999 },
  dotInactive: {
    width: wp('2%'),
    height: wp('2%'),
    backgroundColor: '#3A3A3C',
  },
  dotActive: { width: wp('2.5%'), height: wp('2.5%') },
  primaryButton: {
    width: '100%',
    height: hp('7.5%'),
    borderRadius: hp('3.75%'),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  buttonText: {
    fontSize: wp('4.8%'),
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  iconWrapper: { position: 'absolute', right: wp('6%') },

  // ─── SLIDE 3 SPECIFIC STYLES ───
  featuresTopSection: {
    alignItems: 'center',
    paddingHorizontal: wp('5%'),
    marginTop: hp('1%'),
    zIndex: 10, // 🚨 Keeps text safely above the image layer
  },
  featuresTitleText: {
    fontSize: wp('8%'),
    textAlign: 'center',
    lineHeight: wp('9%'),
    marginTop: hp('1%'),
  },
  featuresSubtitleText: {
    fontSize: wp('3.8%'),
    textAlign: 'center',
    marginTop: hp('1%'),
    opacity: 0.8,
  },
  featuresMiddleSection: { flex: 1, flexDirection: 'row', marginTop: hp('2%') },
 featuresImageWrapper: { 
    width: wp('35%'), 
    height: '100%', 
    justifyContent: 'flex-end', 
    zIndex: 5, 
    elevation: 5 
  },

  // 🚨 Scaled her down slightly so she doesn't cover the text anymore
  featuresGirlImage: {
    width: wp('65%'),
    height: hp('46%'),
    position: 'absolute',
    left: -wp('10%'),
    bottom: 0,
  },
  featuresListWrapper: {
    flex: 1,
    paddingRight: wp('5%'),
    justifyContent: 'center',
    gap: hp('1%'),
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  featureIconBox: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('3%'),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: wp('3%'),
  },
  featureTextContainer: { flex: 1 },
  featureTitle: {
    fontSize: wp('3.6%'),
    fontWeight: '700',
    marginBottom: hp('0.3%'),
  },
  featureDesc: { fontSize: wp('2.8%'), lineHeight: wp('3.8%'), opacity: 0.7 },

  // 🚨 Adjusted bottom row to space out the icons evenly just like the screenshot
  miniFeaturesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    marginBottom: hp('1.5%'),
    marginTop: hp('1%'),
    zIndex: 10,
  },
  miniFeature: {
    alignItems: 'center',
    flex: 1,
    gap: hp('0.5%'),
  },
  miniFeatureText: {
    fontSize: wp('2.8%'),
    fontWeight: '500',
    textAlign: 'center',
    marginTop: hp('0.5%'),
  },
});

export default OnboardingScreen;
