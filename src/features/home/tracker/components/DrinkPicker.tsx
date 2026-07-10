import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal,
  ScrollView, Animated, TextInput, Dimensions, Alert,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { X, Plus, Check, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { DRINK_TYPES, CUP_SIZES, DrinkType } from '../data/drinkData';
import { useCustomCups, CustomCup } from '../hooks/useCustomCups';
import CustomCupModal from './CustomCupModal';
import { useWaterSettingsStore } from '../store/useWaterSettingsStore';
import { formatWaterUnit, getUnitLabel, convertWaterFromMl, convertWaterToMl } from '../../../../utils/waterUnitConverter';

const { height: SH } = Dimensions.get('window');
const WATER_BLUE = '#3B82F6';

interface Props {
  visible: boolean;
  selectedDrink: DrinkType;
  selectedMl: number;
  onConfirm: (drink: DrinkType, ml: number) => void;
  onClose: () => void;
  theme: any;
}

const DrinkPicker: React.FC<Props> = ({ visible, selectedDrink, selectedMl, onConfirm, onClose, theme }) => {
  const C = theme.colors;
  const { t } = useTranslation();
  const slideAnim = useRef(new Animated.Value(SH)).current;
  const [activeDrink, setActiveDrink] = useState<DrinkType>(selectedDrink);
  const [activeMl, setActiveMl] = useState(selectedMl);
  const [showCustom, setShowCustom] = useState(false);
  const [customMl, setCustomMl] = useState('');
  const [showCustomCupModal, setShowCustomCupModal] = useState(false);
  const { customCups, addCup, removeCup } = useCustomCups();
  const { cupUnit } = useWaterSettingsStore();

  useEffect(() => {
    setActiveDrink(selectedDrink);
    setActiveMl(selectedMl);
  }, [selectedDrink, selectedMl]);

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: visible ? 0 : SH,
      useNativeDriver: true,
      damping: 22, stiffness: 200,
    }).start();
  }, [visible]);

  const handleDrinkSelect = (d: DrinkType) => {
    setActiveDrink(d);
    setActiveMl(d.defaultMl);
  };

  const handleConfirm = () => {
    onConfirm(activeDrink, activeMl);
    onClose();
  };

  const handleCustomConfirm = () => {
    const val = parseFloat(customMl);
    if (!isNaN(val) && val > 0) {
      // Input is in current unit, convert to mL
      const ml = Math.round(convertWaterToMl(val, cupUnit));
      setActiveMl(ml);
      setShowCustom(false);
    }
  };

  const handleCustomCupLongPress = (cup: CustomCup) => {
    Alert.alert(
      'Delete Cup',
      `Remove "${cup.emoji} ${cup.label}" from your custom cups?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeCup(cup.id) },
      ]
    );
  };

  const hydrationMl = Math.round(activeMl * activeDrink.hydrationPct / 100);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} />
      <Animated.View style={[s.sheet, { backgroundColor: C.card, transform: [{ translateY: slideAnim }] }]}>
        <View style={[s.handle, { backgroundColor: C.inputBorder }]} />

        {/* Header */}
        <View style={s.sheetHeader}>
          <TouchableOpacity onPress={onClose}><X size={wp('5.5%')} color={C.text} /></TouchableOpacity>
          <Text style={[s.sheetTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.picker.title')}</Text>
          <View style={{ width: wp('6%') }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Drink Types */}
          <Text style={[s.sectionLabel, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.picker.drinkType')}</Text>
          <View style={s.drinkGrid}>
            {DRINK_TYPES.map(d => {
              const isActive = d.id === activeDrink.id;
              return (
                <TouchableOpacity
                  key={d.id}
                  onPress={() => handleDrinkSelect(d)}
                  style={[s.drinkCard, { backgroundColor: C.background, borderColor: isActive ? d.color : C.inputBorder, borderWidth: isActive ? 2 : 1 }]}
                >
                  <Text style={s.drinkEmoji}>{d.emoji}</Text>
                  <Text style={[s.drinkName, { color: isActive ? d.color : C.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>{t(d.nameKey)}</Text>
                  <View style={[s.hydBadge, { backgroundColor: d.color + '20' }]}>
                    <Text style={[s.hydTxt, { color: d.color, fontFamily: theme.fonts?.bold }]}>{d.hydrationPct}%</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Cup Size */}
          <Text style={[s.sectionLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>{t('WaterTracker.picker.cupSize')}</Text>
          <View style={s.cupGrid}>
            {CUP_SIZES.map(c => {
              const isActive = c.ml === activeMl;
              return (
                <TouchableOpacity
                  key={c.ml}
                  onPress={() => setActiveMl(c.ml)}
                  style={[s.cupCard, { backgroundColor: C.background, borderColor: isActive ? WATER_BLUE : C.inputBorder, borderWidth: isActive ? 2 : 1 }]}
                >
                  <Text style={s.cupEmoji}>{c.emoji}</Text>
                  <Text style={[s.cupMl, { color: isActive ? WATER_BLUE : C.text, fontFamily: theme.fonts?.bold }]}>
                    {cupUnit === 'liter' ? convertWaterFromMl(c.ml, cupUnit).toFixed(2) : Math.round(convertWaterFromMl(c.ml, cupUnit))}
                  </Text>
                  <Text style={[s.cupUnit, { color: C.subText }]}>{getUnitLabel(cupUnit)}</Text>
                </TouchableOpacity>
              );
            })}
            {/* Custom inline mL entry */}
            <TouchableOpacity
              onPress={() => setShowCustom(true)}
              style={[s.cupCard, { backgroundColor: C.background, borderColor: C.inputBorder, borderStyle: 'dashed' }]}
            >
              <Plus size={wp('5%')} color={C.subText} />
              <Text style={[s.cupUnit, { color: C.subText }]}>{t('WaterTracker.picker.custom')}</Text>
            </TouchableOpacity>
          </View>

          {/* Custom Cups section */}
          {customCups.length > 0 && (
            <>
              <Text style={[s.sectionLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
                {t('WaterTracker.myCups')}
              </Text>
              <View style={s.cupGrid}>
                {customCups.map(cup => {
                  const isActive = cup.ml === activeMl;
                  return (
                    <TouchableOpacity
                      key={cup.id}
                      onPress={() => setActiveMl(cup.ml)}
                      onLongPress={() => handleCustomCupLongPress(cup)}
                      delayLongPress={500}
                      style={[s.cupCard, { backgroundColor: C.background, borderColor: isActive ? '#8B5CF6' : C.inputBorder, borderWidth: isActive ? 2 : 1 }]}
                    >
                      <Text style={s.cupEmoji}>{cup.emoji}</Text>
                      <Text style={[s.cupMl, { color: isActive ? '#8B5CF6' : C.text, fontFamily: theme.fonts?.bold }]}>
                        {cupUnit === 'liter' ? convertWaterFromMl(cup.ml, cupUnit).toFixed(2) : Math.round(convertWaterFromMl(cup.ml, cupUnit))}
                      </Text>
                      <Text style={[s.cupUnit, { color: C.subText }]}>{getUnitLabel(cupUnit)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {/* Add new custom cup button */}
          <TouchableOpacity
            onPress={() => setShowCustomCupModal(true)}
            style={[s.addCupBtn, { backgroundColor: '#8B5CF6' + '15', borderColor: '#8B5CF6' + '40' }]}
          >
            <Plus size={wp('4%')} color="#8B5CF6" />
            <Text style={[s.addCupText, { color: '#8B5CF6', fontFamily: theme.fonts?.bold }]}>
              {t('WaterTracker.createCup')}
            </Text>
          </TouchableOpacity>

          {/* Custom input */}
          {showCustom && (
            <View style={[s.customRow, { backgroundColor: C.background, borderColor: C.inputBorder }]}>
              <TextInput
                style={[s.customInput, { color: C.text, fontFamily: theme.fonts?.bold }]}
                placeholder={t('WaterTracker.picker.customPlaceholder')}
                placeholderTextColor={C.subText}
                keyboardType="numeric"
                maxLength={5}
                value={customMl}
                onChangeText={setCustomMl}
                autoFocus
              />
              <Text style={{ color: C.subText }}>{getUnitLabel(cupUnit)}</Text>
              <TouchableOpacity onPress={handleCustomConfirm} style={[s.customOkBtn, { backgroundColor: WATER_BLUE }]}>
                <Check size={wp('4%')} color="#fff" />
              </TouchableOpacity>
            </View>
          )}

          {/* Summary */}
          <View style={[s.summary, { backgroundColor: activeDrink.color + '15', borderColor: activeDrink.color + '40' }]}>
            <Text style={[s.summaryTxt, { color: activeDrink.color, fontFamily: theme.fonts?.black }]}>
              {activeDrink.emoji}  {formatWaterUnit(activeMl, cupUnit)} {t(activeDrink.nameKey)}
              {'  →  '}💧 {formatWaterUnit(hydrationMl, cupUnit)} water
            </Text>
            <Text style={[s.summaryHint, { color: activeDrink.color + 'aa' }]}>
              ({activeDrink.hydrationPct}% hydration)
            </Text>
          </View>

          <View style={{ height: hp('2%') }} />
        </ScrollView>

        {/* Confirm */}
        <TouchableOpacity onPress={handleConfirm} style={[s.confirmBtn, { backgroundColor: activeDrink.color }]}>
          <Text style={[s.confirmTxt, { fontFamily: theme.fonts?.black }]}>
            {t('WaterTracker.picker.confirm', { emoji: activeDrink.emoji, ml: formatWaterUnit(activeMl, cupUnit) })}
          </Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Custom Cup Creator */}
      <CustomCupModal
        visible={showCustomCupModal}
        onClose={() => setShowCustomCupModal(false)}
        onConfirm={cup => addCup(cup)}
        theme={theme}
      />
    </Modal>
  );
};

export default DrinkPicker;

const s = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: wp('7%'), borderTopRightRadius: wp('7%'),
    paddingHorizontal: wp('5%'), paddingTop: hp('1.5%'),
    maxHeight: SH * 0.9,
  },
  handle: { width: wp('10%'), height: hp('0.5%'), borderRadius: 3, alignSelf: 'center', marginBottom: hp('1.5%') },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('2%') },
  sheetTitle: { fontSize: wp('5%') },
  sectionLabel: { fontSize: wp('3%'), letterSpacing: 1.2, marginBottom: hp('1.2%') },

  drinkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: wp('2.5%') },
  drinkCard: {
    width: wp('27%'), padding: wp('2.5%'), borderRadius: wp('4%'),
    alignItems: 'center', gap: hp('0.4%'),
  },
  drinkEmoji: { fontSize: wp('8%') },
  drinkName: { fontSize: wp('3%'), textAlign: 'center' },
  hydBadge: { paddingHorizontal: wp('2%'), paddingVertical: 2, borderRadius: 20 },
  hydTxt: { fontSize: wp('2.8%') },

  cupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: wp('2.5%') },
  cupCard: {
    width: wp('18%'), aspectRatio: 1, borderRadius: wp('3.5%'),
    alignItems: 'center', justifyContent: 'center', gap: 2,
  },
  cupEmoji: { fontSize: wp('6%') },
  cupMl: { fontSize: wp('3.2%') },
  cupUnit: { fontSize: wp('2.5%'), color: '#9CA3AF' },

  customRow: {
    flexDirection: 'row', alignItems: 'center', gap: wp('3%'),
    borderWidth: 1, borderRadius: wp('3%'), paddingHorizontal: wp('4%'),
    height: hp('6%'), marginTop: hp('1.5%'),
  },
  customInput: { flex: 1, fontSize: wp('4.5%') },
  customOkBtn: { width: wp('8%'), height: wp('8%'), borderRadius: wp('4%'), alignItems: 'center', justifyContent: 'center' },

  addCupBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: wp('2%'), marginTop: hp('1.5%'), borderRadius: wp('3%'), borderWidth: 1,
    paddingVertical: hp('1.2%'),
  },
  addCupText: { fontSize: wp('3.8%') },

  summary: {
    marginTop: hp('2.5%'), borderRadius: wp('4%'), borderWidth: 1,
    padding: wp('4%'), alignItems: 'center',
  },
  summaryTxt: { fontSize: wp('4%') },
  summaryHint: { fontSize: wp('3%'), marginTop: 4 },

  confirmBtn: {
    marginTop: hp('1.5%'), marginBottom: hp('3%'),
    height: hp('7%'), borderRadius: wp('4%'),
    alignItems: 'center', justifyContent: 'center',
  },
  confirmTxt: { color: '#fff', fontSize: wp('4.5%') },
});
