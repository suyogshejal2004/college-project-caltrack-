import React, { useEffect } from 'react';
import { G, Rect, Text as SvgText, LinearGradient, Stop, Defs, Line } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

interface AnimatedBarProps {
  x: number;
  y: number;
  width: number;
  height: number;
  chartHeight: number;
  paddingTop: number;
  isActive: boolean;
  color: string;
  label: string;
  subText: string;
  fontSize: number;
  textY: number;
  delay?: number;
  gradientId: string;
  inactiveColor: string;
  onPress?: () => void;
  opacity?: number;
}

export const AnimatedBar: React.FC<AnimatedBarProps> = ({
  x,
  y,
  width,
  height,
  chartHeight,
  paddingTop,
  isActive,
  color,
  label,
  subText,
  fontSize,
  textY,
  delay = 0,
  gradientId,
  inactiveColor,
  onPress,
  opacity = 1,
}) => {
  const animatedHeight = useSharedValue(isActive ? 2 : 2); // Start at minimum height
  const animatedY = useSharedValue(paddingTop + chartHeight - 2); // Start at bottom

  useEffect(() => {
    if (isActive) {
      animatedHeight.value = withDelay(
        delay,
        withTiming(height, { duration: 800, easing: Easing.out(Easing.cubic) })
      );
      animatedY.value = withDelay(
        delay,
        withTiming(y, { duration: 800, easing: Easing.out(Easing.cubic) })
      );
    } else {
      animatedHeight.value = 2;
      animatedY.value = paddingTop + chartHeight - 2;
    }
  }, [isActive, height, y, delay, animatedHeight, animatedY, paddingTop, chartHeight]);

  const animatedProps = useAnimatedProps(() => {
    return {
      height: animatedHeight.value,
      y: animatedY.value,
    };
  });

  return (
    <G onPress={onPress}>
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={color} stopOpacity={1} />
          <Stop offset="100%" stopColor={color} stopOpacity={0.6} />
        </LinearGradient>
      </Defs>
      <AnimatedRect
        x={x}
        width={width}
        rx={width / 2}
        ry={width / 2}
        fill={isActive ? `url(#${gradientId})` : inactiveColor}
        animatedProps={animatedProps}
        opacity={opacity}
      />
      {label && (
        <>
          <Line
            x1={x + width / 2 - 6}
            y1={textY - 10}
            x2={x + width / 2 + 6}
            y2={textY - 10}
            stroke={subText}
            strokeWidth={2}
            opacity={0.3}
            strokeLinecap="round"
          />
          <SvgText
            x={x + width / 2}
            y={textY}
            fontSize={fontSize}
            fill={subText}
            textAnchor="middle"
          >
            {label}
          </SvgText>
        </>
      )}
    </G>
  );
};
