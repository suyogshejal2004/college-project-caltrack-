import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';

interface AnimatedStatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  color: string;
  gradientColors: string[];
  theme: any;
  delay?: number;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.35;
const CARD_HEIGHT = hp('18%');

export const AnimatedStatCard: React.FC<AnimatedStatCardProps> = ({
  icon,
  label,
  value,
  unit,
  color,
  theme,
  delay = 0,
}) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);
  const scale = useSharedValue(0.9);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) })
    );
    translateY.value = withDelay(
      delay,
      withSpring(0, { damping: 15, stiffness: 100 })
    );
    scale.value = withDelay(
      delay,
      withSpring(1, { damping: 15, stiffness: 100 })
    );
  }, [delay, opacity, translateY, scale]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      transform: [
        { translateY: translateY.value },
        { scale: scale.value },
      ],
    };
  });

  // Calculate subtle gradient colors based on theme and base color
  const isDark = theme.colors.background.toLowerCase() === '#050a1f' || theme.colors.background.toLowerCase() === '#0f172a' || theme.colors.background.toLowerCase() === '#080f1b' || theme.colors.background.toLowerCase() === '#030712';
  const bgTop = isDark ? color + '15' : '#ffffff';
  const bgBottom = isDark ? color + '35' : color + '05'; 
  const borderColor = isDark ? color + '50' : theme.colors.border;

  return (
    <Animated.View style={[styles.container, animatedStyle, !isDark && { shadowColor: color, shadowOpacity: 0.1, elevation: 4 }]}>
      <LinearGradient
        colors={[bgTop, bgBottom]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[
          styles.gradient,
          { borderColor: borderColor, borderWidth: 1 },
        ]}
      >
        <View style={styles.content}>
          <View style={[styles.iconContainer, { borderColor: color + '40' }]}>
            <LinearGradient
              colors={[color + '30', color + '05']}
              style={styles.iconGradient}
            >
              {icon}
            </LinearGradient>
          </View>
          
          <Text style={[styles.value, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {value}
          </Text>
          <Text style={[styles.unit, { color: color, fontFamily: theme.fonts?.bold }]}>{unit}</Text>
          
          <View style={{ flex: 1 }} />
          
          <Text style={[styles.label, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            {label}
          </Text>
        </View>

        {/* Decorative Wave at the very bottom */}
        <View style={styles.waveContainer}>
          <Svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
            <Path
              d="M0 25 C 30 15, 70 35, 100 25 L 100 40 L 0 40 Z"
              fill={color}
              opacity={isDark ? 0.4 : 0.2}
            />
            <Path
              d="M0 30 C 40 40, 60 10, 100 30 L 100 40 L 0 40 Z"
              fill={color}
              opacity={isDark ? 0.8 : 0.6}
            />
          </Svg>
        </View>
      </LinearGradient>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    marginRight: wp('3.5%'),
    borderRadius: wp('4.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  gradient: {
    flex: 1,
    borderRadius: wp('4.5%'),
    overflow: 'hidden',
  },
  content: {
    padding: wp('4%'),
    flex: 1,
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  iconContainer: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('4.5%'),
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: hp('1.5%'),
  },
  iconGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: wp('6%'),
    lineHeight: wp('7%'),
    marginBottom: 2,
  },
  unit: {
    fontSize: wp('3%'),
    marginBottom: hp('1%'),
  },
  label: {
    fontSize: wp('3%'),
  },
  waveContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: hp('6%'),
    zIndex: 1,
  },
});
