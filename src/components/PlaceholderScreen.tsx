import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeContext';

interface PlaceholderScreenProps {
  title: string;
  emoji?: string;
  description?: string;
}

export const PlaceholderScreen: React.FC<PlaceholderScreenProps> = ({
  title,
  emoji = '🚧',
  description = 'This screen is coming soon!',
}) => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>{title}</Text>
        <View style={{ width: wp('7%') }} />
      </View>

      <View style={styles.body}>
        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={[styles.comingSoon, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>{title}</Text>
        <Text style={[styles.desc, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>{description}</Text>
        <View style={[styles.badge, { backgroundColor: theme.colors.primary + '20', borderColor: theme.colors.primary + '40' }]}>
          <Text style={[styles.badgeText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>Coming Soon</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
    borderBottomWidth: 0,
  },
  headerTitle: { fontSize: wp('5%') },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: wp('10%') },
  emoji: { fontSize: wp('18%'), marginBottom: hp('2%') },
  comingSoon: { fontSize: wp('6%'), marginBottom: hp('1%'), textAlign: 'center' },
  desc: { fontSize: wp('4%'), textAlign: 'center', lineHeight: wp('6%'), marginBottom: hp('3%') },
  badge: {
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('1%'),
    borderRadius: wp('5%'),
    borderWidth: 1,
  },
  badgeText: { fontSize: wp('3.5%') },
});
