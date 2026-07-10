import React, { useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  Easing,
  TouchableWithoutFeedback,
} from 'react-native';
import { useTheme } from 'styled-components/native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import Svg, { Path, Circle, Line, Polyline, Rect } from 'react-native-svg';

// ─── ICON LIBRARY ──────────────────────────────────────────────────────────────

const AlertIcons = {
  info: ({ color }: { color: string }) => (
    <Svg
      width={wp('7%')}
      height={wp('7%')}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Circle cx="12" cy="12" r="10" />
      <Line x1="12" y1="16" x2="12" y2="12" />
      <Line x1="12" y1="8" x2="12.01" y2="8" />
    </Svg>
  ),
  error: ({ color }: { color: string }) => (
    <Svg
      width={wp('7%')}
      height={wp('7%')}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Circle cx="12" cy="12" r="10" />
      <Line x1="15" y1="9" x2="9" y2="15" />
      <Line x1="9" y1="9" x2="15" y2="15" />
    </Svg>
  ),
  warning: ({ color }: { color: string }) => (
    <Svg
      width={wp('7%')}
      height={wp('7%')}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <Line x1="12" y1="9" x2="12" y2="13" />
      <Line x1="12" y1="17" x2="12.01" y2="17" />
    </Svg>
  ),
  success: ({ color }: { color: string }) => (
    <Svg
      width={wp('7%')}
      height={wp('7%')}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <Polyline points="22 4 12 14.01 9 11.01" />
    </Svg>
  ),
};

// ─── TYPES ─────────────────────────────────────────────────────────────────────

export type AlertVariant = 'info' | 'error' | 'warning' | 'success';
export type AlertIconType = keyof typeof AlertIcons;

export interface AlertAction {
  label: string; // 🌍 Note: Pass translated strings here, e.g., t('common.cancel')
  onPress: () => void;
  type?: 'primary' | 'secondary' | 'danger';
}

export interface AppAlertProps {
  visible: boolean;
  onClose: () => void;
  title: string; // 🌍 Pass translated string
  message: string | React.ReactNode; // 🌍 Pass translated string
  icon?: AlertIconType;
  variant?: AlertVariant;
  actions: AlertAction[];
  cancelable?: boolean; // 👈 Allow clicking outside to close
  actionLayout?: 'vertical' | 'horizontal'; // 👈 Better layout control for i18n
}

// ─── COMPONENT ────────────────────────────────────────────────────────────────

