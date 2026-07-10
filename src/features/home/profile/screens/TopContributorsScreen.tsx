import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Star, Crown, Users } from 'lucide-react-native';
import auth from '@react-native-firebase/auth';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { contributorService, Contributor } from '../../../../services/ContributorService';

export const TopContributorsScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const C = theme.colors;
  const isDark = C.background === '#030712';
  const currentUser = auth().currentUser;

  const [refreshing, setRefreshing] = useState(false);
  const [leaderboard, setLeaderboard] = useState<Contributor[]>([]);

  const fetchLeaderboard = useCallback(async () => {
    setRefreshing(true);
    try {
      const topContributors = await contributorService.getTopContributors(20);
      setLeaderboard(topContributors);
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const renderPodiumItem = (contributor: Contributor | undefined, rank: number) => {
    if (!contributor) return <View style={styles.podiumItemEmpty} />;
    
    let height = hp('12%');
    let color = '#9CA3AF'; // Silver
    let iconColor = '#9CA3AF';
    if (rank === 1) { height = hp('16%'); color = '#FBBF24'; iconColor = '#FBBF24'; } // Gold
    else if (rank === 3) { height = hp('9%'); color = '#B45309'; iconColor = '#B45309'; } // Bronze

    return (
      <View style={[styles.podiumItemContainer, rank === 1 && { zIndex: 10 }]}>
        <View style={styles.podiumAvatarContainer}>
          {contributor.profilePicture ? (
            <Image source={{ uri: contributor.profilePicture }} style={[styles.podiumAvatar, { borderColor: color }]} />
          ) : (
            <View style={[styles.podiumAvatar, { backgroundColor: C.primary + '20', borderColor: color, alignItems: 'center', justifyContent: 'center' }]}>
              <Users color={color} size={wp('6%')} />
            </View>
          )}
          {rank === 1 && (
            <View style={styles.crownContainer}>
              <Crown color="#FBBF24" size={wp('6%')} />
            </View>
          )}
        </View>
        <Text style={[styles.podiumName, { color: C.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
          {contributor.displayName || 'Anonymous'}
        </Text>
        <Text style={[styles.podiumPoints, { color: C.primary, fontFamily: theme.fonts?.bold }]}>
          {contributor.acceptedReports} bugs
        </Text>
        <View style={[styles.podiumBlock, { height, backgroundColor: color + '20', borderColor: color }]} >
          <Text style={[styles.podiumRankText, { color: color, fontFamily: theme.fonts?.black }]}>{rank}</Text>
        </View>
      </View>
    );
  };

  const renderItem = ({ item, index }: { item: Contributor, index: number }) => {
    const actualRank = index + 4; // Skip top 3
    const isMe = currentUser?.uid === item.uid;

    return (
      <View style={[styles.listItem, { backgroundColor: isMe ? C.primary + '10' : C.card, borderColor: isMe ? C.primary + '50' : C.inputBorder }]}>
        <View style={styles.listRank}>
          <Text style={[styles.listRankText, { color: C.subText, fontFamily: theme.fonts?.bold }]}>#{actualRank}</Text>
        </View>
        <View style={styles.listUser}>
          {item.profilePicture ? (
            <Image source={{ uri: item.profilePicture }} style={styles.listAvatar} />
          ) : (
            <View style={[styles.listAvatarPlaceholder, { backgroundColor: C.primary + '20' }]}>
              <Users color={C.primary} size={wp('4%')} />
            </View>
          )}
          <Text style={[styles.listName, { color: C.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
            {item.displayName || 'Anonymous'} {isMe && '(You)'}
          </Text>
        </View>
        <View style={styles.listPoints}>
          <Star color="#10B981" size={wp('3.5%')} style={{ marginRight: wp('1%') }} />
          <Text style={[styles.listPointsText, { color: C.text, fontFamily: theme.fonts?.bold }]}>
            {item.acceptedReports}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('ContributorRewards.leaderboardTitle', 'Top Contributors')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <FlatList
        data={leaderboard.slice(3)}
        keyExtractor={(item) => item.uid}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchLeaderboard} tintColor={C.primary} />}
        ListHeaderComponent={() => (
          <View style={styles.podiumSection}>
            {leaderboard.length > 0 ? (
              <View style={styles.podiumRow}>
                {renderPodiumItem(leaderboard[1], 2)}
                {renderPodiumItem(leaderboard[0], 1)}
                {renderPodiumItem(leaderboard[2], 3)}
              </View>
            ) : (
              <View style={{ padding: hp('5%'), alignItems: 'center' }}>
                <Text style={{ color: C.subText, fontFamily: theme.fonts?.medium }}>{t('ContributorRewards.noData', 'No data available yet.')}</Text>
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingBottom: hp('2%'),
  },
  backBtn: { padding: wp('1%') },
  headerTitle: { fontSize: wp('5%') },
  listContent: { paddingBottom: hp('5%'), paddingHorizontal: wp('5%') },
  
  podiumSection: {
    marginVertical: hp('3%'),
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: hp('28%'),
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    width: '100%',
  },
  podiumItemContainer: {
    alignItems: 'center',
    width: wp('28%'),
    marginHorizontal: wp('1%'),
  },
  podiumItemEmpty: {
    width: wp('28%'),
    marginHorizontal: wp('1%'),
  },
  podiumAvatarContainer: {
    marginBottom: hp('1%'),
    alignItems: 'center',
  },
  podiumAvatar: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: wp('7%'),
    borderWidth: 3,
  },
  crownContainer: {
    position: 'absolute',
    top: -hp('2.5%'),
    zIndex: 2,
  },
  podiumName: {
    fontSize: wp('3.5%'),
    marginBottom: hp('0.2%'),
    textAlign: 'center',
  },
  podiumPoints: {
    fontSize: wp('3.2%'),
    marginBottom: hp('1%'),
    textAlign: 'center',
  },
  podiumBlock: {
    width: '100%',
    borderTopLeftRadius: wp('3%'),
    borderTopRightRadius: wp('3%'),
    borderTopWidth: 2,
    alignItems: 'center',
    paddingTop: hp('1%'),
  },
  podiumRankText: {
    fontSize: wp('6%'),
  },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderWidth: 1,
    borderRadius: wp('4%'),
    marginBottom: hp('1.5%'),
  },
  listRank: {
    width: wp('10%'),
  },
  listRankText: {
    fontSize: wp('4%'),
  },
  listUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  listAvatar: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    marginRight: wp('3%'),
  },
  listAvatarPlaceholder: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    marginRight: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  listName: {
    fontSize: wp('4%'),
  },
  listPoints: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listPointsText: {
    fontSize: wp('4%'),
  },
});

export default TopContributorsScreen;
