import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import LinearGradient from 'react-native-linear-gradient';
import analytics from '@react-native-firebase/analytics';

import { useAppTheme } from '../theme/ThemeContext';
import { useReviewStore } from '../store/reviewStore';
import { ReviewService } from '../services/ReviewService';

export const ReviewModal = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const { isReviewModalVisible, hideReviewModal } = useReviewStore();

  if (!isReviewModalVisible) return null;

  const handleRateNow = () => {
    hideReviewModal();
    ReviewService.requestReview();
  };

  const handleMaybeLater = async () => {
    hideReviewModal();
    await analytics().logEvent('review_prompt_dismissed');
  };

  return (
    <Modal visible={isReviewModalVisible} transparent={true} animationType="fade">
      <View style={styles.overlay}>
        <View style={[styles.modalContainer, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
          <Text style={styles.emojiIcon}>⭐</Text>
          
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('review.title', 'Enjoying CalTrack AI?')}
          </Text>
          
          <Text style={[styles.description, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            {t('review.description', 'Your support helps us improve calorie tracking, AI features, and health tools for everyone.\n\nIf you’re enjoying the app, please consider leaving a review on Google Play.')}
          </Text>

          <View style={styles.buttonContainer}>
            <TouchableOpacity onPress={handleRateNow} activeOpacity={0.8} style={styles.primaryButtonWrapper}>
              <LinearGradient
                colors={[theme.colors.primary, theme.colors.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryButton}
              >
                <Text style={[styles.primaryButtonText, { fontFamily: theme.fonts?.bold }]}>
                  {t('review.rateNow', 'Rate Now')}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleMaybeLater} activeOpacity={0.8} style={styles.secondaryButton}>
              <Text style={[styles.secondaryButtonText, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
                {t('review.maybeLater', 'Maybe Later')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: wp('5%'),
  },
  modalContainer: {
    width: '100%',
    borderRadius: wp('6%'),
    padding: wp('6%'),
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 10,
  },
  emojiIcon: {
    fontSize: wp('12%'),
    marginBottom: hp('2%'),
  },
  title: {
    fontSize: wp('5.5%'),
    textAlign: 'center',
    marginBottom: hp('2%'),
  },
  description: {
    fontSize: wp('3.8%'),
    textAlign: 'center',
    lineHeight: wp('5.5%'),
    marginBottom: hp('4%'),
  },
  buttonContainer: {
    width: '100%',
    gap: hp('1.5%'),
  },
  primaryButtonWrapper: {
    width: '100%',
  },
  primaryButton: {
    width: '100%',
    paddingVertical: hp('2%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: wp('4.2%'),
  },
  secondaryButton: {
    width: '100%',
    paddingVertical: hp('2%'),
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: wp('4%'),
  },
});
