import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableWithoutFeedback } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { RangePeriod } from '../hooks/useInsightsData';

interface PremiumSegmentedControlProps {
  options: { key: RangePeriod; label: string }[];
  selectedOption: RangePeriod;
  onSelect: (option: RangePeriod) => void;
  theme: any;
}

export const PremiumSegmentedControl: React.FC<PremiumSegmentedControlProps> = ({
  options,
  selectedOption,
  onSelect,
  theme,
}) => {
  const selectedIndex = options.findIndex((opt) => opt.key === selectedOption);
  const slideProgress = useSharedValue(selectedIndex);

  useEffect(() => {
    slideProgress.value = withSpring(selectedIndex, {
      damping: 20,
      stiffness: 200,
    });
  }, [selectedIndex, slideProgress]);

  const SEGMENT_WIDTH = (wp('90%') - wp('2%')) / options.length;

  const indicatorStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: slideProgress.value * SEGMENT_WIDTH }],
      width: SEGMENT_WIDTH,
    };
  });

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.segmentBg, borderColor: theme.colors.border }]}>
      <Animated.View style={[styles.indicator, indicatorStyle]}>
        <LinearGradient
          colors={['#ff7b00', '#f95d00']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.indicatorGradient}
        />
      </Animated.View>
      {options.map((option) => {
        const isSelected = selectedOption === option.key;
        return (
          <TouchableWithoutFeedback
            key={option.key}
            onPress={() => onSelect(option.key)}
          >
            <View style={styles.segment}>
              <Text
                style={[
                  styles.label,
                  {
                    color: isSelected ? '#ffffff' : theme.colors.subText,
                    fontFamily: isSelected ? theme.fonts?.bold : theme.fonts?.medium,
                  },
                ]}
              >
                {option.label}
              </Text>
            </View>
          </TouchableWithoutFeedback>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: hp('6%'),
    borderRadius: hp('3%'),
    padding: wp('1%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
    width: wp('90%'),
    alignSelf: 'center',
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: wp('1%'),
    left: wp('1%'),
    bottom: wp('1%'),
    borderRadius: hp('2.5%'),
    shadowColor: '#f95d00',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  indicatorGradient: {
    flex: 1,
    borderRadius: hp('2.5%'),
  },
  segment: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  label: {
    fontSize: wp('4%'),
  },
});
