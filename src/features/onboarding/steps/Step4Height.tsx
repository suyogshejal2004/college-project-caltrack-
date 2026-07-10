import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/ThemeContext';
import { UnitHelper } from '../../../utils/UnitHelper';
import AppAlert from '../../../components/AppAlert';

interface Step4Props {
  data: { height: number; height_unit: 'cm' | 'ft' };
  updateData: (key: string, value: any) => void;
}

const Step4Height: React.FC<Step4Props> = ({ data, updateData }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const MIN_CM = 100;
  const MAX_CM = 250;
  const MIN_FT = 3;
  const MAX_FT = 8;

  const [unit, setUnit] = useState<'cm' | 'ft'>(data.height_unit);
  
  // Initialize from props
  const initialDisplay = Math.round(UnitHelper.height.toDisplay(data.height, data.height_unit));
  
  const [cmInput, setCmInput] = useState(data.height_unit === 'cm' ? initialDisplay.toString() : '');
  const [ftInput, setFtInput] = useState(data.height_unit === 'ft' ? Math.floor(initialDisplay / 12).toString() : '');
  const [inInput, setInInput] = useState(data.height_unit === 'ft' ? (initialDisplay % 12).toString() : '');

  // Alert state
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');

  const showAlert = (msg: string) => {
    setAlertMessage(msg);
    setAlertVisible(true);
  };

  const handleUnitToggle = (newUnit: 'cm' | 'ft') => {
    if (newUnit === unit) return;
    Keyboard.dismiss();

    let cmValue = data.height;
    if (newUnit === 'ft') {
      const totalInches = Math.round(UnitHelper.height.toDisplay(cmValue, 'ft'));
      setFtInput(Math.floor(totalInches / 12).toString());
      setInInput((totalInches % 12).toString());
    } else {
      const cmRound = Math.round(cmValue);
      setCmInput(cmRound.toString());
    }

    setUnit(newUnit);
    updateData('height_unit', newUnit);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (unit === 'cm') {
        const raw = parseInt(cmInput, 10);
        if (!isNaN(raw) && raw >= MIN_CM && raw <= MAX_CM) {
          updateData('height', raw);
        }
      } else {
        const f = parseInt(ftInput, 10);
        const i = parseInt(inInput, 10) || 0;
        if (!isNaN(f) && f >= MIN_FT && f <= MAX_FT && i >= 0 && i < 12) {
          const totalInches = (f * 12) + i;
          updateData('height', UnitHelper.height.toCm(totalInches, 'ft'));
        }
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [cmInput, ftInput, inInput, unit]);

  const handleCmBlur = () => {
    const raw = parseInt(cmInput, 10);
    if (isNaN(raw) || raw < MIN_CM || raw > MAX_CM) {
      showAlert(`Please enter a valid height between ${MIN_CM} cm and ${MAX_CM} cm.`);
      setCmInput(Math.round(data.height).toString());
    }
  };

  const handleFtBlur = () => {
    const f = parseInt(ftInput, 10);
    if (isNaN(f) || f < MIN_FT || f > MAX_FT) {
      showAlert(`Please enter feet between ${MIN_FT} and ${MAX_FT}.`);
      const totalInches = Math.round(UnitHelper.height.toDisplay(data.height, 'ft'));
      setFtInput(Math.floor(totalInches / 12).toString());
    }
  };

  const handleInBlur = () => {
    if (inInput === '') {
      setInInput('0');
      return;
    }
    const i = parseInt(inInput, 10);
    if (isNaN(i) || i < 0 || i > 11) {
      showAlert(`Please enter inches between 0 and 11.`);
      const totalInches = Math.round(UnitHelper.height.toDisplay(data.height, 'ft'));
      setInInput((totalInches % 12).toString());
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {t('Onboarding.step4Title')}
          <Text style={{ color: theme.colors.primary }}> {t('Onboarding.step4Highlight')}</Text>
          {t('Onboarding.step4Suffix')}
        </Text>

        <View style={styles.toggleContainer}>
          {(['cm', 'ft'] as const).map(u => (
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
          {unit === 'cm' ? (
            <View style={styles.valueWrapper}>
              <TextInput
                style={[styles.bigNumber, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}
                keyboardType="number-pad"
                value={cmInput}
                onChangeText={(t) => setCmInput(t.replace(/[^0-9]/g, ''))}
                onBlur={handleCmBlur}
                maxLength={3}
                returnKeyType="done"
                autoFocus
              />
              <Text style={[styles.unitText, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>cm</Text>
            </View>
          ) : (
            <View style={styles.valueWrapper}>
              <TextInput
                style={[styles.bigNumber, { color: theme.colors.text, fontFamily: theme.fonts?.black, minWidth: wp('15%') }]}
                keyboardType="number-pad"
                value={ftInput}
                onChangeText={(t) => setFtInput(t.replace(/[^0-9]/g, ''))}
                onBlur={handleFtBlur}
                maxLength={1}
                returnKeyType="done"
                autoFocus
              />
              <Text style={[styles.unitText, { color: theme.colors.subText, fontFamily: theme.fonts?.bold, marginRight: wp('4%') }]}>ft</Text>
              
              <TextInput
                style={[styles.bigNumber, { color: theme.colors.text, fontFamily: theme.fonts?.black, minWidth: wp('20%') }]}
                keyboardType="number-pad"
                value={inInput}
                onChangeText={(t) => setInInput(t.replace(/[^0-9]/g, ''))}
                onBlur={handleInBlur}
                maxLength={2}
                returnKeyType="done"
              />
              <Text style={[styles.unitText, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>in</Text>
            </View>
          )}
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

export default Step4Height;
