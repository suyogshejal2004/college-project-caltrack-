import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';

interface PremiumChartCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  theme: any;
  style?: ViewStyle;
}

export const PremiumChartCard: React.FC<PremiumChartCardProps> = ({
  title,
  subtitle,
  headerRight,
  children,
  theme,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <LinearGradient
        colors={[theme.colors.cardGradientStart, theme.colors.cardGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.gradient, { borderColor: theme.colors.border }]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {typeof title === 'string' ? (
              <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {title}
              </Text>
            ) : (
              title
            )}
            
            {subtitle && (
              <View style={styles.subtitleContainer}>
                {subtitle}
              </View>
            )}
          </View>
          
          {headerRight && (
            <View style={styles.headerRight}>
              {headerRight}
            </View>
          )}
        </View>

        <View style={styles.content}>
          {children}
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: wp('5%'),
    marginBottom: hp('2%'),
    borderRadius: wp('4%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  gradient: {
    borderRadius: wp('4%'),
    borderWidth: 1,
    overflow: 'hidden',
    padding: wp('4%'),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: hp('1.5%'),
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: wp('4.5%'),
  },
  subtitleContainer: {
    marginTop: hp('0.5%'),
  },
  content: {
    width: '100%',
  },
});
