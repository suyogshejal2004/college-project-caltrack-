import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { Flame, X, Trophy, Calendar } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../../theme/ThemeContext';

interface StreakModalProps {
  visible: boolean;
  onClose: () => void;
  currentStreak: number;
  longestStreak: number;
  last7Days: { date: string; logged: boolean }[];
}

export const StreakModal: React.FC<StreakModalProps> = ({
  visible,
  onClose,
  currentStreak,
  longestStreak,
  last7Days,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  const isStreakActive = currentStreak > 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        
        <View style={[styles.content, { backgroundColor: theme.colors.background }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
              {t('Home.yourStreak', 'Your Streak')}
            </Text>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.colors.card }]}>
              <X color={theme.colors.text} size={wp('5%')} />
            </TouchableOpacity>
          </View>

          {/* Hero Flame */}
          <View style={styles.heroContainer}>
            <View style={[styles.flameCircle, { backgroundColor: isStreakActive ? '#f9731615' : theme.colors.card }]}>
              <Flame color={isStreakActive ? '#f97316' : theme.colors.subText} size={wp('15%')} />
            </View>
            <Text style={[styles.streakNumber, { color: isStreakActive ? '#f97316' : theme.colors.text, fontFamily: theme.fonts?.black }]}>
              {currentStreak}
            </Text>
            <Text style={[styles.streakSubtitle, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {currentStreak === 1 ? t('Home.dayStreak', 'Day Streak') : t('Home.daysStreak', 'Days Streak')}
            </Text>
            
            <Text style={[styles.message, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>
              {isStreakActive 
                ? t('Home.streakActiveMsg', "You're on a roll! Keep logging every day to maintain your streak.")
                : t('Home.streakLostMsg', "Log your first meal today to start your streak!")}
            </Text>
          </View>

          {/* 7-Day History Bubbles */}
          <View style={[styles.weekContainer, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
              {t('Home.last7Days', 'Last 7 Days')}
            </Text>
            <View style={styles.bubblesRow}>
              {last7Days.map((day, idx) => {
                const dateObj = new Date(day.date);
                const dayName = dateObj.toLocaleDateString(undefined, { weekday: 'narrow' });
                return (
                  <View key={`streak-day-${idx}`} style={styles.bubbleCol}>
                    <View 
                      style={[
                        styles.bubble, 
                        day.logged 
                          ? { backgroundColor: '#f97316', borderColor: '#f97316' } 
                          : { backgroundColor: theme.colors.background, borderColor: theme.colors.inputBorder }
                      ]}
                    >
                      {day.logged && <Flame color="#FFF" size={wp('3.5%')} />}
                    </View>
                    <Text style={[styles.bubbleDay, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                      {dayName}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Longest Streak Stat */}
          <View style={[styles.statCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.statIcon, { backgroundColor: '#eab30820' }]}>
              <Trophy color="#eab308" size={wp('6%')} />
            </View>
            <View style={styles.statTexts}>
              <Text style={[styles.statTitle, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                {t('Home.longestStreak', 'Longest Streak')}
              </Text>
              <Text style={[styles.statValue, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {longestStreak} {longestStreak === 1 ? t('Home.day', 'day') : t('Home.days', 'days')}
              </Text>
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.primaryBtn, { backgroundColor: theme.colors.primary }]}
            onPress={onClose}
          >
            <Text style={[styles.primaryBtnText, { fontFamily: theme.fonts?.bold }]}>
              {t('Home.keepItUp', 'Keep it up!')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    paddingHorizontal: wp('6%'),
    paddingTop: hp('3%'),
    paddingBottom: hp('5%'),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('3%'),
  },
  title: {
    fontSize: wp('6%'),
  },
  closeBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('4.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContainer: {
    alignItems: 'center',
    marginBottom: hp('4%'),
  },
  flameCircle: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('1.5%'),
  },
  streakNumber: {
    fontSize: wp('10%'),
  },
  streakSubtitle: {
    fontSize: wp('4%'),
    marginBottom: hp('1.5%'),
  },
  message: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
    lineHeight: hp('2.5%'),
    paddingHorizontal: wp('5%'),
  },
  weekContainer: {
    padding: wp('4%'),
    borderRadius: wp('4%'),
    marginBottom: hp('2%'),
  },
  sectionTitle: {
    fontSize: wp('3.5%'),
    marginBottom: hp('2%'),
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bubblesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bubbleCol: {
    alignItems: 'center',
    gap: hp('1%'),
  },
  bubble: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleDay: {
    fontSize: wp('3%'),
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderRadius: wp('4%'),
    marginBottom: hp('4%'),
  },
  statIcon: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  statTexts: {
    flex: 1,
  },
  statTitle: {
    fontSize: wp('3.5%'),
    marginBottom: hp('0.5%'),
  },
  statValue: {
    fontSize: wp('4.5%'),
  },
  primaryBtn: {
    height: hp('6.5%'),
    borderRadius: hp('2%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: wp('4%'),
  },
});
