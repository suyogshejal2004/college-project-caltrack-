import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Flame, Droplets, Target, BellRing, Utensils, Award } from 'lucide-react-native';
import { useAppTheme } from '../../../../theme/ThemeContext';

interface NotificationItem {
  id: string;
  type: 'streak' | 'water' | 'goal' | 'system' | 'meal' | 'achievement';
  title: string;
  message: string;
  timeStr: string;
  isRead: boolean;
}

const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: '1',
    type: 'goal',
    title: 'Goal Crushed! 🎉',
    message: 'You hit your calorie target for the day. Great job keeping it balanced!',
    timeStr: '2h ago',
    isRead: false,
  },
  {
    id: '2',
    type: 'water',
    title: 'Hydration Check 💧',
    message: "Don't forget to drink water! You're 3 glasses away from your daily goal.",
    timeStr: '5h ago',
    isRead: false,
  },
  {
    id: '3',
    type: 'meal',
    title: 'Time for Lunch 🥗',
    message: 'It is lunchtime. Open the app to log your meal and stay on track.',
    timeStr: '1d ago',
    isRead: true,
  },
  {
    id: '4',
    type: 'streak',
    title: 'Streak Protected 🔥',
    message: 'You have logged for 3 days in a row! Keep up the incredible momentum.',
    timeStr: '1d ago',
    isRead: true,
  },
  {
    id: '5',
    type: 'system',
    title: 'Welcome to CalTrack! 🚀',
    message: 'We are thrilled to have you here. Let us crush those fitness goals together.',
    timeStr: '2d ago',
    isRead: true,
  },
];

const NotificationInboxScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  
  const [notifications, setNotifications] = useState<NotificationItem[]>(MOCK_NOTIFICATIONS);

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const handleNotificationPress = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    // Here we would typically navigate to a specific screen based on the notification type
  };

  const getIconForType = (type: NotificationItem['type']) => {
    switch (type) {
      case 'streak': return <Flame color="#f97316" size={wp('5%')} />;
      case 'water': return <Droplets color="#3b82f6" size={wp('5%')} />;
      case 'goal': return <Target color="#22c55e" size={wp('5%')} />;
      case 'meal': return <Utensils color="#eab308" size={wp('5%')} />;
      case 'achievement': return <Award color="#a855f7" size={wp('5%')} />;
      case 'system':
      default: return <BellRing color={theme.colors.primary} size={wp('5%')} />;
    }
  };

  const getIconBackground = (type: NotificationItem['type']) => {
    switch (type) {
      case 'streak': return '#f9731615';
      case 'water': return '#3b82f615';
      case 'goal': return '#22c55e15';
      case 'meal': return '#eab30815';
      case 'achievement': return '#a855f715';
      case 'system':
      default: return theme.colors.primary + '15';
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.iconButton, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
          >
            <ChevronLeft color={theme.colors.text} size={wp('6%')} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('Notifications.title', 'Notifications')}
          </Text>
        </View>

        {unreadCount > 0 && (
          <TouchableOpacity onPress={markAllAsRead}>
            <Text style={[styles.markAllText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>
              {t('Notifications.markAllRead', 'Mark all read')}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <BellRing color={theme.colors.subText} size={wp('10%')} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
              {t('Notifications.emptyTitle', "You're all caught up!")}
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {t('Notifications.emptySubtitle', 'Check back later for updates, reminders, and achievements.')}
            </Text>
          </View>
        ) : (
          notifications.map(notification => (
            <TouchableOpacity
              key={notification.id}
              activeOpacity={0.7}
              onPress={() => handleNotificationPress(notification.id)}
              style={[
                styles.notificationCard,
                { 
                  backgroundColor: notification.isRead ? theme.colors.background : theme.colors.card,
                  borderColor: theme.colors.inputBorder,
                  borderWidth: notification.isRead ? 0 : 1,
                  borderBottomWidth: 1, // Always show a separator
                }
              ]}
            >
              <View style={[styles.iconContainer, { backgroundColor: getIconBackground(notification.type) }]}>
                {getIconForType(notification.type)}
              </View>

              <View style={styles.textContainer}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: theme.colors.text, fontFamily: notification.isRead ? theme.fonts?.medium : theme.fonts?.bold }]} numberOfLines={1}>
                    {notification.title}
                  </Text>
                  <Text style={[styles.time, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                    {notification.timeStr}
                  </Text>
                </View>
                <Text style={[styles.message, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]} numberOfLines={2}>
                  {notification.message}
                </Text>
              </View>

              {!notification.isRead && (
                <View style={[styles.unreadDot, { backgroundColor: theme.colors.primary }]} />
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('4%'),
  },
  iconButton: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: wp('5.5%'),
  },
  markAllText: {
    fontSize: wp('3.5%'),
  },
  scrollContent: {
    paddingBottom: hp('5%'),
  },
  notificationCard: {
    flexDirection: 'row',
    padding: wp('4%'),
    paddingHorizontal: wp('5%'),
    alignItems: 'flex-start',
  },
  iconContainer: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3.5%'),
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingTop: hp('0.5%'),
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('0.5%'),
  },
  title: {
    fontSize: wp('4%'),
    flex: 1,
    paddingRight: wp('2%'),
  },
  time: {
    fontSize: wp('3%'),
  },
  message: {
    fontSize: wp('3.5%'),
    lineHeight: hp('2.2%'),
    paddingRight: wp('4%'),
  },
  unreadDot: {
    width: wp('2.5%'),
    height: wp('2.5%'),
    borderRadius: wp('1.25%'),
    marginTop: hp('1.5%'),
    marginLeft: wp('1%'),
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp('10%'),
    marginTop: hp('15%'),
  },
  emptyIconCircle: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('3%'),
  },
  emptyTitle: {
    fontSize: wp('5%'),
    marginBottom: hp('1%'),
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: wp('3.8%'),
    textAlign: 'center',
    lineHeight: hp('2.5%'),
  },
});

export default NotificationInboxScreen;
