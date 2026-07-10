import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, TouchableOpacity, ActivityIndicator, Image, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Animated } from 'react-native';
import { useAppTheme } from '../../theme/ThemeContext';
import { reportService } from '../../services/ReportService';
import { useTranslation } from 'react-i18next';
import LottieView from 'lottie-react-native';
import { ReviewService } from '../../services/ReviewService';
import { VoiceService } from '../../services/VoiceService';
import { Mic, MicOff } from 'lucide-react-native';

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  type: 'bug' | 'feature';
  screenshotUri: string | null;
  currentScreen: string;
}

const ReportModal: React.FC<ReportModalProps> = ({ visible, onClose, type, screenshotUri, currentScreen }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isListeningTitle, setIsListeningTitle] = useState(false);
  const [isListeningDesc, setIsListeningDesc] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isListeningTitle || isListeningDesc) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 400, useNativeDriver: true })
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isListeningTitle, isListeningDesc]);

  const startListening = async (field: 'title' | 'description') => {
    if (!VoiceService.isAvailable()) {
      alert(t('common.voiceNotSupported', 'Voice input is not supported on this device.'));
      return;
    }
    
    try {
      if (field === 'title') setIsListeningTitle(true);
      else setIsListeningDesc(true);
      
      const text = await VoiceService.listen('en-IN');
      
      if (text.trim()) {
        if (field === 'title') {
          setTitle(prev => prev ? `${prev} ${text.trim()}` : text.trim());
        } else {
          setDescription(prev => prev ? `${prev} ${text.trim()}` : text.trim());
        }
      }
    } catch (e: any) {
      if (e?.message === 'permission_denied') {
        alert(t('common.micPermissionDenied', 'Please grant microphone access in settings.'));
      } else if (e?.code !== 'CANCELLED') {
        alert(t('common.voiceError', 'Could not recognize speech.'));
      }
    } finally {
      if (field === 'title') setIsListeningTitle(false);
      else setIsListeningDesc(false);
    }
  };

  const stopListening = async () => {
    await VoiceService.stop();
  };

  const handleSubmit = () => {
    if (!title.trim() || !description.trim()) {
      alert(t('ReportModal.fillFields', 'Please fill out both title and description.'));
      return;
    }

    // Instantly show success UI for best UX
    setSuccess(true);

    // Fire off upload and submission in the background without making user wait
    reportService.submitReport(type, {
      title,
      description,
      screenshotUri: screenshotUri || undefined,
      currentScreen,
    }).catch(e => {
      console.warn('Background report submission failed:', e);
    });
  };

  if (success) {
    return (
      <Modal visible={visible} animationType="fade">
        <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
          <LottieView
            source={require('../../assets/lottie/Success.json')}
            autoPlay
            loop={false}
            style={{ width: 120, height: 120, marginBottom: 10 }}
          />
          <Text style={[styles.title, { color: theme.colors.text }]}>{t('ReportModal.thankYou', 'Thank You!')}</Text>
          <Text style={[styles.subtitle, { color: theme.colors.text, opacity: 0.7, textAlign: 'center' }]}>
            {type === 'bug' ? t('ReportModal.bugSubmitted', 'Your bug report has been submitted.') : t('ReportModal.featureSubmitted', 'Your feature request has been submitted.')}
          </Text>
          {type === 'bug' && (
            <Text style={[styles.subtitle, { color: theme.colors.primary, marginTop: 15, textAlign: 'center', fontWeight: 'bold' }]}>
              {t('ReportModal.reviewMessage', 'Our team will check if this bug is valid. If so, we will increase your AI Credit balance!')}
            </Text>
          )}

          <TouchableOpacity 
            style={[styles.doneButton, { backgroundColor: theme.colors.primary }]} 
            onPress={() => {
              setSuccess(false);
              setTitle('');
              setDescription('');
              onClose();
              if (type === 'bug') {
                ReviewService.triggerSmartReview('bug_report_submitted');
              }
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.doneButtonText}>{t('common.done', 'Done')}</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} disabled={loading}>
              <Text style={[styles.headerBtn, { color: theme.colors.text }]}>{t('common.cancel', 'Cancel')}</Text>
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
              {type === 'bug' ? t('ReportModal.reportBugTitle', 'Report a Bug') : t('ReportModal.suggestFeatureTitle', 'Suggest a Feature')}
            </Text>
            <TouchableOpacity onPress={handleSubmit} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#32ADE6" />
              ) : (
                <Text style={[styles.headerBtn, styles.submitBtn, { color: '#32ADE6' }]}>{t('common.submit', 'Submit')}</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form} keyboardShouldPersistTaps="handled">
            <View style={styles.labelRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[styles.label, { color: theme.colors.text }]}>{t('ReportModal.titleLabel', 'Title')}</Text>
                {isListeningTitle && <Text style={{ color: '#ef4444', fontSize: 12, marginLeft: 8, fontStyle: 'italic' }}>Listening...</Text>}
              </View>
              <TouchableOpacity onPress={() => isListeningTitle ? stopListening() : startListening('title')} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
                <Animated.View style={{ transform: [{ scale: isListeningTitle ? pulseAnim : 1 }] }}>
                 {isListeningTitle ? <MicOff color="#ef4444" size={20} /> : <Mic color={theme.colors.subText} size={20} />}
                </Animated.View>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.card, color: theme.colors.text, borderColor: theme.colors.border }]}
              placeholder={type === 'bug' ? t('ReportModal.bugPlaceholder', 'What went wrong?') : t('ReportModal.featurePlaceholder', 'Feature idea')}
              placeholderTextColor="#888"
              value={title}
              onChangeText={setTitle}
              maxLength={100}
            />

            <View style={styles.labelRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[styles.label, { color: theme.colors.text }]}>{t('ReportModal.descLabel', 'Description')}</Text>
                {isListeningDesc && <Text style={{ color: '#ef4444', fontSize: 12, marginLeft: 8, fontStyle: 'italic' }}>Listening...</Text>}
              </View>
              <TouchableOpacity onPress={() => isListeningDesc ? stopListening() : startListening('description')} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
                <Animated.View style={{ transform: [{ scale: isListeningDesc ? pulseAnim : 1 }] }}>
                 {isListeningDesc ? <MicOff color="#ef4444" size={20} /> : <Mic color={theme.colors.subText} size={20} />}
                </Animated.View>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, styles.textArea, { backgroundColor: theme.colors.card, color: theme.colors.text, borderColor: theme.colors.border }]}
              placeholder={type === 'bug' ? t('ReportModal.bugDescPlaceholder', 'Please describe the issue and how to reproduce it...') : t('ReportModal.featureDescPlaceholder', 'Describe how this feature would work...')}
              placeholderTextColor="#888"
              multiline
              textAlignVertical="top"
              value={description}
              onChangeText={setDescription}
            />

            {type === 'bug' && screenshotUri && (
              <View style={styles.screenshotContainer}>
                <Text style={[styles.label, { color: theme.colors.text }]}>{t('ReportModal.attachedScreenshot', 'Attached Screenshot')}</Text>
                <Image source={{ uri: screenshotUri }} style={styles.screenshot} />
              </View>
            )}
            
            <Text style={[styles.footerText, { color: theme.colors.text }]}>
              {t('ReportModal.metadataNote', 'Technical device metadata will be included to help us investigate.')}
            </Text>
          </ScrollView>

        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150,150,150,0.1)',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerBtn: {
    fontSize: 16,
  },
  submitBtn: {
    fontWeight: 'bold',
  },
  form: {
    padding: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
  },
  textArea: {
    height: 120,
    paddingTop: 14,
  },
  screenshotContainer: {
    marginTop: 24,
  },
  screenshot: {
    width: 120,
    height: 240,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.2)',
    resizeMode: 'cover',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
  },
  footerText: {
    marginTop: 24,
    fontSize: 12,
    opacity: 0.5,
    textAlign: 'center',
  },
  doneButton: {
    marginTop: 30,
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 25,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ReportModal;
