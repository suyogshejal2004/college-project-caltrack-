import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/ThemeContext';
import { UnitHelper } from '../../../utils/UnitHelper';
import AppAlert from '../../../components/AppAlert';

interface Step5Props {
  data: { current_weight: number; weight_unit: 'kg' | 'lbs' };
  updateData: (key: string, value: any) => void;
}

const Step5CurrentWeight: React.FC<Step5Props> = ({ data, updateData }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const MIN_KG = 30;
  const MAX_KG = 300;
  const MIN_LB = 66;
  const MAX_LB = 660;

  const [unit, setUnit] = useState<'kg' | 'lbs'>(data.weight_unit);
  const initialDisplay = Math.round(UnitHelper.weight.toDisplay(data.current_weight, data.weight_unit));
  
  const [inputText, setInputText] = useState(initialDisplay.toString());

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');

  const showAlert = (msg: string) => {
    setAlertMessage(msg);
    setAlertVisible(true);
  };

  const getMin = (u: 'kg' | 'lbs') => (u === 'kg' ? MIN_KG : MIN_LB);
  const getMax = (u: 'kg' | 'lbs') => (u === 'kg' ? MAX_KG : MAX_LB);

  const handleUnitToggle = (newUnit: 'kg' | 'lbs') => {
    if (newUnit === unit) return;
    Keyboard.dismiss();

    const kgValue = data.current_weight;
    const raw = UnitHelper.weight.toDisplay(kgValue, newUnit);
    const clamped = Math.round(Math.min(Math.max(raw, getMin(newUnit)), getMax(newUnit)));

    setUnit(newUnit);
    setInputText(clamped.toString());
    updateData('weight_unit', newUnit);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const raw = parseInt(inputText, 10);
      if (!isNaN(raw) && raw >= getMin(unit) && raw <= getMax(unit)) {
        updateData('current_weight', UnitHelper.weight.toKg(raw, unit));
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [inputText, unit]);

  const handleBlur = () => {
    const raw = parseInt(inputText, 10);
    if (isNaN(raw) || raw < getMin(unit) || raw > getMax(unit)) {
      showAlert(`Please enter a valid weight between ${getMin(unit)} ${unit} and ${getMax(unit)} ${unit}.`);
      setInputText(Math.round(UnitHelper.weight.toDisplay(data.current_weight, unit)).toString());
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {t('Onboarding.step5Title')}
          <Text style={{ color: theme.colors.primary }}> {t('Onboarding.step5Highlight')}</Text>
          {t('Onboarding.step5Suffix')}
        </Text>

        <View style={styles.toggleContainer}>
          {(['kg', 'lbs'] as const).map(u => (
            <TouchableOpacity
              key={u}
              activeOpacity={0.8}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor: unit === u ? theme.colors.primary : theme.colors.card,
                  borderColor: unit === u ? theme.colors.primary : theme.colors.inputBorder,
                  borderWidth: unit === u ? 0 : 1,
                },
              ]}
              onPress={() => handleUnitToggle(u)}
            >
              <Text
                style={[
                  styles.toggleText,
                  {
                    color: unit === u ? '#FFFFFF' : theme.colors.subText,
                    fontFamily: unit === u ? theme.fonts?.bold : theme.fonts?.medium,
                  },
                ]}
              >
                {u}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.inputRegion}>
          <View style={styles.valueWrapper}>
            <TextInput
              style={[styles.bigNumber, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}
              keyboardType="number-pad"
              value={inputText}
              onChangeText={(t) => setInputText(t.replace(/[^0-9]/g, ''))}
              onBlur={handleBlur}
              maxLength={3}
              returnKeyType="done"
              autoFocus
            />
            <Text style={[styles.unitText, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
              {unit}
            </Text>
          </View>
        </View>

        <AppAlert
          visible={alertVisible}
          onClose={() => setAlertVisible(false)}
          title={t('personalDetails.error')}
          message={alertMessage}
          variant="warning"
          cancelable
          actions={[{ label: 'OK', onPress: () => setAlertVisible(false), type: 'primary' }]}
        />
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  title: { fontSize: wp('8%'), marginTop: hp('4%'), marginBottom: hp('4%'), textAlign: 'center' },
  toggleContainer: { flexDirection: 'row', marginBottom: hp('6%') },
  toggleBtn: {
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('8%'),
    marginHorizontal: wp('2%'),
    borderRadius: hp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: { fontSize: wp('4.5%') },
  inputRegion: { flex: 1, justifyContent: 'center', paddingBottom: hp('15%') },
  valueWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  bigNumber: {
    fontSize: wp('20%'),
    padding: 0,
    margin: 0,
    lineHeight: wp('22%'),
    textAlign: 'center',
    minWidth: wp('35%'),
  },
  unitText: {
    fontSize: wp('6%'),
    marginBottom: wp('3%'),
    marginLeft: wp('2%'),
  },
});

export default Step5CurrentWeight;
