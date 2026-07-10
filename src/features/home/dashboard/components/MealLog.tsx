import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Image, ImageSourcePropType } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
} from 'react-native-reanimated';
import { Pressable } from 'react-native';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { navigate } from '../../../../navigation/NavUtils/NavigationUtils';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { SPRING_SNAPPY, SPRING_BOUNCY, EASE_OUT_EXPO } from '../../../../utils/animations';

// ─── Meal icon PNG map ────────────────────────────────────────────────────────
const MEAL_ICONS: Record<string, ImageSourcePropType> = {
  breakfast: require('../../../../assets/icons/brekfast.png'),
  lunch:     require('../../../../assets/icons/lunch.png'),
  dinner:    require('../../../../assets/icons/Dinner.png'),
  snacks:    require('../../../../assets/icons/snacks.png'),
};

export interface Meal {
  id: string;
  nameKey: string;
  name: string;
  desc: string;
  eaten: number;
  total: number;
  emoji: string;
}

interface MealLogProps {
  meals: Meal[];
}

// ─── Single animated meal card ────────────────────────────────────────────────

const AnimatedMealCard: React.FC<{ meal: Meal; index: number; theme: any }> = ({
  meal,
  index,
  theme,
}) => {
  const { t } = useTranslation();
  
  // ⚠️ Compute inside component to avoid NaN during early module execution
  const BAR_HEIGHT      = hp('0.6%');
  const BAR_RADIUS      = hp('0.3%');
  const CARD_RADIUS     = hp('2.5%');
  const EMOJI_SIZE      = wp('14%');
  const EMOJI_RADIUS    = hp('2%');
  const percentage    = meal.total > 0 ? Math.min((meal.eaten / meal.total) * 100, 100) : 0;
  const isOverBudget  = meal.eaten > meal.total;
  const progressColor = isOverBudget ? '#f97316' : theme.colors.primary;

  // Entrance
  const opacity    = useSharedValue(0);
  const translateX = useSharedValue(-28);
  const scale      = useSharedValue(0.95);

  // Bar
  const barWidth   = useSharedValue(0);

  // Press feedback
  const pressScale = useSharedValue(1);

  const entryDelay = index * 90;

  useEffect(() => {
    opacity.value    = withDelay(entryDelay, withTiming(1, { duration: 380, easing: EASE_OUT_EXPO }));
    translateX.value = withDelay(entryDelay, withSpring(0, SPRING_SNAPPY));
    scale.value      = withDelay(entryDelay, withSpring(1, SPRING_SNAPPY));
    barWidth.value   = withDelay(entryDelay + 250, withTiming(percentage, { duration: 850, easing: EASE_OUT_EXPO }));
  }, [percentage, entryDelay]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }, { scale: scale.value }],
  }));

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  // ⚠️ Pre-computed constants only — no hp()/wp() inside worklets
  const barStyle = useAnimatedStyle(() => ({
    width: `${barWidth.value}%`,
    height: '100%',
    borderRadius: BAR_RADIUS,
    backgroundColor: progressColor,
  }));

  const handlePressIn  = () => { pressScale.value = withSpring(0.97, { damping: 20, stiffness: 400 }); };
  const handlePressOut = () => { pressScale.value = withSpring(1, SPRING_BOUNCY); };

  return (
    <Animated.View style={[cardStyle, pressStyle]}>
      <Pressable
        onPress={() =>
          navigate(ScreenNames.MealLogDetailScreen, {
            mealName: meal.name,
            mealNameKey: meal.nameKey,
            mealEmoji: meal.emoji,
            mealTotal: meal.total,
          })
        }
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.mealCard,
          { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder, borderRadius: CARD_RADIUS },
        ]}
      >
        <View style={[styles.mealIconWrapper, { backgroundColor: theme.colors.background, width: EMOJI_SIZE, height: EMOJI_SIZE, borderRadius: EMOJI_RADIUS }]}>
          {MEAL_ICONS[meal.nameKey] ? (
            <Image
              source={MEAL_ICONS[meal.nameKey]}
              style={[styles.mealIconImage, { borderRadius: EMOJI_RADIUS }]}
              resizeMode="cover"
            />
          ) : (
            <Text style={{ fontSize: wp('7%') }}>{meal.emoji}</Text>
          )}
        </View>

        <View style={styles.mealInfo}>
          <Text style={[styles.mealName, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {t(`Home.${meal.nameKey}`)}
          </Text>

          <View style={styles.progressContainer}>
            <View style={styles.progressTextRow}>
              <Text style={[styles.mealDesc, { color: theme.colors.subText }]}>
                {meal.desc}
              </Text>
              <Text
                style={[
                  styles.progressNumbers,
                  { color: isOverBudget ? '#f97316' : theme.colors.subText, fontFamily: theme.fonts?.medium },
                ]}
              >
                {meal.eaten} / {meal.total} kcal
              </Text>
            </View>

            <View style={[styles.progressBarBg, { backgroundColor: theme.colors.inputBorder, height: BAR_HEIGHT, borderRadius: BAR_RADIUS }]}>
              <Animated.View style={barStyle} />
            </View>
          </View>
        </View>

        <View style={styles.mealRightSide}>
          <ChevronRight color={theme.colors.subText} size={wp('6%')} />
        </View>
      </Pressable>
    </Animated.View>
  );
};

// ─── Container ────────────────────────────────────────────────────────────────

export const MealLog: React.FC<MealLogProps> = ({ meals }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const headerOpacity = useSharedValue(0);
  const headerY       = useSharedValue(10);

  useEffect(() => {
    headerOpacity.value = withTiming(1, { duration: 450, easing: EASE_OUT_EXPO });
    headerY.value       = withSpring(0, SPRING_SNAPPY);
  }, []);

  const headerStyle = useAnimatedStyle(() => ({
    opacity:   headerOpacity.value,
    transform: [{ translateY: headerY.value }],
  }));

  return (
    <View>
      <Animated.View style={[styles.sectionHeader, headerStyle]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
          {t('Home.mealLog')}
        </Text>
      </Animated.View>

      <View style={styles.mealsContainer}>
        {meals.map((meal, index) => (
          <AnimatedMealCard key={meal.id} meal={meal} index={index} theme={theme} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('2%') },
  sectionTitle:   { fontSize: wp('5%') },
  mealsContainer: { gap: hp('1.5%') },
  mealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3.5%'),
    borderWidth: 1,
  },
  mealIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
    overflow: 'hidden',
  },
  mealIconImage: {
    width: '100%',
    height: '100%',
  },
  mealInfo:         { flex: 1, justifyContent: 'center', marginRight: wp('3%') },
  mealName:         { fontSize: wp('4.5%'), marginBottom: hp('0.5%') },
  progressContainer: { marginTop: hp('0.2%') },
  progressTextRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp('0.8%') },
  mealDesc:         { fontSize: wp('3.2%'), flex: 1 },
  progressNumbers:  { fontSize: wp('3%') },
  progressBarBg:    { width: '100%', overflow: 'hidden' },
  mealRightSide:    { alignItems: 'flex-end', justifyContent: 'center', paddingLeft: wp('2%') },
});
