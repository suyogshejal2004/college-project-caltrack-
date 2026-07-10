/**
 * BatteryOptimizationPrompt.tsx
 *
 * Themed bottom-sheet prompt asking users to exempt the app
 * from Android battery optimization for reliable reminders.
 */

import React, { useEffect, useRef } from 'react';
import {
  Modal, View, Text, TouchableOpacity, StyleSheet,
  Animated, Easing, Platform,
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import Svg, { Path, Circle } from 'react-native-svg';
import { useTheme } from 'styled-components/native';
import { BatteryOptimizationService } from '../services/BatteryOptimizationService';

interface Props {
  visible: boolean;
  onClose: () => void;
}

// Battery icon SVG
const BatteryIcon = ({ color }: { color: string }) => (
  <Svg width={wp('9%')} height={wp('9%')} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M6 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2" />
    <Path d="M11 11v2" />
    <Path d="M13 11v2" />
    <Circle cx="12" cy="12" r="0" />
    <Path d="M6 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" />
    <Path d="M11 10l-2 4h6l-2-4" />
  </Svg>
);

const BatteryOptimizationPrompt: React.FC<Props> = ({ visible, onClose }) => {
  const theme = useTheme() as any;
  const C = theme.colors;
  const slideAnim = useRef(new Animated.Value(300)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          damping: 20,
          stiffness: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      slideAnim.setValue(300);
      opacityAnim.setValue(0);
    }
  }, [visible]);

  if (Platform.OS !== 'android') return null;

  const handleAllow = async () => {
    onClose();
    await BatteryOptimizationService.onAllow();
  };

  const handleMaybeLater = async () => {
    onClose();
    await BatteryOptimizationService.onMaybeLater();
  };

  const styles = makeStyles(theme, C);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleMaybeLater}
    >
      {/* Backdrop */}
      <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={handleMaybeLater} />
      </Animated.View>

      {/* Bottom Sheet */}
      <Animated.View style={[styles.sheet, { backgroundColor: C.card, transform: [{ translateY: slideAnim }] }]}>
        {/* Handle */}
        <View style={[styles.handle, { backgroundColor: C.inputBorder }]} />

        {/* Icon badge */}
        <View style={[styles.iconBadge, { backgroundColor: '#F59E0B20' }]}>
          <BatteryIcon color="#F59E0B" />
        </View>

        {/* Title */}
        <Text style={[styles.title, { color: C.text, fontFamily: theme.fonts?.black }]}>
          Reliable Reminders
        </Text>

        {/* Message */}
        <Text style={[styles.message, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
          For reliable reminders, allow{' '}
          <Text style={{ color: C.text, fontFamily: theme.fonts?.bold }}>CalTrack AI</Text>
          {' '}to run without battery restrictions.{'\n\n'}
          Some Android devices may delay or block notifications otherwise.
        </Text>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: C.inputBorder }]} />

        {/* Info rows */}
        <View style={styles.infoRow}>
          <Text style={styles.bullet}>✅</Text>
          <Text style={[styles.infoText, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
            Water drink reminders arrive on time
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.bullet}>✅</Text>
          <Text style={[styles.infoText, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
            Meal logging reminders are not skipped
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.bullet}>✅</Text>
          <Text style={[styles.infoText, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
            No impact on your battery life in practice
          </Text>
        </View>

        {/* Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            onPress={handleMaybeLater}
            style={[styles.btnSecondary, { backgroundColor: C.inputBorder }]}
            activeOpacity={0.8}
          >
            <Text style={[styles.btnSecondaryText, { color: C.text, fontFamily: theme.fonts?.bold }]}>
              Maybe Later
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleAllow}
            style={[styles.btnPrimary, { backgroundColor: '#F59E0B' }]}
            activeOpacity={0.85}
          >
            <Text style={[styles.btnPrimaryText, { fontFamily: theme.fonts?.black }]}>
              ⚡ Allow
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
};

const makeStyles = (theme: any, C: any) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    sheet: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      borderTopLeftRadius: wp('7%'),
      borderTopRightRadius: wp('7%'),
      paddingHorizontal: wp('6%'),
      paddingBottom: hp('5%'),
      paddingTop: hp('1.5%'),
      elevation: 24,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -6 },
      shadowOpacity: 0.2,
      shadowRadius: 16,
    },
    handle: {
      width: wp('10%'),
      height: 4,
      borderRadius: 2,
      alignSelf: 'center',
      marginBottom: hp('2.5%'),
    },
    iconBadge: {
      width: wp('18%'),
      height: wp('18%'),
      borderRadius: wp('9%'),
      alignSelf: 'center',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: hp('2%'),
    },
    title: {
      fontSize: wp('5.5%'),
      textAlign: 'center',
      marginBottom: hp('1.5%'),
      letterSpacing: -0.3,
    },
    message: {
      fontSize: wp('3.8%'),
      textAlign: 'center',
      lineHeight: wp('5.8%'),
      marginBottom: hp('2%'),
    },
    divider: {
      height: 1,
      marginVertical: hp('2%'),
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: hp('1%'),
      gap: wp('2.5%'),
    },
    bullet: { fontSize: wp('4%') },
    infoText: { fontSize: wp('3.8%'), flex: 1, lineHeight: wp('5.5%') },
    btnRow: {
      flexDirection: 'row',
      gap: wp('3%'),
      marginTop: hp('2.5%'),
    },
    btnSecondary: {
      flex: 1,
      height: hp('6.5%'),
      borderRadius: hp('3.25%'),
      justifyContent: 'center',
      alignItems: 'center',
    },
    btnSecondaryText: { fontSize: wp('4%') },
    btnPrimary: {
      flex: 1.6,
      height: hp('6.5%'),
      borderRadius: hp('3.25%'),
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 4,
      shadowColor: '#F59E0B',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
    btnPrimaryText: { fontSize: wp('4.2%'), color: '#fff' },
  });

export default BatteryOptimizationPrompt;
