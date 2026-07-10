import React, { useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { AnimatedCircularProgress } from 'react-native-circular-progress';
import { useTranslation } from 'react-i18next';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  withRepeat,
} from 'react-native-reanimated';
import { Text as RNText } from 'react-native';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { fadeSlideIn, SPRING_SNAPPY, EASE_OUT_EXPO } from '../../../../utils/animations';
import { Pencil } from 'lucide-react-native';

interface HeroWidgetProps {
  remaining: number;
  fillPercentage: number;
  caloriesEaten: number;
  caloriesBurned: number;
  targetCalories: number;
  onEditGoal: () => void;
  onCirclePress?: () => void;
}

// Animated text that counts up from 0 to value
const CountUpText: React.FC<{
  value: number;
  style: any;
  suffix?: string;
}> = ({ value, style, suffix = '' }) => {
  const animatedValue = useSharedValue(0);

  useEffect(() => {
    animatedValue.value = 0;
    animatedValue.value = withDelay(
      200,
      withTiming(value, { duration: 900, easing: EASE_OUT_EXPO }),
    );
  }, [value]);

  // We use a JS-side approach for text since AnimatedText requires extra setup
  const [displayValue, setDisplayValue] = React.useState(0);

  useEffect(() => {
    let start = 0;
    const end = Math.abs(value);
    const duration = 900;
    const stepTime = 16; // ~60fps
    const steps = duration / stepTime;
    const increment = end / steps;

    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setDisplayValue(end);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.round(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [value]);

  return (
    <RNText style={style}>
      {displayValue}{suffix}
    </RNText>
  );
};

export const HeroWidget: React.FC<HeroWidgetProps> = ({
  remaining,
  fillPercentage,
  caloriesEaten,
  caloriesBurned,
  targetCalories,
  onEditGoal,
  onCirclePress,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  // ── Card entrance ──────────────────────────────────────────────────────────
  const cardOpacity    = useSharedValue(0);
  const cardTranslateY = useSharedValue(24);
  const cardScale      = useSharedValue(0.96);

  // ── Stats fade-in (staggered) ──────────────────────────────────────────────
  const stat1Opacity    = useSharedValue(0);
  const stat1TranslateX = useSharedValue(20);
  const stat2Opacity    = useSharedValue(0);
  const stat2TranslateX = useSharedValue(20);

  // ── Pulse ring for the circle ──────────────────────────────────────────────
  const pulseScale   = useSharedValue(1);
  const pulseOpacity = useSharedValue(0);

  useEffect(() => {
    // Card enters
    cardOpacity.value    = withTiming(1, { duration: 500, easing: EASE_OUT_EXPO });
    cardTranslateY.value = withSpring(0, SPRING_SNAPPY);
    cardScale.value      = withSpring(1, SPRING_SNAPPY);

    // Stats stagger in
    stat1Opacity.value    = withDelay(300, withTiming(1, { duration: 400 }));
    stat1TranslateX.value = withDelay(300, withSpring(0, SPRING_SNAPPY));
    stat2Opacity.value    = withDelay(440, withTiming(1, { duration: 400 }));
    stat2TranslateX.value = withDelay(440, withSpring(0, SPRING_SNAPPY));

    // Subtle pulse on the ring (repeats 3 times then stops)
    pulseOpacity.value = withDelay(600, withSequence(
      withTiming(0.4, { duration: 400 }),
      withRepeat(
        withSequence(
          withTiming(0.4, { duration: 700 }),
          withTiming(0, { duration: 700 }),
        ),
        3,
        false,
      ),
    ));
    pulseScale.value = withDelay(600, withRepeat(
      withSequence(
        withSpring(1.12, { damping: 10, stiffness: 120 }),
        withSpring(1, { damping: 14, stiffness: 140 }),
      ),
      3,
      false,
    ));
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [
      { translateY: cardTranslateY.value },
      { scale: cardScale.value },
    ],
  }));

  const stat1Style = useAnimatedStyle(() => ({
    opacity: stat1Opacity.value,
    transform: [{ translateX: stat1TranslateX.value }],
  }));

  const stat2Style = useAnimatedStyle(() => ({
    opacity: stat2Opacity.value,
    transform: [{ translateX: stat2TranslateX.value }],
  }));

  const pulseRingStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scale: pulseScale.value }],
  }));

  const ringColor = remaining < 0 ? '#f97316' : theme.colors.primary;

  return (
    <Animated.View
      style={[
        styles.heroCard,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.inputBorder,
        },
        cardStyle,
      ]}
    >
      {/* Pulse ring behind the progress circle */}
      <View style={styles.circleWrapper}>
        <Animated.View
          style={[
            styles.pulseRing,
            { borderColor: ringColor },
            pulseRingStyle,
          ]}
        />
        <TouchableOpacity activeOpacity={0.8} onPress={onCirclePress}>
        <AnimatedCircularProgress
          size={wp('40%')}
          width={wp('3.5%')}
          fill={fillPercentage}
          tintColor={ringColor}
          backgroundColor={theme.colors.inputBorder}
          rotation={0}
          lineCap="round"
        >
          {() => (
            <View style={styles.heroCenterText}>
              {/* Always show total eaten calories */}
              <CountUpText
                value={caloriesEaten}
                style={[
                  styles.heroNumber,
                  {
                    color: theme.colors.text,
                    fontFamily: theme.fonts?.black,
                  },
                ]}
              />
              <RNText
                style={[
                  styles.heroLabel,
                  {
                    color: theme.colors.subText,
                    fontFamily: theme.fonts?.medium,
                  },
                ]}
              >
                kcal eaten
              </RNText>

              {/* Over-limit badge — only visible when exceeded */}
              {remaining < 0 && (
                <View style={styles.overLimitBadge}>
                  <RNText style={[styles.overLimitText, { fontFamily: theme.fonts?.bold }]}>
                    +{Math.abs(remaining)} over
                  </RNText>
                </View>
              )}
            </View>
          )}
        </AnimatedCircularProgress>
        </TouchableOpacity>
      </View>

      <View style={styles.heroStatsRight}>
        {/* ── Goal row with edit pencil ── */}
        <Animated.View style={[styles.miniStatRow, stat1Style]}>
          <View style={[styles.dot, { backgroundColor: theme.colors.primary }]} />
          <View style={{ flex: 1 }}>
            <RNText style={[styles.miniStatLabel, { color: theme.colors.subText }]}>
              DAILY GOAL
            </RNText>
            <View style={styles.goalValueRow}>
              <RNText style={[styles.miniStatValue, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {targetCalories}
              </RNText>
              <TouchableOpacity
                onPress={onEditGoal}
                style={[styles.editGoalBtn, { backgroundColor: theme.colors.primary + '18' }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <Pencil color={theme.colors.primary} size={wp('3.5%')} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        {/* ── Burned stat ── */}
        <Animated.View style={[styles.miniStatRow, stat2Style]}>
          <View style={[styles.dot, { backgroundColor: '#f97316' }]} />
          <View>
            <RNText style={[styles.miniStatLabel, { color: theme.colors.subText }]}>
              {t('Home.burned')}
            </RNText>
            <CountUpText
              value={caloriesBurned}
              style={[
                styles.miniStatValue,
                { color: theme.colors.text, fontFamily: theme.fonts?.bold },
              ]}
            />
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('5%'),
    borderRadius: hp('3%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
  },
  circleWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: wp('40%') + wp('6%'),
    height: wp('40%') + wp('6%'),
    borderRadius: (wp('40%') + wp('6%')) / 2,
    borderWidth: 2,
    zIndex: -1,
  },
  heroCenterText: { alignItems: 'center', justifyContent: 'center' },
  heroNumber: { fontSize: wp('8%') },
  heroLabel: { fontSize: wp('3.2%'), marginTop: -hp('0.3%') },
  overLimitBadge: {
    marginTop: hp('0.6%'),
    backgroundColor: '#ef444420',
    borderRadius: 100,
    paddingHorizontal: wp('2.5%'),
    paddingVertical: hp('0.3%'),
    borderWidth: 1,
    borderColor: '#ef444450',
  },
  overLimitText: {
    color: '#ef4444',
    fontSize: wp('2.8%'),
    textAlign: 'center',
  },
  heroStatsRight: { flex: 1, marginLeft: wp('5%'), gap: hp('2.5%') },
  miniStatRow: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  dot: { width: wp('3%'), height: wp('3%'), borderRadius: wp('1.5%') },
  miniStatLabel: {
    fontSize: wp('3.2%'),
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  miniStatValue: { fontSize: wp('5.5%') },
  goalValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('2%'),
  },
  editGoalBtn: {
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('3.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
