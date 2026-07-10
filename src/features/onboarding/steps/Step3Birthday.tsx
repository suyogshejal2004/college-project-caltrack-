import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import DatePicker from 'react-native-date-picker';

import { useAppTheme } from '../../../theme/ThemeContext';

interface Step3Props {
  data: { birthday: Date };
  updateData: (key: string, value: any) => void;
}

const Step3Birthday: React.FC<Step3Props> = ({ data, updateData }) => {
  const { theme, activeThemeName } = useAppTheme();
  const { t } = useTranslation();

  const calculatedAge = useMemo(() => {
    if (!data.birthday) return null;
    const today = new Date();
    const birthDate = new Date(data.birthday);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();

    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }, [data.birthday]);

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontFamily: theme.fonts?.black },
        ]}
      >
        {t('Onboarding.step3Title')}
        <Text style={{ color: theme.colors.primary }}>
          {t('Onboarding.step3Highlight')}
        </Text>
        ?
      </Text>

      {/* ─── SPACED OUT HEADERS TO MATCH MAGNIFIED WHEEL ─── */}
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.headerText,
            { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
          ]}
        >
          Month
        </Text>
        <Text
          style={[
            styles.headerText,
            { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
          ]}
        >
          Day
        </Text>
        <Text
          style={[
            styles.headerText,
            { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
          ]}
        >
          Year
        </Text>
      </View>

      {/* ─── MAGNIFIED PREMIUM WHEEL PICKER ─── */}
      <View style={styles.pickerContainer}>
        <DatePicker
          date={data.birthday}
          onDateChange={newDate => updateData('birthday', newDate)}
          mode="date"
          theme={activeThemeName}
          textColor={theme.colors.text}
          dividerColor={theme.colors.primary}
          androidVariant="iosClone"
          maximumDate={new Date()}
          // 🚨 THE MAGIC HACK IS APPLIED HERE
          style={styles.datePicker}
        />
      </View>

      {calculatedAge !== null && (
        <View
          style={[
            styles.ageBadge,
            { backgroundColor: theme.colors.inputBackground },
          ]}
        >
          <Text
            style={[
              styles.ageText,
              { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
            ]}
          >
            {t('Onboarding.ageText')}
            <Text
              style={{
                color: theme.colors.primary,
                fontFamily: theme.fonts?.bold,
                fontSize: wp('6%'),
              }}
            >
              {calculatedAge}
            </Text>
            {t('Onboarding.yearsOld')}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: wp('7%'),
    marginTop: hp('4%'),
    marginBottom: hp('2%'),
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    // Widened to match the new scaled wheel
    width: wp('85%'),
    paddingHorizontal: wp('8%'),
    marginBottom: hp('2%'),
    zIndex: 10,
  },
  headerText: {
    fontSize: wp('4%'),
  },
  pickerContainer: {
    height: hp('28%'), // Expanded height to give the bigger wheel room to breathe
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: hp('6%'),
  },
  datePicker: {
    width: wp('100%'),
    // 🚨 THE CSS MAGNIFYING GLASS 🚨
    // This physically enlarges the native component by 30%, making the text huge!
    transform: [{ scale: 1.5 }],
  },
  ageBadge: {
    paddingVertical: hp('2%'),
    paddingHorizontal: wp('8%'),
    borderRadius: hp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageText: {
    fontSize: wp('4.5%'),
  },
});

export default Step3Birthday;