const AppAlert: React.FC<AppAlertProps> = ({
  visible,
  onClose,
  title,
  message,
  icon = 'info',
  variant = 'info',
  actions = [],
  cancelable = false,
  actionLayout = 'vertical',
}) => {
  const theme = useTheme() as any;
  const styles = useStyles(theme);

  // Spring scale animation
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          damping: 18,
          stiffness: 220,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.85);
      opacityAnim.setValue(0);
    }
  }, [visible]);

  // 🚨 DYNAMIC THEME CONFIG: Now strictly uses your AppTheme colors!
  // Appends '20' for 12% opacity background badges
  const variantConfig = useMemo(
    () => ({
      info: { bg: theme.colors.primary + '20', icon: theme.colors.primary },
      error: { bg: theme.colors.error + '20', icon: theme.colors.error },
      warning: { bg: '#F59E0B20', icon: '#F59E0B' }, // Fallback if warning isn't in theme yet
      success: { bg: theme.colors.success + '20', icon: theme.colors.success },
    }),
    [theme],
  );

  const cfg = variantConfig[variant];
  const IconComponent = AlertIcons[icon];

  const getActionStyle = (
    type: AlertAction['type'] = 'primary',
    isHorizontal: boolean,
  ) => {
    const baseStyle = [styles.baseAction, isHorizontal && { flex: 1 }];
    switch (type) {
      case 'secondary':
        return [...baseStyle, styles.actionSecondary];
      case 'danger':
        return [
          ...baseStyle,
          styles.actionPrimary,
          {
            backgroundColor: theme.colors.error,
            shadowColor: theme.colors.error,
          },
        ];
      default:
        return [...baseStyle, styles.actionPrimary];
    }
  };

  const getActionTextStyle = (type: AlertAction['type'] = 'primary') => {
    switch (type) {
      case 'secondary':
        return styles.actionSecondaryText;
      default:
        return styles.actionPrimaryText;
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (cancelable) onClose();
      }}
    >
      {/* 🚨 BACKDROP DISMISSAL */}
      <TouchableWithoutFeedback
        onPress={() => {
          if (cancelable) onClose();
        }}
      >
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.card,
                { opacity: opacityAnim, transform: [{ scale: scaleAnim }] },
              ]}
            >
              {/* Icon badge */}
              <View style={[styles.iconBadge, { backgroundColor: cfg.bg }]}>
                <IconComponent color={cfg.icon} />
              </View>

              {/* Title */}
              <Text style={styles.title}>{title}</Text>

              {/* Message (Supports dynamic font sizing for i18n) */}
              {typeof message === 'string' ? (
                <Text style={styles.message}>{message}</Text>
              ) : (
                <View style={styles.messageWrapper}>{message}</View>
              )}

              {/* Divider */}
              <View style={styles.divider} />

              {/* 🚨 DYNAMIC LAYOUT FOR ACTIONS */}
              <View
                style={
                  actionLayout === 'horizontal'
                    ? styles.actionsHorizontal
                    : styles.actionsVertical
                }
              >
                {actions.map((action, index) => (
                  <TouchableOpacity
                    key={index}
                    style={getActionStyle(
                      action.type,
                      actionLayout === 'horizontal',
                    )}
                    onPress={action.onPress}
                    activeOpacity={0.8}
                  >
                    {/* Handles long localized strings cleanly */}
                    <Text
                      style={getActionTextStyle(action.type)}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {action.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

// ─── STYLES ───────────────────────────────────────────────────────────────────

const useStyles = (theme: any) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)', // Slightly darker for better focus
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: wp('8%'),
    },
    card: {
      width: '100%',
      backgroundColor: theme.colors.card,
      borderRadius: hp('3.5%'),
      paddingHorizontal: wp('6%'),
      paddingTop: wp('8%'),
      paddingBottom: wp('6%'),
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 15 },
      shadowOpacity: 0.25,
      shadowRadius: 25,
      elevation: 20,
    },
    iconBadge: {
      width: wp('18%'),
      height: wp('18%'),
      borderRadius: wp('9%'),
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: hp('2.5%'),
    },
    title: {
      fontFamily: theme.fonts?.black || 'System',
      fontSize: wp('5.5%'),
      color: theme.colors.text,
      textAlign: 'center',
      marginBottom: hp('1.5%'),
      letterSpacing: -0.5,
    },
    message: {
      fontFamily: theme.fonts?.regular || 'System',
      fontSize: wp('4%'),
      color: theme.colors.subText,
      textAlign: 'center',
      lineHeight: wp('6%'),
    },
    messageWrapper: {
      width: '100%',
      alignItems: 'center',
    },
    divider: {
      width: '100%',
      height: 1,
      backgroundColor: theme.colors.inputBorder,
      marginVertical: hp('2.5%'),
    },

    // Layouts
    actionsVertical: {
      width: '100%',
      gap: hp('1.5%'),
    },
    actionsHorizontal: {
      width: '100%',
      flexDirection: 'row',
      gap: wp('3%'),
      justifyContent: 'space-between',
    },

    // Action Buttons
    baseAction: {
      height: hp('6.5%'),
      borderRadius: hp('3.25%'),
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: wp('4%'),
    },
    actionPrimary: {
      backgroundColor: theme.colors.primary,
      shadowColor: theme.colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 5,
    },
    actionPrimaryText: {
      fontFamily: theme.fonts?.bold || 'System',
      fontSize: wp('4%'),
      color: '#FFFFFF',
      letterSpacing: 0.5,
    },
    actionSecondary: {
      backgroundColor:
        theme.colors.secondaryButton || theme.colors.inputBackground, // Uses your new secondary button color!
      borderWidth: 1,
      borderColor: theme.colors.inputBorder,
    },
    actionSecondaryText: {
      fontFamily: theme.fonts?.bold || 'System',
      fontSize: wp('4%'),
      color: theme.colors.text, // Better contrast
    },
  });

export default AppAlert;
