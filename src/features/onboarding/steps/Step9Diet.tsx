import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';

import { useAppTheme } from '../../../theme/ThemeContext';

interface Step9Props {
  data: { diet_type: string };
  updateData: (key: string, value: any) => void;
}

const DIET_OPTIONS = [
  { id: 'balanced', emoji: '🥗', labelKey: 'Onboarding.dietBalanced' },
  { id: 'high_protein', emoji: '🍗', labelKey: 'Onboarding.dietHighProtein' },
  { id: 'low_carb', emoji: '🥩', labelKey: 'Onboarding.dietLowCarb' },
  { id: 'vegetarian', emoji: '🥕', labelKey: 'Onboarding.dietVegetarian' },
  { id: 'vegan', emoji: '🌿', labelKey: 'Onboarding.dietVegan' },
  { id: 'keto', emoji: '🥑', labelKey: 'Onboarding.dietKeto' },
  {
    id: 'mediterranean',
    emoji: '🍅',
    labelKey: 'Onboarding.dietMediterranean',
  },
];

const Step9Diet: React.FC<Step9Props> = ({ data, updateData }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontFamily: theme.fonts?.black },
        ]}
      >
        {t('Onboarding.step9Title')}
        <Text style={{ color: theme.colors.primary }}>
          {t('Onboarding.step9Highlight')}
        </Text>
        {t('Onboarding.step9Suffix')}
      </Text>

      <View style={styles.listContainer}>
        {DIET_OPTIONS.map(option => {
          const isSelected = data.diet_type === option.id;

          return (
            <TouchableOpacity
              key={option.id}
              activeOpacity={0.8}
              onPress={() => updateData('diet_type', option.id)}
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
  container: { flex: 1 },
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

export default Step9Diet;
