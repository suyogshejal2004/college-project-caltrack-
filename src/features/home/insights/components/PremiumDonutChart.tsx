import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Circle, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
  withDelay,
} from 'react-native-reanimated';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface PremiumDonutChartProps {
  carbsPct: number;
  proteinPct: number;
  fatPct: number;
  theme: any;
  centerIcon: React.ReactNode;
}

const COLORS = {
  carbs: ['#60a5fa', '#2563eb'], // Blue gradient
  protein: ['#fbbf24', '#d97706'], // Amber gradient
  fat: ['#f87171', '#dc2626'], // Red gradient
};

export const PremiumDonutChart: React.FC<PremiumDonutChartProps> = ({
  carbsPct,
  proteinPct,
  fatPct,
  theme,
  centerIcon,
}) => {
  const SIZE = wp('45%');
  const STROKE_WIDTH = wp('8%');
  const RADIUS = (SIZE - STROKE_WIDTH) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const carbsProgress = useSharedValue(0);
  const proteinProgress = useSharedValue(0);
  const fatProgress = useSharedValue(0);

  useEffect(() => {
    carbsProgress.value = withDelay(300, withTiming(carbsPct / 100, { duration: 1000, easing: Easing.out(Easing.cubic) }));
    proteinProgress.value = withDelay(400, withTiming(proteinPct / 100, { duration: 1000, easing: Easing.out(Easing.cubic) }));
    fatProgress.value = withDelay(500, withTiming(fatPct / 100, { duration: 1000, easing: Easing.out(Easing.cubic) }));
  }, [carbsPct, proteinPct, fatPct, carbsProgress, proteinProgress, fatProgress]);

  const carbsProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - carbsProgress.value),
  }));

  const proteinProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - proteinProgress.value),
  }));

  const fatProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - fatProgress.value),
  }));

  const carbsOffset = 0;
  const proteinOffset = carbsPct / 100 * CIRCUMFERENCE;
  const fatOffset = (carbsPct + proteinPct) / 100 * CIRCUMFERENCE;

  // Calculate label positions
  const getCoordinatesForPercent = (percent: number, offsetPercent: number) => {
    const totalPercent = offsetPercent + percent / 2;
    // We subtract PI/2 because the SVG is rotated -90 degrees, so 0 is at the top
    const angle = 2 * Math.PI * totalPercent - Math.PI / 2;
    const x = Math.cos(angle) * RADIUS;
    const y = Math.sin(angle) * RADIUS;
    return { x, y };
  };

  const carbsLabelPos = getCoordinatesForPercent(carbsPct / 100, 0);
  const proteinLabelPos = getCoordinatesForPercent(proteinPct / 100, carbsPct / 100);
  const fatLabelPos = getCoordinatesForPercent(fatPct / 100, (carbsPct + proteinPct) / 100);

  return (
    <View style={styles.container}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Defs>
          <LinearGradient id="gradCarbs" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={COLORS.carbs[0]} />
            <Stop offset="1" stopColor={COLORS.carbs[1]} />
          </LinearGradient>
          <LinearGradient id="gradProtein" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={COLORS.protein[0]} />
            <Stop offset="1" stopColor={COLORS.protein[1]} />
          </LinearGradient>
          <LinearGradient id="gradFat" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={COLORS.fat[0]} />
            <Stop offset="1" stopColor={COLORS.fat[1]} />
          </LinearGradient>
          
          <LinearGradient id="gradCenter" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.colors.cardGradientStart} />
            <Stop offset="1" stopColor={theme.colors.cardGradientEnd} />
          </LinearGradient>
        </Defs>

        <G rotation="-90" origin={`${SIZE / 2}, ${SIZE / 2}`}>
          {/* Background circle */}
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={theme.colors.border}
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />

          {/* Carbs Arc */}
          {carbsPct > 0 && (
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="url(#gradCarbs)"
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE}
              strokeLinecap="round"
              animatedProps={carbsProps}
            />
          )}

          {/* Protein Arc */}
          {proteinPct > 0 && (
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="url(#gradProtein)"
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE}
              strokeLinecap="round"
              strokeDashoffsetOrigin={-proteinOffset}
              animatedProps={proteinProps}
              rotation={carbsPct * 3.6} // 3.6 = 360 / 100
              origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          )}

          {/* Fat Arc */}
          {fatPct > 0 && (
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke="url(#gradFat)"
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE}
              strokeLinecap="round"
              animatedProps={fatProps}
              rotation={(carbsPct + proteinPct) * 3.6}
              origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          )}
          
          {/* Center styling for depth */}
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS - STROKE_WIDTH / 2 - 2}
            fill="url(#gradCenter)"
          />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS - STROKE_WIDTH / 2}
            stroke={theme.colors.border}
            strokeWidth={2}
            fill="none"
            opacity={0.3}
          />
        </G>
      </Svg>
      
      <View style={styles.centerIconContainer}>
        {centerIcon}
      </View>

      {/* Floating Labels */}
      {carbsPct >= 5 && (
        <View style={[styles.labelBadge, { transform: [{ translateX: carbsLabelPos.x }, { translateY: carbsLabelPos.y }] }]}>
          <Text style={styles.labelText}>{carbsPct}%</Text>
        </View>
      )}
      {proteinPct >= 5 && (
        <View style={[styles.labelBadge, { transform: [{ translateX: proteinLabelPos.x }, { translateY: proteinLabelPos.y }] }]}>
          <Text style={styles.labelText}>{proteinPct}%</Text>
        </View>
      )}
      {fatPct >= 5 && (
        <View style={[styles.labelBadge, { transform: [{ translateX: fatLabelPos.x }, { translateY: fatLabelPos.y }] }]}>
          <Text style={styles.labelText}>{fatPct}%</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerIconContainer: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    backgroundColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  labelBadge: {
    position: 'absolute',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 8,
    // The exact background matching the screenshot isn't just one color, it's mostly transparent text
  },
  labelText: {
    color: '#ffffff',
    fontSize: wp('2.8%'),
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
