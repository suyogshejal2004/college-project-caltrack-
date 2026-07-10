import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';

interface DateNavigatorProps {
  rangeLabel: string;
  onPrevious: () => void;
  onNext: () => void;
  canGoForward: boolean;
  theme: any;
}

export const DateNavigator: React.FC<DateNavigatorProps> = ({
  rangeLabel,
  onPrevious,
  onNext,
  canGoForward,
  theme,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={onPrevious}
        style={[styles.button, { backgroundColor: theme.colors.surfaceElevated }]}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <ChevronLeft color={theme.colors.text} size={wp('5%')} />
      </TouchableOpacity>

      <View style={styles.labelContainer}>
        <Calendar color={theme.colors.subText} size={wp('4%')} style={{ marginRight: wp('2%') }} />
        <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
          {rangeLabel}
        </Text>
      </View>

      <TouchableOpacity
        onPress={canGoForward ? onNext : undefined}
        style={[
          styles.button,
          { backgroundColor: theme.colors.surfaceElevated },
          !canGoForward && styles.disabled,
        ]}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        activeOpacity={canGoForward ? 0.7 : 1}
      >
        <ChevronRight color={theme.colors.text} size={wp('5%')} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    marginBottom: hp('2%'),
    marginTop: hp('1%'),
  },
  button: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('4.5%'),
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  disabled: {
    opacity: 0.3,
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontSize: wp('4%'),
  },
});
