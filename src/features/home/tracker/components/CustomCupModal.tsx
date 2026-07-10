import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal,
  TextInput, Animated, ScrollView, Dimensions,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { X, Check } from 'lucide-react-native';
import { CustomCup } from '../hooks/useCustomCups';

const { height: SH } = Dimensions.get('window');

// Curated emoji palette — grouped
const EMOJI_ROWS = [
  ['🥤', '🧃', '🍵', '☕', '🫖', '🍶'],
  ['🥛', '🍺', '🍻', '🥂', '🍷', '🧋'],
  ['🫗', '🪣', '🧴', '🫙', '🍼', '🥣'],
  ['💧', '🫧', '🧊', '🍹', '🍸', '🥃'],
  ['🌊', '🫐', '🍓', '🍊', '🍋', '🥝'],
];

const WATER_BLUE = '#3B82F6';

interface Props {
  visible: boolean;
  onClose: () => void;
  onConfirm: (cup: Omit<CustomCup, 'id'>) => void;
  theme: any;
}

const CustomCupModal: React.FC<Props> = ({ visible, onClose, onConfirm, theme }) => {
  const C = theme.colors;
  const slideAnim = useRef(new Animated.Value(SH)).current;

  const [selectedEmoji, setSelectedEmoji] = useState('🥤');
  const [label, setLabel] = useState('');
  const [ml, setMl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: visible ? 0 : SH,
      useNativeDriver: true,
      damping: 22, stiffness: 200,
    }).start();
    if (!visible) {
      // Reset on close
      setTimeout(() => { setLabel(''); setMl(''); setError(''); setSelectedEmoji('🥤'); }, 300);
    }
  }, [visible]);

  const handleConfirm = () => {
    const mlNum = parseInt(ml, 10);
    if (!ml || isNaN(mlNum) || mlNum < 10 || mlNum > 5000) {
      setError('Enter a valid amount between 10 and 5000 mL');
      return;
    }
    const cupLabel = label.trim() || `${mlNum} mL`;
    onConfirm({ emoji: selectedEmoji, label: cupLabel, ml: mlNum });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onClose} />

      <Animated.View style={[s.sheet, { backgroundColor: C.card, transform: [{ translateY: slideAnim }] }]}>
        <View style={[s.handle, { backgroundColor: C.inputBorder }]} />

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <X size={wp('5.5%')} color={C.text} />
          </TouchableOpacity>
          <Text style={[s.title, { color: C.text, fontFamily: theme.fonts?.black }]}>
            Create Custom Cup
          </Text>
          <View style={{ width: wp('6%') }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Emoji picker */}
          <Text style={[s.sectionLabel, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
            CHOOSE EMOJI
          </Text>

          {/* Selected preview */}
          <View style={[s.previewWrap, { backgroundColor: WATER_BLUE + '15', borderColor: WATER_BLUE + '40' }]}>
            <Text style={s.previewEmoji}>{selectedEmoji}</Text>
            <Text style={[s.previewText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
              Tap to change
            </Text>
          </View>

          <View style={s.emojiGrid}>
            {EMOJI_ROWS.map((row, ri) => (
              <View key={ri} style={s.emojiRow}>
                {row.map(emoji => {
                  const isActive = emoji === selectedEmoji;
                  return (
                    <TouchableOpacity
                      key={emoji}
                      onPress={() => setSelectedEmoji(emoji)}
                      style={[
                        s.emojiBtn,
                        { backgroundColor: isActive ? WATER_BLUE + '20' : C.background, borderColor: isActive ? WATER_BLUE : C.inputBorder },
                      ]}
                    >
                      <Text style={s.emojiTxt}>{emoji}</Text>
                      {isActive && (
                        <View style={[s.checkDot, { backgroundColor: WATER_BLUE }]}>
                          <Check size={wp('2.5%')} color="#fff" strokeWidth={3} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Label */}
          <Text style={[s.sectionLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
            CUP NAME (OPTIONAL)
          </Text>
          <View style={[s.inputRow, { backgroundColor: C.background, borderColor: C.inputBorder }]}>
            <Text style={s.inputEmoji}>{selectedEmoji}</Text>
            <TextInput
              style={[s.input, { color: C.text, fontFamily: theme.fonts?.medium }]}
              placeholder="e.g. My Mug"
              placeholderTextColor={C.subText}
              value={label}
              onChangeText={setLabel}
              maxLength={20}
            />
          </View>

          {/* mL */}
          <Text style={[s.sectionLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
            VOLUME (mL)
          </Text>
          <View style={[s.inputRow, { backgroundColor: C.background, borderColor: error ? '#EF4444' : C.inputBorder }]}>
            <TextInput
              style={[s.input, { color: C.text, fontFamily: theme.fonts?.black, fontSize: wp('5%') }]}
              placeholder="250"
              placeholderTextColor={C.subText}
              value={ml}
              onChangeText={t => { setMl(t); setError(''); }}
              keyboardType="numeric"
              maxLength={4}
            />
            <Text style={[s.mlLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>mL</Text>
          </View>
          {!!error && (
            <Text style={[s.errorText, { color: '#EF4444' }]}>{error}</Text>
          )}

          {/* Preview badge */}
          {!!ml && !isNaN(parseInt(ml, 10)) && (
            <View style={[s.previewBadge, { backgroundColor: WATER_BLUE + '12', borderColor: WATER_BLUE + '35' }]}>
              <Text style={[s.previewBadgeText, { color: WATER_BLUE, fontFamily: theme.fonts?.bold }]}>
                {selectedEmoji}  {label.trim() || `${ml} mL`}  ·  {ml} mL
              </Text>
            </View>
          )}

          <View style={{ height: hp('2%') }} />
        </ScrollView>

        {/* Confirm */}
        <TouchableOpacity
          onPress={handleConfirm}
          style={[s.confirmBtn, { backgroundColor: WATER_BLUE, opacity: ml ? 1 : 0.5 }]}
        >
          <Text style={[s.confirmText, { fontFamily: theme.fonts?.black }]}>
            Add Cup  {selectedEmoji}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
};

export default CustomCupModal;

const s = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: wp('7%'), borderTopRightRadius: wp('7%'),
    paddingHorizontal: wp('5%'), paddingTop: hp('1.5%'),
    maxHeight: SH * 0.92,
  },
  handle: { width: wp('10%'), height: hp('0.5%'), borderRadius: 3, alignSelf: 'center', marginBottom: hp('1.5%') },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('2%') },
  title: { fontSize: wp('4.8%') },
  sectionLabel: { fontSize: wp('2.8%'), letterSpacing: 1.2, marginBottom: hp('1%') },

  previewWrap: {
    flexDirection: 'row', alignItems: 'center', gap: wp('3%'),
    borderWidth: 1, borderRadius: wp('4%'), padding: wp('4%'), marginBottom: hp('1.5%'),
  },
  previewEmoji: { fontSize: wp('10%') },
  previewText: { fontSize: wp('3.5%') },

  emojiGrid: { gap: hp('1%') },
  emojiRow: { flexDirection: 'row', gap: wp('2%') },
  emojiBtn: {
    flex: 1, aspectRatio: 1, borderRadius: wp('3%'), borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  emojiTxt: { fontSize: wp('6.5%') },
  checkDot: {
    position: 'absolute', top: 2, right: 2, width: wp('4%'), height: wp('4%'),
    borderRadius: wp('2%'), alignItems: 'center', justifyContent: 'center',
  },

  inputRow: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: wp('3.5%'),
    paddingHorizontal: wp('4%'), height: hp('6.5%'), gap: wp('2%'),
  },
  inputEmoji: { fontSize: wp('5.5%') },
  input: { flex: 1, fontSize: wp('4%'), height: '100%' },
  mlLabel: { fontSize: wp('4%') },
  errorText: { fontSize: wp('3.2%'), marginTop: hp('0.5%') },

  previewBadge: {
    marginTop: hp('1.5%'), borderRadius: wp('3%'), borderWidth: 1,
    padding: wp('3.5%'), alignItems: 'center',
  },
  previewBadgeText: { fontSize: wp('4%') },

  confirmBtn: {
    marginVertical: hp('2%'), height: hp('7%'), borderRadius: wp('4%'),
    alignItems: 'center', justifyContent: 'center',
    elevation: 4, shadowColor: '#3B82F6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8,
  },
  confirmText: { color: '#fff', fontSize: wp('4.5%') },
});
