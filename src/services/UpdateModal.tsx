import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  BackHandler,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useAppTheme } from '../theme/ThemeContext';
import { updateService, UpdateStatus } from './UpdateService';

interface Props {
  status: UpdateStatus;
  onDismiss: () => void;
}

const ACCENT = '#3B82F6';
const FORCE_ACCENT = '#EF4444';

const UpdateModal: React.FC<Props> = ({ status, onDismiss }) => {
  const { theme } = useAppTheme();
  const C = theme.colors;
  const visible = status.type !== 'none';
  const isForce = status.type === 'force';
  const accent = isForce ? FORCE_ACCENT : ACCENT;

  // Animated scale-in
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 180 }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  // Block Android back button on force update
  useEffect(() => {
    if (!isForce) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [isForce]);

  if (!visible || (status.type !== 'soft' && status.type !== 'force')) return null;

  const handleUpdateNow = () => {
    updateService.openStore(status.storeUrl);
  };

  const handleRemindLater = async () => {
    await updateService.onRemindLater();
    onDismiss();
  };

  const whatsNewLines = status.whatsNew
    ? status.whatsNew.split('\n').filter(Boolean)
    : [];

  return (
    <Modal transparent visible={visible} statusBarTranslucent animationType="none">
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.card,
            { backgroundColor: C.card, opacity: opacityAnim, transform: [{ scale: scaleAnim }] },
          ]}
        >
          {/* Top accent stripe */}
          <View style={[styles.stripe, { backgroundColor: accent }]} />

          {/* Icon */}
          <View style={[styles.iconWrap, { backgroundColor: accent + '18' }]}>
            <Text style={styles.iconEmoji}>{isForce ? '🔒' : '🚀'}</Text>
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: C.text, fontFamily: theme.fonts?.black }]}>
            {isForce ? 'Update Required' : 'Update Available'}
          </Text>
          <Text style={[styles.version, { color: accent }]}>
            Version {status.versionName}
          </Text>

          {/* Message */}
          <Text style={[styles.message, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {status.message}
          </Text>

          {/* What's new bullets */}
          {whatsNewLines.length > 0 && (
            <View style={[styles.whatsNewBox, { backgroundColor: accent + '0D', borderColor: accent + '30' }]}>
              <Text style={[styles.whatsNewTitle, { color: accent, fontFamily: theme.fonts?.bold }]}>
                What's new
              </Text>
              {whatsNewLines.map((line, i) => (
                <Text key={i} style={[styles.whatsNewLine, { color: C.text, fontFamily: theme.fonts?.medium }]}>
                  {line}
                </Text>
              ))}
            </View>
          )}

          {/* Force-update notice */}
          {isForce && (
            <View style={[styles.forceNotice, { backgroundColor: FORCE_ACCENT + '12', borderColor: FORCE_ACCENT + '30' }]}>
              <Text style={[styles.forceNoticeText, { color: FORCE_ACCENT, fontFamily: theme.fonts?.medium }]}>
                ⚠️ You must update to continue using the app.
              </Text>
            </View>
          )}

          {/* Buttons */}
          <View style={styles.btnRow}>
            {/* Remind Later — hidden on force update */}
            {!isForce && (
              <TouchableOpacity
                onPress={handleRemindLater}
                style={[styles.btnSecondary, { borderColor: C.inputBorder, backgroundColor: C.background }]}
              >
                <Text style={[styles.btnSecondaryText, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
                  Remind Later
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={handleUpdateNow}
              style={[styles.btnPrimary, { backgroundColor: accent }, isForce && { flex: 1 }]}
            >
              <Text style={[styles.btnPrimaryText, { fontFamily: theme.fonts?.black }]}>
                Update Now
              </Text>
            </TouchableOpacity>
          </View>

          {/* Soft update subtitle */}
          {!isForce && (
            <Text style={[styles.footNote, { color: C.subText }]}>
              You can continue without updating for now.
            </Text>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp('6%'),
  },
  card: {
    width: '100%',
    borderRadius: wp('5%'),
    overflow: 'hidden',
    paddingBottom: hp('2.5%'),
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  stripe: {
    height: hp('0.6%'),
    width: '100%',
  },
  iconWrap: {
    width: wp('18%'),
    height: wp('18%'),
    borderRadius: wp('9%'),
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: hp('2.5%'),
    marginBottom: hp('1.5%'),
  },
  iconEmoji: {
    fontSize: wp('10%'),
  },
  title: {
    fontSize: wp('5.5%'),
    textAlign: 'center',
    paddingHorizontal: wp('4%'),
  },
  version: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
    marginTop: hp('0.3%'),
    marginBottom: hp('1.5%'),
    fontWeight: '600',
  },
  message: {
    fontSize: wp('3.8%'),
    textAlign: 'center',
    lineHeight: wp('5.5%'),
    paddingHorizontal: wp('5%'),
    marginBottom: hp('1.5%'),
  },
  whatsNewBox: {
    marginHorizontal: wp('5%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    padding: wp('3.5%'),
    marginBottom: hp('1.5%'),
  },
  whatsNewTitle: {
    fontSize: wp('3.2%'),
    marginBottom: hp('0.6%'),
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  whatsNewLine: {
    fontSize: wp('3.5%'),
    lineHeight: wp('5.5%'),
  },
  forceNotice: {
    marginHorizontal: wp('5%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    padding: wp('3.5%'),
    marginBottom: hp('1.5%'),
  },
  forceNoticeText: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
    lineHeight: wp('5.5%'),
  },
  btnRow: {
    flexDirection: 'row',
    gap: wp('3%'),
    paddingHorizontal: wp('5%'),
    marginTop: hp('0.5%'),
  },
  btnSecondary: {
    flex: 1,
    height: hp('6%'),
    borderRadius: wp('3%'),
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondaryText: {
    fontSize: wp('3.8%'),
  },
  btnPrimary: {
    flex: 1,
    height: hp('6%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  btnPrimaryText: {
    color: '#fff',
    fontSize: wp('4%'),
  },
  footNote: {
    fontSize: wp('3%'),
    textAlign: 'center',
    marginTop: hp('1.5%'),
    paddingHorizontal: wp('5%'),
  },
});

export default UpdateModal;
