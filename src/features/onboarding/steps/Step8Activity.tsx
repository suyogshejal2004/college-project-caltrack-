import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';

import { useAppTheme } from '../../../theme/ThemeContext';

interface Step8Props {
  // 🚨 Simple string instead of an array!
  data: { activity_level: string };
  updateData: (key: string, value: any) => void;
}

const ACTIVITY_OPTIONS = [
  { id: 'sedentary', emoji: '🛋️', labelKey: 'Onboarding.activitySedentary' },
  { id: 'lightly_active', emoji: '🚶', labelKey: 'Onboarding.activityLightly' },
  {
    id: 'moderately_active',
    emoji: '🏃',
    labelKey: 'Onboarding.activityModerately',
  },
  { id: 'very_active', emoji: '🏋️', labelKey: 'Onboarding.activityVery' },
  { id: 'super_active', emoji: '💪', labelKey: 'Onboarding.activitySuper' },
];

const Step8Activity: React.FC<Step8Props> = ({ data, updateData }) => {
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
        {t('Onboarding.step8Title')}
        <Text style={{ color: theme.colors.primary }}>
          {t('Onboarding.step8Highlight')}
        </Text>
        {t('Onboarding.step8Suffix')}
      </Text>

      <View style={styles.listContainer}>
        {ACTIVITY_OPTIONS.map(option => {
          // 🚨 Single-select check
          const isSelected = data.activity_level === option.id;

          return (
            <TouchableOpacity
              key={option.id}
              activeOpacity={0.8}
              // 🚨 Simply overwrite the string in state when tapped
              onPress={() => updateData('activity_level', option.id)}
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

export default Step8Activity;
