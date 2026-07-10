import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';

import { useAppTheme } from '../../../theme/ThemeContext';

interface Step7Props {
  data: { goals: string[] };
  updateData: (key: string, value: any) => void;
}

const GOAL_OPTIONS = [
  { id: 'lose_fat', emoji: '🔥', labelKey: 'Onboarding.goalLoseFat' },
  { id: 'lose_weight', emoji: '📉', labelKey: 'Onboarding.goalLoseWeight' }, // Swapped emoji to a chart so it looks different from Lose Fat
  { id: 'gain_muscle', emoji: '💪', labelKey: 'Onboarding.goalGainMuscle' },
  {
    id: 'maintain_weight',
    emoji: '⚖️',
    labelKey: 'Onboarding.goalMaintainWeight',
  },
  { id: 'boost_energy', emoji: '⚡', labelKey: 'Onboarding.goalBoostEnergy' },
  {
    id: 'improve_nutrition',
    emoji: '🥗',
    labelKey: 'Onboarding.goalImproveNutrition',
  },
  { id: 'gain_weight', emoji: '🎈', labelKey: 'Onboarding.goalGainWeight' },
];

// 🚨 Lose Fat is now mutually exclusive with the other main scale goals
const CONFLICTING_WEIGHT_GOALS = [
  'lose_fat',
  'lose_weight',
  'maintain_weight',
  'gain_weight',
];

const Step7Goal: React.FC<Step7Props> = ({ data, updateData }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const handleToggleGoal = (goalId: string) => {
    let updatedGoals = [...data.goals];

    if (updatedGoals.includes(goalId)) {
      updatedGoals = updatedGoals.filter(id => id !== goalId);
    } else {
      if (CONFLICTING_WEIGHT_GOALS.includes(goalId)) {
        updatedGoals = updatedGoals.filter(
          id => !CONFLICTING_WEIGHT_GOALS.includes(id),
        );
      }
      updatedGoals.push(goalId);
    }

    updateData('goals', updatedGoals);
  };

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontFamily: theme.fonts?.black },
        ]}
      >
        {t('Onboarding.step7Title')}
        <Text style={{ color: theme.colors.primary }}>
          {t('Onboarding.step7Highlight')}
        </Text>
        {t('Onboarding.step7Suffix')}
      </Text>

      <View style={styles.listContainer}>
        {GOAL_OPTIONS.map(option => {
          const isSelected = data.goals.includes(option.id);

          return (
            <TouchableOpacity
              key={option.id}
              activeOpacity={0.8}
              onPress={() => handleToggleGoal(option.id)}
              style={[
                styles.card,
                {
                  backgroundColor: isSelected
                    ? 'transparent'
                    : theme.colors.card,
                  borderColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.inputBorder,
                  borderWidth: 1.5,
                },
              ]}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.emoji}>{option.emoji}</Text>
                <Text
                  style={[
                    styles.cardText,
                    {
                      color: theme.colors.text,
                      fontFamily: isSelected
                        ? theme.fonts?.bold
                        : theme.fonts?.medium,
                    },
                  ]}
                >
                  {t(option.labelKey)}
                </Text>
              </View>

              {isSelected && (
                <Check
                  color={theme.colors.primary}
                  size={wp('6%')}
                  strokeWidth={3}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingBottom: hp('4%'),
  },
  title: {
    fontSize: wp('8%'),
    marginTop: hp('4%'),
    marginBottom: hp('4%'),
    textAlign: 'center',
    paddingHorizontal: wp('5%'),
  },
  listContainer: {
    paddingBottom: hp('4%'),
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp('2.5%'),
    paddingHorizontal: wp('5%'),
    borderRadius: hp('1.5%'),
    marginBottom: hp('1.5%'),
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emoji: {
    fontSize: wp('6%'),
    marginRight: wp('4%'),
  },
  cardText: {
    fontSize: wp('4.5%'),
  },
});

export default Step7Goal;
