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
  Pencil,
  Trash2,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../theme/ThemeContext';
import { analyzeTextMeal, getTextLogErrorInfo } from '../services/AiTextLogService';
import { ScanResult, ScannedIngredient } from '../services/AiScannerService';
import { VoiceService } from '../services/VoiceService';
import AppAlert from './AppAlert';
import { EditIngredientModal } from './EditIngredientModal';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean;
  onClose: () => void;
  onAddToBasket: (result: ScanResult) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const EXAMPLES = [
  '2 chapati and 1 bowl dal',
  '1 plate biryani with raita',
  '1 egg roll and chicken curry',
  'oatmeal with banana and peanut butter',
  '2 idli with sambar',
];

const WAVE_BARS = 7;

// ─── Component ────────────────────────────────────────────────────────────────

const AiTextLogModal: React.FC<Props> = ({ visible, onClose, onAddToBasket }) => {
  const { theme, activeThemeName } = useAppTheme();
  const { t } = useTranslation();
  const isDark = activeThemeName === 'dark';

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  
  // Ingredient Editing State
  const [editingIngredient, setEditingIngredient] = useState<ScannedIngredient | null>(null);
  const [editingIndex, setEditingIndex] = useState<number>(-1);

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
            bounciness: 2,
          }),
        ]),
      ),
    );
    waveLoopRef.current = Animated.parallel(animations);
    waveLoopRef.current.start();
  }, [waveAnims]);

  const stopWaveLoop = useCallback(() => {
    waveLoopRef.current?.stop();
    waveAnims.forEach((anim) =>
      Animated.spring(anim, {
        toValue: 0.2,
        useNativeDriver: true,
        speed: 20,
        bounciness: 0,
      }).start(),
    );
  }, [waveAnims]);

  // Scale mic button on listening toggle
  useEffect(() => {
    Animated.spring(micScale, {
      toValue: isListening ? 1.15 : 1,
      useNativeDriver: true,
      speed: 15,
      bounciness: 8,
    }).start();
  }, [isListening, micScale]);

  // ── Voice handlers ──────────────────────────────────────────────────────────

  const handleMicPress = useCallback(async () => {
    if (isLoading) return;

    if (isListening) {
      // Stop early — will still resolve with whatever was heard
      setIsListening(false);
      stopWaveLoop();
      await VoiceService.stop();
      return;
    }

    if (!VoiceService.isAvailable()) {
      setErrorAlert({
        title: 'Not Available',
        message: 'Speech recognition is not supported on this device.',
      });
      return;
    }

    Vibration.vibrate(30);
    setIsListening(true);
    setPartialText('');
    startWaveLoop();

    try {
      const text = await VoiceService.listen(
        'en-IN',
        // onPartial — real-time feedback
        (partial) => setPartialText(partial),
        // onVolume — boost wave bars based on mic level
        (vol) => {
          waveAnims.forEach((anim) => {
            const target = Math.max(0.15, Math.min(1.0, vol / 10 + Math.random() * 0.2));
            Animated.spring(anim, {
              toValue: target,
              useNativeDriver: true,
              speed: 30,
              bounciness: 0,
            }).start();
          });
        },
      );

      if (text.trim()) {
        const newText = inputText ? `${inputText} and ${text.trim()}` : text.trim();
        setInputText(newText);
        Vibration.vibrate([0, 40, 60, 40]); // success pattern
        handleAnalyze(newText);
      } else {
        setErrorAlert({
          title: 'Nothing Heard',
          message: 'No speech was detected. Please try again.',
        });
      }
    } catch (err: any) {
      // JS Error thrown by VoiceService (permission_denied)
      if (err?.message === 'permission_denied') {
        setErrorAlert({
          title: 'Microphone Permission Required',
          message: 'Please grant microphone access in Settings to use voice input.',
        });
        return;
      }

      // Native module rejections: first arg to reject() becomes err.code
      const code: string = err?.code ?? err?.message ?? '';

      // Silently ignore cancellations (user pressed mic again to stop)
      if (code === 'CANCELLED') return;

      // Show the native error message directly — it's already human-readable
      if (code.startsWith('ERROR_')) {
        const nativeMsg: string = err?.message ?? 'Speech recognition failed.';
        setErrorAlert({ title: '🎤 Voice Error', message: nativeMsg });
        return;
      }

      // Unknown / fallback
      setErrorAlert({
        title: 'Voice Error',
        message: 'Could not recognize speech. Please try again or type your meal.',
      });
    } finally {
      setIsListening(false);
      setPartialText('');
      stopWaveLoop();
    }
  }, [isListening, isLoading, startWaveLoop, stopWaveLoop, waveAnims]);

  // ── Text analysis ───────────────────────────────────────────────────────────

  const handleAnalyze = async (optionalText?: string | any) => {
    const textToAnalyze = typeof optionalText === 'string' ? optionalText : inputText;
    if (!textToAnalyze.trim()) return;
    setIsLoading(true);
    setResult(null);
    try {
      const res = await analyzeTextMeal(textToAnalyze.trim());
      setResult(res);
    } catch (error) {
      const errInfo = getTextLogErrorInfo(error);
      setErrorAlert({
        title: errInfo.title,
        message: errInfo.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteIngredient = (index: number) => {
    if (!result) return;
    const newIngredients = [...result.ingredients];
    const removed = newIngredients.splice(index, 1)[0];
    setResult({
      ...result,
      ingredients: newIngredients,
      totalCalories: Math.max(0, result.totalCalories - removed.calories),
      totalProtein: Math.max(0, result.totalProtein - removed.protein),
      totalCarbs: Math.max(0, result.totalCarbs - removed.carbs),
      totalFat: Math.max(0, result.totalFat - removed.fat),
    });
    setEditingIngredient(null);
    setEditingIndex(-1);
  };

  const handleSaveIngredient = (updatedIngredient: ScannedIngredient) => {
    if (!result || editingIndex === -1) return;
    const newIngredients = [...result.ingredients];
    const oldIngredient = newIngredients[editingIndex];
    newIngredients[editingIndex] = updatedIngredient;

    setResult({
      ...result,
      ingredients: newIngredients,
      totalCalories: Math.max(0, result.totalCalories - oldIngredient.calories + updatedIngredient.calories),
      totalProtein: Math.max(0, result.totalProtein - oldIngredient.protein + updatedIngredient.protein),
      totalCarbs: Math.max(0, result.totalCarbs - oldIngredient.carbs + updatedIngredient.carbs),
      totalFat: Math.max(0, result.totalFat - oldIngredient.fat + updatedIngredient.fat),
    });
    setEditingIngredient(null);
    setEditingIndex(-1);
  };

  const handleAddToBasket = useCallback(() => {
    if (!result) return;
    onAddToBasket(result);
    setInputText('');
    setResult(null);
    onClose();
  }, [result, onAddToBasket, onClose]);

  const handleReset = useCallback(() => {
    setResult(null);
    setInputText('');
  }, []);

  const handleExamplePress = useCallback((example: string) => {
    setInputText(example);
    setResult(null);
  }, []);

  const handleClose = useCallback(async () => {
    if (isListening) {
      await VoiceService.cancel();
      setIsListening(false);
      stopWaveLoop();
    }
    setInputText('');
    setPartialText('');
    setResult(null);
    setIsLoading(false);
    onClose();
  }, [isListening, onClose, stopWaveLoop]);

  // ── Derived ─────────────────────────────────────────────────────────────────

  const cardBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
  const border = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <X color={theme.colors.text} size={wp('6.5%')} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Sparkles color="#8b5cf6" size={wp('5%')} />
            <Text
              style={[
                styles.headerTitle,
                { color: theme.colors.text, fontFamily: theme.fonts?.black },
              ]}
            >
              {t('AddFoodScreen.aiTextModalTitle')}
            </Text>
          </View>
          <View style={{ width: wp('6.5%') }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: hp('5%') }}
        >
          {/* Subtitle */}
          <Text
            style={[
              styles.subtitle,
              { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
            ]}
          >
            {t('AddFoodScreen.aiTextSubtitle')}
          </Text>

          {/* ── Input Card ────────────────────────────────────────────── */}
          <View
            style={[
              styles.inputCard,
              {
                backgroundColor: cardBg,
                borderColor: isListening ? '#8b5cf6' : border,
                borderWidth: isListening ? 1.5 : 1,
              },
            ]}
          >
            {/* TextInput — always mounted so keyboard bridge stays active */}
            <View style={{ position: 'relative' }}>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    color: isListening ? 'transparent' : theme.colors.text,
                    fontFamily: theme.fonts?.medium,
                  },
                ]}
                placeholder={isListening ? '' : t('AddFoodScreen.aiTextPlaceholder')}
                placeholderTextColor={theme.colors.subText}
                value={inputText}
                onChangeText={(txt) => {
                  setInputText(txt);
                }}
                multiline
                maxLength={300}
                editable={!isLoading && !isListening}
                underlineColorAndroid="transparent"
                textAlignVertical="top"
                scrollEnabled={false}
              />

              {/* Waveform overlay — shown on top of TextInput while listening */}
              {isListening && (
                <View style={styles.waveOverlay}>
                  <View style={styles.waveRow}>
                    {waveAnims.map((anim, i) => (
                      <Animated.View
                        key={i}
                        style={[
                          styles.waveBar,
                          { transform: [{ scaleY: anim }] },
                        ]}
                      />
                    ))}
                  </View>
                  <Text
                    style={[
                      styles.partialText,
                      { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
                    ]}
                    numberOfLines={2}
                  >
                    {partialText || 'Listening...'}
                  </Text>
                </View>
              )}
            </View>

            {/* Action row */}
            <View style={styles.inputActions}>
              <Text style={[styles.charCount, { color: theme.colors.subText }]}>
                {isListening ? '🔴 Recording' : `${inputText.length}/300`}
              </Text>
              <View style={{ flexDirection: 'row', gap: wp('2.5%') }}>
                {/* Mic button */}
                <TouchableOpacity
                  onPress={handleMicPress}
                  disabled={isLoading}
                  style={[
                    styles.micBtn,
                    {
                      backgroundColor: isListening ? '#8b5cf6' : theme.colors.card,
                      borderColor: isListening ? '#8b5cf6' : border,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Animated.View style={{ transform: [{ scale: micScale }] }}>
                    {isListening ? (
                      <MicOff color="#FFF" size={wp('5%')} />
                    ) : (
                      <Mic color={theme.colors.subText} size={wp('5%')} />
                    )}
                  </Animated.View>
                </TouchableOpacity>

                {/* Send / Analyze button */}
                <TouchableOpacity
                  onPress={handleAnalyze}
                  disabled={isLoading || !inputText.trim() || isListening}
                  style={[
                    styles.sendBtn,
                    {
                      backgroundColor:
                        inputText.trim() && !isLoading && !isListening
                          ? '#8b5cf6'
                          : theme.colors.inputBorder,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Send color="#FFF" size={wp('4.5%')} />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Loading */}
          {isLoading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#8b5cf6" size="large" />
              <Text
                style={[
                  styles.loadingText,
                  { color: theme.colors.subText, fontFamily: theme.fonts?.medium },
                ]}
              >
                {t('AddFoodScreen.calculating')}
              </Text>
            </View>
          )}

          {/* ── Example chips ─────────────────────────────────────────── */}
          {!result && !isLoading && !isListening && (
            <>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: theme.colors.subText, fontFamily: theme.fonts?.bold },
                ]}
              >
                {t('AddFoodScreen.quickExamples')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.examplesRow}
              >
                {EXAMPLES.map((ex) => (
                  <TouchableOpacity
                    key={ex}
                    onPress={() => handleExamplePress(ex)}
                    style={[
                      styles.chip,
                      { backgroundColor: '#8b5cf615', borderColor: '#8b5cf640' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: '#8b5cf6', fontFamily: theme.fonts?.medium },
                      ]}
                    >
                      {ex}
                    </Text>
                    <ChevronRight color="#8b5cf6" size={wp('3.5%')} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          {/* ── Results ───────────────────────────────────────────────── */}
          {result && !isLoading && (
            <View style={styles.resultsSection}>
              {/* Dish card */}
              <View
                style={[
                  styles.dishCard,
                  { backgroundColor: '#8b5cf615', borderColor: '#8b5cf640' },
                ]}
              >
                <Text style={styles.dishEmoji}>{result.dishEmoji || '🍽️'}</Text>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TextInput
                      style={[
                        styles.dishName,
                        { color: theme.colors.text, fontFamily: theme.fonts?.black, padding: 0, flexShrink: 1, minWidth: wp('40%') },
                      ]}
                      value={result.dishName || ''}
                      onChangeText={(text) => setResult({ ...result, dishName: text })}
                      placeholder={t('AiTextLogModal.dishName', { defaultValue: 'Dish Name' })}
                      placeholderTextColor={theme.colors.subText}
                      multiline={false}
                    />
                    <Pencil color={theme.colors.subText} size={wp('4%')} style={{ marginLeft: wp('1.5%'), marginBottom: hp('0.8%') }} />
                  </View>
                  <View style={styles.macroRow}>
                    <Text style={[styles.macroPill, styles.macroPillRed]}>
                      🔥 {result.totalCalories} kcal
                    </Text>
                    <Text style={[styles.macroPill, styles.macroPillBlue]}>
                      💪 {result.totalProtein}g
                    </Text>
                    <Text style={[styles.macroPill, styles.macroPillAmber]}>
                      🌾 {result.totalCarbs}g
                    </Text>
                    <Text style={[styles.macroPill, styles.macroPillPink]}>
                      🥑 {result.totalFat}g
                    </Text>
                  </View>
                </View>
              </View>

              {/* Ingredient list */}
              <Text
                style={[
                  styles.sectionLabel,
                  { color: theme.colors.subText, fontFamily: theme.fonts?.bold },
                ]}
              >
                {t('AddFoodScreen.ingredients')} ({result.ingredients.length})
              </Text>
              {result.ingredients.map((ing, i) => (
                <View
                  key={`${ing.name}_${i}`}
                  style={[
                    styles.ingRow,
                    { backgroundColor: cardBg, borderColor: border },
                  ]}
                >
                  <Text style={styles.ingEmoji}>{ing.emoji || '🥗'}</Text>
                  <View style={styles.ingInfo}>
                    <Text
                      style={[
                        styles.ingName,
                        {
                          color: theme.colors.text,
                          fontFamily: theme.fonts?.bold,
                        },
                      ]}
                    >
                      {ing.name}
                    </Text>
                    <Text
                      style={[
                        styles.ingMeta,
                        {
                          color: theme.colors.subText,
                          fontFamily: theme.fonts?.medium,
                        },
                      ]}
                    >
                      {ing.quantity} · {ing.calories} kcal · P:{ing.protein}g
                      C:{ing.carbs}g F:{ing.fat}g
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%') }}>
                    <TouchableOpacity onPress={() => { setEditingIndex(i); setEditingIngredient(ing); }} style={{ padding: wp('2%') }}>
                      <Pencil color={theme.colors.subText} size={wp('4.5%')} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDeleteIngredient(i)} style={{ padding: wp('2%') }}>
                      <Trash2 color="#ef4444" size={wp('4.5%')} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {/* Actions */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={handleAddToBasket}
                  style={styles.addBtn}
                >
                  <Sparkles color="#FFF" size={wp('4.5%')} />
                  <Text
                    style={[styles.addBtnText, { fontFamily: theme.fonts?.bold }]}
                  >
                    {t('AddFoodScreen.addToBasket')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </View>

      {/* Error Alert */}
      <AppAlert
        visible={!!errorAlert}
        title={errorAlert?.title || 'Error'}
        message={errorAlert?.message || ''}
        icon="error"
        variant="error"
        cancelable={false}
        onClose={() => setErrorAlert(null)}
        actionLayout="horizontal"
        actions={[{ label: 'OK', type: 'primary', onPress: () => setErrorAlert(null) }]}
      />

      {/* Edit Ingredient Modal */}
      <EditIngredientModal
        visible={!!editingIngredient}
        ingredient={editingIngredient}
        onClose={() => {
          setEditingIngredient(null);
          setEditingIndex(-1);
        }}
        onSave={handleSaveIngredient}
        onDelete={() => {
          if (editingIndex !== -1) handleDeleteIngredient(editingIndex);
          setEditingIngredient(null);
          setEditingIndex(-1);
        }}
      />
    </Modal>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('1%'),
  },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: wp('2%') },
  headerTitle: { fontSize: wp('5.5%') },

  subtitle: {
    textAlign: 'center',
    fontSize: wp('3.8%'),
    marginHorizontal: wp('8%'),
    marginBottom: hp('2.5%'),
    lineHeight: wp('5.5%'),
  },

  inputCard: {
    marginHorizontal: wp('5%'),
    borderRadius: wp('4%'),
    padding: wp('4%'),
    marginBottom: hp('2%'),
  },

  textInput: {
    fontSize: wp('4.2%'),
    minHeight: hp('12%'),
    textAlignVertical: 'top',
    lineHeight: wp('6%'),
    marginBottom: hp('1.5%'),
  },

  // Waveform overlay — sits on top of TextInput while listening
  waveOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    gap: hp('1.5%'),
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('1.5%'),
    height: hp('6%'),
  },
  waveBar: {
    width: wp('1.8%'),
    height: hp('5%'),
    borderRadius: wp('1%'),
    backgroundColor: '#8b5cf6',
  },
  partialText: {
    fontSize: wp('3.8%'),
    textAlign: 'center',
    fontStyle: 'italic',
  },

  inputActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  charCount: { fontSize: wp('3%') },
  micBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  sendBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingContainer: {
    alignItems: 'center',
    paddingVertical: hp('4%'),
    gap: hp('1.5%'),
  },
  loadingText: { fontSize: wp('4%') },

  sectionLabel: {
    fontSize: wp('3.3%'),
    marginHorizontal: wp('5%'),
    marginBottom: hp('1.5%'),
    marginTop: hp('1%'),
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  examplesRow: { paddingLeft: wp('5%'), marginBottom: hp('2%') },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: wp('3.5%'),
    paddingVertical: hp('0.8%'),
    marginRight: wp('2%'),
    gap: wp('1%'),
  },
  chipText: { fontSize: wp('3.2%') },

  resultsSection: { marginTop: hp('1%') },

  dishCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: wp('5%'),
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
    gap: wp('3%'),
  },
  dishEmoji: { fontSize: wp('10%') },
  dishName: { fontSize: wp('4.5%'), marginBottom: hp('0.8%') },
  macroRow: { flexDirection: 'row', flexWrap: 'wrap', gap: wp('1.5%') },
  macroPill: {
    fontSize: wp('3%'),
    fontWeight: '700',
    paddingHorizontal: wp('2.5%'),
    paddingVertical: 3,
    borderRadius: 100,
  },
  macroPillRed:   { backgroundColor: '#ef444420', color: '#ef4444' },
  macroPillBlue:  { backgroundColor: '#3b82f620', color: '#3b82f6' },
  macroPillAmber: { backgroundColor: '#f59e0b20', color: '#f59e0b' },
  macroPillPink:  { backgroundColor: '#ec489920', color: '#ec4899' },

  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: wp('5%'),
    marginBottom: hp('1%'),
    padding: wp('3.5%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    gap: wp('3%'),
  },
  ingEmoji: { fontSize: wp('7%') },
  ingInfo: { flex: 1 },
  ingName: { fontSize: wp('4%'), marginBottom: 2 },
  ingMeta: { fontSize: wp('3.2%') },

  actionRow: {
    flexDirection: 'row',
    gap: wp('3%'),
    marginHorizontal: wp('5%'),
    marginTop: hp('2%'),
  },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
    paddingVertical: hp('1.8%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
  },
  resetBtnText: { fontSize: wp('4%') },
  addBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
    paddingVertical: hp('1.8%'),
    borderRadius: wp('3%'),
    backgroundColor: '#8b5cf6',
  },
  addBtnText: { color: '#FFF', fontSize: wp('4.2%') },
});

export default AiTextLogModal;
