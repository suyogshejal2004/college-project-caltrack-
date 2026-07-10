import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Path, Line } from 'react-native-svg';

import { useAppTheme } from '../../../theme/ThemeContext';

// ─── CUSTOM ICONS (Mars & Venus) ───
const MaleIcon = ({ color }: { color: string }) => (
  <Svg
    width={wp('10%')}
    height={wp('10%')}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Circle cx="10" cy="14" r="6" />
    <Path d="M14.2 9.8 21 3" />
    <Path d="M15 3h6v6" />
  </Svg>
);

const FemaleIcon = ({ color }: { color: string }) => (
  <Svg
    width={wp('10%')}
    height={wp('10%')}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Circle cx="12" cy="10" r="6" />
    <Line x1="12" y1="16" x2="12" y2="22" />
    <Line x1="9" y1="19" x2="15" y2="19" />
  </Svg>
);

interface Step2Props {
  data: { gender: string; [key: string]: any };
  updateData: (key: string, value: any) => void;
}

const Step2Gender: React.FC<Step2Props> = ({ data, updateData }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  // Premium Pink color for Female selection
  const PINK_COLOR = '#FF4081';

  return (
    <View style={styles.container}>
      {/* ─── TITLE WITH PRIMARY HIGHLIGHT ─── */}
      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontFamily: theme.fonts?.black },
        ]}
      >
        {t('Onboarding.step2Title')}
        <Text style={{ color: theme.colors.primary }}>
          {t('Onboarding.step2Highlight')}
        </Text>
        ?
      </Text>

      {/* ─── SELECTION ROW ─── */}
      <View style={styles.cardsRow}>
        {/* MALE BUTTON */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.cardWrapper}
          onPress={() => updateData('gender', 'male')}
        >
          <View
            style={[
              styles.circleCard,
              {
                backgroundColor:
                  data.gender === 'male'
                    ? theme.colors.primary
                    : theme.colors.card,
                borderColor:
                  data.gender === 'male'
                    ? theme.colors.primary
                    : theme.colors.inputBorder,
                borderWidth: data.gender === 'male' ? 0 : 1.5,
              },
            ]}
          >
            <MaleIcon
              color={data.gender === 'male' ? '#FFFFFF' : theme.colors.text}
            />
          </View>
          <Text
            style={[
              styles.cardText,
              {
                color:
                  data.gender === 'male'
                    ? theme.colors.primary
                    : theme.colors.subText,
                fontFamily:
                  data.gender === 'male'
                    ? theme.fonts?.bold
                    : theme.fonts?.regular,
              },
            ]}
          >
            {t('Onboarding.male')}
          </Text>
        </TouchableOpacity>

        {/* FEMALE BUTTON */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.cardWrapper}
          onPress={() => updateData('gender', 'female')}
        >
          <View
            style={[
              styles.circleCard,
              {
                backgroundColor:
                  data.gender === 'female' ? PINK_COLOR : theme.colors.card,
                borderColor:
                  data.gender === 'female'
                    ? PINK_COLOR
                    : theme.colors.inputBorder,
                borderWidth: data.gender === 'female' ? 0 : 1.5,
              },
            ]}
          >
            <FemaleIcon
              color={data.gender === 'female' ? '#FFFFFF' : theme.colors.text}
            />
          </View>
          <Text
            style={[
              styles.cardText,
              {
                color:
                  data.gender === 'female' ? PINK_COLOR : theme.colors.subText,
                fontFamily:
                  data.gender === 'female'
                    ? theme.fonts?.bold
                    : theme.fonts?.regular,
              },
            ]}
          >
            {t('Onboarding.female')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── PREFER NOT TO SAY (Pill Button) ─── */}
      <TouchableOpacity
        activeOpacity={0.8}
        style={[
          styles.pillButton,
          {
            backgroundColor:
              data.gender === 'other' ? theme.colors.text : 'transparent',
            borderColor:
              data.gender === 'other'
                ? theme.colors.text
                : theme.colors.inputBorder,
          },
        ]}
        onPress={() => updateData('gender', 'other')}
      >
        <Text
          style={[
            styles.pillText,
            {
              color:
                data.gender === 'other'
                  ? theme.colors.background
                  : theme.colors.text,
              fontFamily:
                data.gender === 'other'
                  ? theme.fonts?.bold
                  : theme.fonts?.medium,
            },
          ]}
        >
          {t('Onboarding.preferNotToSay')}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  title: { fontSize: wp('8%'), marginTop: hp('4%'), marginBottom: hp('6%') },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: wp('8%'),
    marginBottom: hp('6%'),
  },
  cardWrapper: {
    alignItems: 'center',
  },
  circleCard: {
    width: wp('32%'),
    height: wp('32%'),
    borderRadius: wp('16%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('1.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  cardText: {
    fontSize: wp('4.5%'),
  },
  pillButton: {
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('8%'),
    borderRadius: hp('3%'),
    borderWidth: 1.5,
  },
  pillText: {
    fontSize: wp('4%'),
  },
});

export default Step2Gender;
