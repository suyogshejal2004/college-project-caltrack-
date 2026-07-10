import React, { useEffect, useRef, useState, useCallback, memo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useAppTheme } from '../../../../theme/ThemeContext';
import { useTranslation } from 'react-i18next';

interface WeekCalendarProps {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
}

const ITEM_WIDTH = wp('14%');
const ITEM_MARGIN = wp('1%');
const ITEM_TOTAL = ITEM_WIDTH + ITEM_MARGIN * 2;

const generateDates = () => {
  const dates: Date[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = -30; i <= 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push(d);
  }
  return dates;
};

// ─── Memoized day cell – only re-renders when selection changes ──────────────
interface DayCellProps {
  item: Date;
  isSelected: boolean;
  isToday: boolean;
  dayName: string;
  onPress: (date: Date) => void;
  primaryColor: string;
  textColor: string;
  subTextColor: string;
  boldFont?: string;
  mediumFont?: string;
}

const DayCell = memo(({
  item, isSelected, isToday, dayName, onPress,
  primaryColor, textColor, subTextColor, boldFont, mediumFont,
}: DayCellProps) => {
  const dayNumber = item.getDate();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress(item)}
      style={[
        styles.dayContainer,
        isSelected ? { backgroundColor: primaryColor } : { backgroundColor: 'transparent' },
      ]}
    >
      <Text style={[
        styles.dayName,
        isSelected
          ? { color: '#fff', fontFamily: boldFont }
          : { color: subTextColor, fontFamily: mediumFont },
      ]}>
        {dayName}
      </Text>
      <Text style={[
        styles.dayNumber,
        isSelected
          ? { color: '#fff', fontFamily: boldFont }
          : { color: textColor, fontFamily: boldFont },
      ]}>
        {dayNumber}
      </Text>
      {isToday && !isSelected && (
        <View style={[styles.todayDot, { backgroundColor: primaryColor }]} />
      )}
    </TouchableOpacity>
  );
});

// ─── Main calendar ───────────────────────────────────────────────────────────
export const WeekCalendar: React.FC<WeekCalendarProps> = ({ selectedDate, onDateSelect }) => {
  const { theme } = useAppTheme();
  const { i18n } = useTranslation();
  const dates = React.useMemo(() => generateDates(), []);
  const flatListRef = useRef<FlatList>(null);
  const isFirstRender = useRef(true);
  const [isReady, setIsReady] = useState(false);

  const todayMs = React.useMemo(() => {
    const t = new Date(); t.setHours(0, 0, 0, 0); return t.getTime();
  }, []);

  // Precompute day names once per language change
  const dayNames = React.useMemo(() => {
    return dates.map(d => {
      try {
        return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(d);
      } catch {
        return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];
      }
    });
  }, [dates, i18n.language]);

  // Stable press handler – won't cause renderItem re-renders
  const handlePress = useCallback((item: Date) => {
    const normalized = new Date(item);
    normalized.setHours(0, 0, 0, 0);
    onDateSelect(normalized);
  }, [onDateSelect]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const index = dates.findIndex(d => d.getTime() === selectedDate.getTime());
    if (index !== -1 && flatListRef.current) {
      flatListRef.current.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    }
  }, [selectedDate, dates]);

  const selectedMs = selectedDate.getTime();

  // renderItem is stable because all volatile values come from extraData/item index
  const renderItem = useCallback(({ item, index }: { item: Date; index: number }) => {
    const ms = item.getTime();
    return (
      <DayCell
        item={item}
        isSelected={ms === selectedMs}
        isToday={ms === todayMs}
        dayName={dayNames[index]}
        onPress={handlePress}
        primaryColor={theme.colors.primary}
        textColor={theme.colors.text}
        subTextColor={theme.colors.subText}
        boldFont={theme.fonts?.bold}
        mediumFont={theme.fonts?.medium}
      />
    );
  }, [selectedMs, todayMs, dayNames, handlePress, theme]);

  const getItemLayout = useCallback((_: any, index: number) => ({
    length: ITEM_TOTAL,
    offset: ITEM_TOTAL * index,
    index,
  }), []);

  const todayIndex = React.useMemo(
    () => dates.findIndex(d => d.getTime() === selectedDate.getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [], // only compute once on mount
  );

  return (
    <View style={[styles.container, { opacity: isReady ? 1 : 0 }]}>
      <FlatList
        ref={flatListRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        data={dates}
        keyExtractor={item => item.toISOString()}
        renderItem={renderItem}
        extraData={selectedMs}          // triggers re-render only when selection changes
        getItemLayout={getItemLayout}
        contentContainerStyle={{ paddingHorizontal: wp('2%') }}
        initialScrollIndex={todayIndex}
        onScrollToIndexFailed={info => {
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({ index: info.index, animated: false, viewPosition: 0.5 });
          }, 100);
        }}
        onLayout={() => {
          const index = dates.findIndex(d => d.getTime() === selectedDate.getTime());
          if (index !== -1 && flatListRef.current) {
            flatListRef.current.scrollToIndex({ index, animated: false, viewPosition: 0.5 });
          }
          setTimeout(() => setIsReady(true), 50);
        }}
        windowSize={5}
        maxToRenderPerBatch={10}
        initialNumToRender={10}
        removeClippedSubviews
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: hp('9%'),
    marginBottom: hp('1%'),
  },
  dayContainer: {
    width: ITEM_WIDTH,
    height: hp('8.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: wp('4%'),
    marginHorizontal: ITEM_MARGIN,
  },
  dayName: {
    fontSize: wp('3.5%'),
    marginBottom: hp('0.5%'),
    textTransform: 'capitalize',
  },
  dayNumber: {
    fontSize: wp('4.5%'),
  },
  todayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
    position: 'absolute',
    bottom: hp('1%'),
  },
});
