import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Toast from 'react-native-toast-message';
import { useTheme } from 'styled-components/native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import Svg, { Circle, Line, Path } from 'react-native-svg';

const WarningIcon = ({ color }: { color: string }) => (
  <Svg
    width={wp('6%')}
    height={wp('6%')}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Circle cx="12" cy="12" r="10" />
    <Line x1="12" y1="8" x2="12" y2="12" />
    <Line x1="12" y1="16" x2="12.01" y2="16" />
  </Svg>
);

const ErrorIcon = ({ color }: { color: string }) => (
  <Svg
    width={wp('6%')}
    height={wp('6%')}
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
);

const SuccessIcon = ({ color }: { color: string }) => (
  <Svg
    width={wp('6%')}
    height={wp('6%')}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <Polyline points="22 4 12 14.01 9 11.01" />{' '}
    {/* Polyline needs to be imported or written as Path */}
    <Path d="M22 4L12 14.01l-3-3" />
  </Svg>
);

export const CustomToast = () => {
  const theme = useTheme() as any;

  const BaseToast = ({ text1, text2, icon: Icon, color }: any) => (
    <View
      style={[
        styles.toastContainer,
        { backgroundColor: theme.colors.card, borderColor: color },
      ]}
    >
      <View style={[styles.iconContainer, { backgroundColor: color + '15' }]}>
        <Icon color={color} />
      </View>
      <View style={styles.textContainer}>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          {text1}
        </Text>
        {text2 ? (
          <Text style={[styles.description, { color: theme.colors.subText }]}>
            {text2}
          </Text>
        ) : null}
      </View>
    </View>
  );

  const toastConfig = {
    premiumWarning: (props: any) => (
      <BaseToast {...props} icon={WarningIcon} color={theme.colors.primary} />
    ),
    premiumError: (props: any) => (
      <BaseToast {...props} icon={ErrorIcon} color={theme.colors.error} />
    ),
    premiumSuccess: (props: any) => (
      <BaseToast
        {...props}
        icon={SuccessIcon}
        color={theme.colors.success || '#10B981'}
      />
    ),
  };

  return <Toast config={toastConfig} />;
};

const styles = StyleSheet.create({
  toastContainer: {
    width: wp('90%'),
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderRadius: hp('2%'),
    borderWidth: 1.5,
    marginTop: hp('2%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  iconContainer: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: wp('3%'),
  },
  textContainer: { flex: 1 },
  title: {
    fontFamily: 'System',
    fontWeight: 'bold',
    fontSize: wp('4%'),
    marginBottom: hp('0.2%'),
  },
  description: { fontFamily: 'System', fontSize: wp('3.5%') },
});
