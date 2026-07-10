import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../../../../utils/animations';

// ─── Types ────────────────────────────────────────────────────────────────────

interface MacroData {
  eaten: number;
  total: number;
  color: string;
}

interface DailyMacrosProps {
  macros: {
    carbs: MacroData;
    protein: MacroData;
    fat: MacroData;
  };
}

// ─── Animated SVG Circle ──────────────────────────────────────────────────────

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Fixed measurements — never use wp() for stroke width, it gets too thick
const STROKE_WIDTH  = 7;                        // thin, clean stroke in dp

// ─── Single Circular Ring Card ────────────────────────────────────────────────

const MacroRingItem = ({
  title,
  data,
  theme,
  delay = 0,
}: {
  title: string;
  data: MacroData;
  theme: any;
  delay?: number;
}) => {
  // Compute dynamically to avoid NaN on early module load
  const RING_SIZE     = wp('27%');
  const RADIUS        = (RING_SIZE / 2) - (STROKE_WIDTH / 2) - 1;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const percentage = data.total > 0 ? Math.min(data.eaten / data.total, 1) : 0;
  const targetOffset = CIRCUMFERENCE * (1 - percentage);

  const strokeOffset = useSharedValue(0);
  const opacity      = useSharedValue(1);
  const translateY   = useSharedValue(0);

  useEffect(() => {
    // initialize immediately to avoid blank frame
    strokeOffset.value = CIRCUMFERENCE;
    
    // animate in
    opacity.value    = withDelay(delay, withTiming(1, { duration: 400, easing: EASE_OUT_EXPO }));
    translateY.value = withDelay(delay, withSpring(0, SPRING_SNAPPY));
    strokeOffset.value = withDelay(
      delay + 150,
      withTiming(targetOffset, { duration: 900, easing: EASE_OUT_EXPO }),
    );
  }, [percentage, delay, CIRCUMFERENCE, targetOffset]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: strokeOffset.value,
  }));

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  // Track background ring — darker on dark, subtle on light
  const trackColor = theme.isDark
    ? 'rgba(255,255,255,0.10)'
    : 'rgba(0,0,0,0.08)';

  const cx = RING_SIZE / 2;
  const cy = RING_SIZE / 2;

  return (
    <Animated.View style={[styles.ringItem, containerStyle]}>
      {/* SVG Ring — positioned absolute behind center text */}
      <View style={[styles.ringWrapper, { width: RING_SIZE, height: RING_SIZE }]}>
        <Svg
          width={RING_SIZE}
          height={RING_SIZE}
          style={styles.svgBase}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
        >
          {/* Track (faint background ring) */}
          <Circle
            cx={cx}
            cy={cy}
            r={RADIUS}
            stroke={trackColor}
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />
          {/* Animated progress arc */}
          <AnimatedCircle
            cx={cx}
            cy={cy}
            r={RADIUS}
            stroke={data.color}
            strokeWidth={STROKE_WIDTH}
            fill="none"
            strokeDasharray={CIRCUMFERENCE}
            animatedProps={animatedProps}
            strokeLinecap="round"
            rotation="-90"
            origin={`${cx}, ${cy}`}
          />
        </Svg>

        {/* Center text — sits on top of SVG */}
        <View style={styles.ringCenter}>
          <Text style={[styles.ringValue, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {data.eaten}g
          </Text>
          <Text style={[styles.ringTotal, { color: theme.colors.subText }]}>
            of {data.total}g
          </Text>
        </View>
      </View>

      {/* Macro name below ring */}
      <Text style={[styles.ringLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
        {title}
      </Text>
    </Animated.View>
  );
};

// ─── Container ────────────────────────────────────────────────────────────────

export const DailyMacros: React.FC<DailyMacrosProps> = ({ macros }) => {
  const { theme, isDarkMode } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  const headerOpacity = useSharedValue(0);
  useEffect(() => {
    headerOpacity.value = withTiming(1, { duration: 500, easing: EASE_OUT_EXPO });
  }, []);

  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
  }));

  // Inject isDarkMode into theme so MacroRingItem can use it
  const enrichedTheme = { ...theme, isDark: isDarkMode };

  return (
    <View style={styles.container}>
      {/* ── Card ── */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.inputBorder,
          },
        ]}
      >
        {/* Header row */}
        <Animated.View style={[styles.cardHeader, headerStyle]}>
          <Text
            style={[
              styles.cardTitle,
              { color: theme.colors.text, fontFamily: theme.fonts?.bold },
            ]}
          >
            {t('Home.dailyMacros')}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate(ScreenNames.DailyMacrosDetailScreen)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={[styles.viewDetails, { color: '#FF7A00' }]}>
              View details
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Three rings row */}
        <View style={styles.ringsRow}>
          <MacroRingItem
            title={t('Home.protein')}
            data={macros.protein}
            theme={enrichedTheme}
            delay={0}
          />
          <MacroRingItem
            title={t('Home.carbs')}
            data={macros.carbs}
            theme={enrichedTheme}
            delay={100}
          />
          <MacroRingItem
            title={t('Home.fat')}
            data={macros.fat}
            theme={enrichedTheme}
            delay={200}
          />
        </View>
      </View>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    marginBottom: hp('3%'),
  },
  card: {
    borderRadius: hp('2%'),
    borderWidth: 1,
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('2%'),
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('2.5%'),
  },
  cardTitle: {
    fontSize: wp('4.8%'),
  },
  viewDetails: {
    fontSize: wp('3.8%'),
    fontWeight: '600',
  },

  // Rings row — evenly spaced, centred vertically
  ringsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingBottom: hp('1%'),
  },
  ringItem: {
    alignItems: 'center',
    gap: hp('0.8%'),
  },
  // Wrapper must match the SVG dimensions exactly so text centres correctly
  ringWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  svgBase: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: {
    fontSize: wp('4.4%'),
    lineHeight: wp('5.2%'),
    includeFontPadding: false,
  },
  ringTotal: {
    fontSize: wp('2.6%'),
    opacity: 0.75,
    includeFontPadding: false,
  },
  ringLabel: {
    fontSize: wp('3.5%'),
  },
});
