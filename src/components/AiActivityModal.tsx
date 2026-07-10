import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Animated,
  Vibration,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  X,
  Mic,
  MicOff,
  Send,
  Sparkles,
  ChevronRight,
  RotateCcw,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../theme/ThemeContext';
import { analyzeTextActivity, AiActivityScanResult } from '../features/activity/services/AiActivityService';
import { VoiceService } from '../services/VoiceService';
import AppAlert from './AppAlert';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean;
  onClose: () => void;
  onAddActivity: (result: AiActivityScanResult) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const EXAMPLES = [
  'I walked for 30 minutes',
  'Played basketball for an hour',
  '30 min light running',
  'Yoga for 45 minutes',
  'Heavy gym workout for 60 mins',
];

const WAVE_BARS = 7;

// ─── Component ────────────────────────────────────────────────────────────────

const AiActivityModal: React.FC<Props> = ({ visible, onClose, onAddActivity }) => {
  const { theme, activeThemeName } = useAppTheme();
  const { t } = useTranslation();
  const isDark = activeThemeName === 'dark';

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AiActivityScanResult | null>(null);

  // Editable fields shown after AI returns result
  const [editDuration, setEditDuration] = useState('');
  const [editKcal, setEditKcal] = useState('');

  const [isListening, setIsListening] = useState(false);
  const [partialText, setPartialText] = useState('');
  const [errorAlert, setErrorAlert] = useState<{ title: string; message: string } | null>(null);

  // ── Animations ──────────────────────────────────────────────────────────────

  const micScale = useRef(new Animated.Value(1)).current;
  const waveAnims = useRef(
    Array.from({ length: WAVE_BARS }, () => new Animated.Value(0.2)),
  ).current;
  const waveLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const startWaveLoop = useCallback(() => {
    waveLoopRef.current?.stop();
    const animations = waveAnims.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 60),
          Animated.spring(anim, {
            toValue: 0.3 + Math.random() * 0.7,
            useNativeDriver: true,
            speed: 6 + Math.random() * 4,
            bounciness: 4,
          }),
          Animated.spring(anim, {
            toValue: 0.15,
            useNativeDriver: true,
            speed: 6,
          }),
        ]),
      )
    );
    waveLoopRef.current = Animated.parallel(animations);
    waveLoopRef.current.start();
  }, [waveAnims]);

  const stopWaveLoop = useCallback(() => {
    waveLoopRef.current?.stop();
    waveAnims.forEach((anim) => {
      Animated.timing(anim, {
        toValue: 0.1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    });
  }, [waveAnims]);

  useEffect(() => {
    if (isListening) startWaveLoop();
    else stopWaveLoop();
  }, [isListening, startWaveLoop, stopWaveLoop]);

  // ── Setup & Cleanup ─────────────────────────────────────────────────────────

  useEffect(() => {
    if (visible) {
      setInputText('');
      setResult(null);
      setPartialText('');
      setErrorAlert(null);
      // No initialization needed — VoiceService connects on listen()
    } else {
      // Stop any active listening when modal closes
      VoiceService.stop();
      setIsListening(false);
    }
  }, [visible]);

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleMicPress = async () => {
    if (isListening) {
      Vibration.vibrate(50);
      setIsListening(false);
      VoiceService.stop();
    } else {
      try {
        // Check if speech recognition is available
        if (!VoiceService.isAvailable()) {
          setErrorAlert({
            title: 'Not Supported',
            message: 'Speech recognition is not available on this device.',
          });
          return;
        }
        Vibration.vibrate(50);
        setIsListening(true);
        setPartialText('');

        // listen() resolves with the final text when recognition ends
        const finalText = await VoiceService.listen(
          'en-IN',
          (partial) => setPartialText(partial),
        );

        setIsListening(false);
        if (finalText.trim()) {
          setInputText((prev) => (prev ? `${prev} ${finalText}` : finalText));
          setPartialText('');
        }
      } catch (e: any) {
        setIsListening(false);
        const msg: string = e?.message || '';
        if (msg === 'permission_denied') {
          setErrorAlert({
            title: 'Permission Denied',
            message: 'Please enable microphone access in settings to use voice input.',
          });
        } else if (msg !== 'cancelled') {
          setErrorAlert({ title: 'Voice Error', message: 'Could not recognize speech. Please try again.' });
        }
      }
    }
  };

  const handleAnalyze = async () => {
    const textToAnalyze = inputText.trim();
    if (!textToAnalyze) return;

    if (isListening) {
      VoiceService.stopListening();
      setIsListening(false);
    }

    setIsLoading(true);
    setResult(null);
    setErrorAlert(null);

    try {
      const scanResult = await analyzeTextActivity(textToAnalyze);
      if (scanResult.notActivity) {
        setErrorAlert({
          title: t('AddActivity.aiModal.notRecognized'),
          message: scanResult.reason || t('AddActivity.aiModal.notRecognized'),
        });
      } else {
        setResult(scanResult);
        // Pre-populate editable fields from AI result
        setEditDuration(String(scanResult.durationMinutes ?? 30));
        // Estimate kcal using MET if available, default 0 to force user to set
        const met = scanResult.activityItem?.met ?? 0;
        const estimatedKcal = met > 0
          ? Math.round(met * 70 * ((scanResult.durationMinutes ?? 30) / 60))
          : 0;
        setEditKcal(String(estimatedKcal));
      }
    } catch (e: any) {
      setErrorAlert({
        title: 'Analysis Failed',
        message: e.message || 'Could not process activity. Try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!result) return;
    const duration = Math.max(1, parseInt(editDuration, 10) || 30);
    const kcal = Math.max(0, parseInt(editKcal, 10) || 0);
    onAddActivity({ ...result, durationMinutes: duration, _editedKcal: kcal } as any);
  };

  // ── Render Helpers ──────────────────────────────────────────────────────────

  const renderWaves = () => (
    <View style={styles.waveContainer}>
      {waveAnims.map((anim, i) => (
        <Animated.View
          key={i}
          style={[
            styles.waveBar,
            { backgroundColor: theme.colors.primary, transform: [{ scaleY: anim }] },
          ]}
        />
      ))}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <View style={styles.overlay}>
        <View style={[styles.modalContainer, { backgroundColor: theme.colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
            <View style={{ width: wp('8%') }} />
            <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
              {t('AddActivity.aiModal.title')}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X color={theme.colors.subText} size={wp('6%')} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {!result ? (
              <>
                <View style={[styles.inputBox, { backgroundColor: theme.colors.card, borderColor: isListening ? theme.colors.primary : theme.colors.inputBorder }]}>
                  <TextInput
                    style={[styles.textInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                    placeholder={t('AddActivity.aiModal.placeholder')}
                    placeholderTextColor={theme.colors.subText}
                    multiline
                    value={inputText}
                    onChangeText={setInputText}
                    editable={!isLoading && !isListening}
                  />

                  {/* Microphone */}
                  <View style={styles.micRow}>
                    <View style={styles.micStatus}>
                      {isListening ? renderWaves() : partialText ? (
                        <Text style={[styles.partialText, { color: theme.colors.subText }]} numberOfLines={1}>
                          {partialText}...
                        </Text>
                      ) : null}
                    </View>

                    <TouchableOpacity onPress={handleMicPress} disabled={isLoading}>
                      <Animated.View
                        style={[
                          styles.micBtn,
                          {
                            backgroundColor: isListening ? 'rgba(239, 68, 68, 0.15)' : theme.colors.background,
                            transform: [{ scale: micScale }],
                          },
                        ]}
                      >
                        {isListening ? (
                          <MicOff color="#ef4444" size={wp('6%')} />
                        ) : (
                          <Mic color={theme.colors.primary} size={wp('6%')} />
                        )}
                      </Animated.View>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={[
                    styles.submitBtn,
                    {
                      backgroundColor: inputText.trim() && !isLoading ? theme.colors.primary : theme.colors.card,
                    },
                  ]}
                  onPress={handleAnalyze}
                  disabled={!inputText.trim() || isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator color={inputText.trim() ? '#FFF' : theme.colors.subText} />
                  ) : (
                    <>
                      <Sparkles color={inputText.trim() ? '#FFF' : theme.colors.subText} size={wp('5%')} />
                      <Text
                        style={[
                          styles.submitBtnText,
                          {
                            color: inputText.trim() ? '#FFF' : theme.colors.subText,
                            fontFamily: theme.fonts?.bold,
                          },
                        ]}
                      >
                        {t('AddActivity.aiModal.analyze')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Examples */}
                <Text style={[styles.examplesTitle, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
                  {t('AddActivity.aiModal.trySaying')}
                </Text>
                <View style={styles.examplesList}>
                  {EXAMPLES.map((ex, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.examplePill, { backgroundColor: theme.colors.card }]}
                      onPress={() => setInputText(ex)}
                      disabled={isLoading || isListening}
                    >
                      <Text style={[styles.exampleText, { color: theme.colors.text }]}>"{ex}"</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : (
              <View style={styles.resultContainer}>
                <View style={[styles.resultCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                  
                  <View style={styles.activityHero}>
                    <View style={[styles.heroEmojiBox, { backgroundColor: theme.colors.background }]}>
                      <Text style={styles.heroEmoji}>{result.activityItem?.emoji}</Text>
                    </View>
                    <View style={styles.heroInfo}>
                      <Text style={[styles.heroName, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                        {result.activityItem?.name}
                      </Text>
                    </View>
                  </View>

                  {/* Editable duration */}
                  <View style={styles.editRow}>
                    <Text style={[styles.editLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                      {t('AddActivity.aiModal.durationLabel')}
                    </Text>
                    <TextInput
                      style={[styles.editInput, { color: theme.colors.text, backgroundColor: theme.colors.background, fontFamily: theme.fonts?.bold }]}
                      value={editDuration}
                      onChangeText={setEditDuration}
                      keyboardType="numeric"
                      maxLength={4}
                      selectTextOnFocus
                    />
                  </View>

                  {/* Editable kcal */}
                  <View style={[styles.editRow, { marginBottom: 0 }]}>
                    <Text style={[styles.editLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                      {t('AddActivity.aiModal.kcalLabel')}
                    </Text>
                    <TextInput
                      style={[styles.editInput, { color: theme.colors.text, backgroundColor: theme.colors.background, fontFamily: theme.fonts?.bold }]}
                      value={editKcal}
                      onChangeText={setEditKcal}
                      keyboardType="numeric"
                      maxLength={5}
                      selectTextOnFocus
                    />
                  </View>

                </View>

                {/* Actions */}
                <View style={styles.resultActions}>
                  <TouchableOpacity
                    style={[styles.retryBtn, { backgroundColor: theme.colors.card }]}
                    onPress={() => setResult(null)}
                  >
                    <RotateCcw color={theme.colors.text} size={wp('5%')} />
                    <Text style={[styles.retryText, { color: theme.colors.text }]}>{t('AddActivity.aiModal.tryAgain')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.confirmBtn, { backgroundColor: theme.colors.primary }]}
                    onPress={handleConfirm}
                  >
                    <Text style={styles.confirmText}>{t('AddActivity.aiModal.addToLog')}</Text>
                    <ChevronRight color="#FFF" size={wp('5%')} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
      </KeyboardAvoidingView>

      {/* Error Alert */}
      <AppAlert
        visible={!!errorAlert}
        title={errorAlert?.title || t('AddActivity.aiModal.analysisFailed')}
        message={errorAlert?.message || ''}
        icon="error"
        variant="error"
        onClose={() => setErrorAlert(null)}
        actions={[{ label: 'OK', onPress: () => setErrorAlert(null) }]}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: hp('80%'),
    borderTopLeftRadius: wp('8%'),
    borderTopRightRadius: wp('8%'),
    paddingBottom: hp('4%'),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('2%'),
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: wp('5%') },
  closeBtn: {
    width: wp('8%'),
    height: wp('8%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: wp('5%'),
  },

  inputBox: {
    borderRadius: wp('4%'),
    borderWidth: 1,
    padding: wp('4%'),
    minHeight: hp('18%'),
    marginBottom: hp('2%'),
  },
  textInput: {
    flex: 1,
    fontSize: wp('4.5%'),
    textAlignVertical: 'top',
  },
  micRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: hp('2%'),
  },
  micStatus: {
    flex: 1,
    paddingRight: wp('4%'),
    height: hp('5%'),
    justifyContent: 'center',
  },
  partialText: {
    fontSize: wp('3.5%'),
    fontStyle: 'italic',
  },
  micBtn: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
  },

  waveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: hp('4%'),
    gap: 3,
  },
  waveBar: {
    width: 4,
    height: '100%',
    borderRadius: 2,
  },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: hp('1.8%'),
    borderRadius: wp('4%'),
    gap: wp('2%'),
    marginBottom: hp('4%'),
  },
  submitBtnText: {
    fontSize: wp('4.5%'),
  },

  examplesTitle: {
    fontSize: wp('3.5%'),
    letterSpacing: 1,
    marginBottom: hp('2%'),
    marginLeft: wp('1%'),
  },
  examplesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: wp('2%'),
  },
  examplePill: {
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.2%'),
    borderRadius: wp('4%'),
  },
  exampleText: {
    fontSize: wp('3.8%'),
  },

  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: hp('2%'),
    marginBottom: hp('1%'),
  },
  editLabel: {
    fontSize: wp('3.8%'),
    flex: 1,
  },
  editInput: {
    width: wp('22%'),
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.8%'),
    borderRadius: wp('3%'),
    fontSize: wp('4.5%'),
    textAlign: 'center',
  },
  resultContainer: {},
  resultCard: {
    borderRadius: wp('5%'),
    padding: wp('5%'),
    borderWidth: 1,
    marginBottom: hp('3%'),
  },
  activityHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('4%'),
  },
  heroEmojiBox: {
    width: wp('16%'),
    height: wp('16%'),
    borderRadius: wp('8%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: { fontSize: wp('8%') },
  heroInfo: { flex: 1 },
  heroName: { fontSize: wp('5%'), marginBottom: 4 },
  heroDuration: { fontSize: wp('4%') },

  resultActions: {
    flexDirection: 'row',
    gap: wp('3%'),
  },
  retryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: hp('2%'),
    borderRadius: wp('4%'),
    gap: wp('2%'),
  },
  retryText: { fontSize: wp('4%'), fontWeight: '600' },
  confirmBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: hp('2%'),
    borderRadius: wp('4%'),
    gap: wp('2%'),
  },
  confirmText: { fontSize: wp('4.5%'), color: '#FFF', fontWeight: 'bold' },
});

export default AiActivityModal;
