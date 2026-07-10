import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, FileText, Zap, Star } from 'lucide-react-native';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';

import { useAppTheme } from '../../../../theme/ThemeContext';

interface Report {
  id: string;
  title: string;
  timestamp: any;
  status?: 'open' | 'under_review' | 'accepted' | 'approved' | 'rejected' | 'fixed';
  rewardPoints?: number;
  rewardCredits?: number;
}

export const MyReportsScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const C = theme.colors;
  const isDark = C.background === '#030712';
  const uid = auth().currentUser?.uid;

  const [refreshing, setRefreshing] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);

  const fetchReports = useCallback(async () => {
    if (!uid) return;
    setRefreshing(true);
    try {
      const snapshot = await firestore()
        .collection('bug_reports')
        .where('userId', '==', uid)
        .orderBy('timestamp', 'desc')
        .limit(20)
        .get();

      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Report[];
      setReports(data);
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  }, [uid]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const renderStatusBadge = (status: Report['status']) => {
    let bgColor = C.inputBorder;
    let textColor = C.subText;
    let text = t('ContributorRewards.statusOpen', 'Open');

    switch (status) {
      case 'open':
        bgColor = '#3B82F620'; textColor = '#3B82F6'; text = t('ContributorRewards.statusOpen', 'Open'); break;
      case 'under_review':
        bgColor = '#F59E0B20'; textColor = '#F59E0B'; text = t('ContributorRewards.statusUnderReview', 'Under Review'); break;
      case 'accepted':
      case 'approved':
        bgColor = '#10B98120'; textColor = '#10B981'; text = t('ContributorRewards.statusApproved', 'Approved'); break;
      case 'rejected':
        bgColor = '#EF444420'; textColor = '#EF4444'; text = t('ContributorRewards.statusRejected', 'Rejected'); break;
      case 'fixed':
        bgColor = '#8B5CF620'; textColor = '#8B5CF6'; text = t('ContributorRewards.statusFixed', 'Fixed'); break;
      default:
        break;
    }

    return (
      <View style={[styles.statusBadge, { backgroundColor: bgColor }]}>
        <Text style={[styles.statusText, { color: textColor, fontFamily: theme.fonts?.bold }]}>{text}</Text>
      </View>
    );
  };

  const renderItem = ({ item }: { item: Report }) => {
    let dateStr = 'Unknown Date';
    if (item.timestamp) {
      const d = item.timestamp.toDate ? item.timestamp.toDate() : new Date(item.timestamp);
      dateStr = d.toLocaleDateString();
    }

    return (
      <View style={[styles.reportCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.reportTitle, { color: C.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
            {item.title || 'Bug Report'}
          </Text>
          {renderStatusBadge(item.status || 'open')}
        </View>
        <Text style={[styles.reportDate, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
          {dateStr}
        </Text>
        
        {(item.rewardPoints || item.rewardCredits) && (
          <View style={[styles.rewardsRow, { borderTopColor: C.inputBorder }]}>
            {item.rewardPoints ? (
              <View style={[styles.rewardTag, { backgroundColor: '#F59E0B15' }]}>
                <Star color="#F59E0B" size={wp('3.5%')} />
                <Text style={[styles.rewardTagText, { color: '#F59E0B', fontFamily: theme.fonts?.bold }]}>
                  +{item.rewardPoints} pts
                </Text>
              </View>
            ) : null}
            {item.rewardCredits ? (
              <View style={[styles.rewardTag, { backgroundColor: '#8B5CF615' }]}>
                <Zap color="#8B5CF6" size={wp('3.5%')} />
                <Text style={[styles.rewardTagText, { color: '#8B5CF6', fontFamily: theme.fonts?.bold }]}>
                  +{item.rewardCredits} cr
                </Text>
              </View>
            ) : null}
          </View>
        )}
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
          {t('ContributorRewards.myReports', 'My Reports')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <FlatList
        data={reports}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchReports} tintColor={C.primary} />}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIcon, { backgroundColor: C.primary + '15' }]}>
              <FileText color={C.primary} size={wp('10%')} />
            </View>
            <Text style={[styles.emptyText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
              {refreshing ? t('ContributorHub.refreshing', 'Refreshing...') : t('ContributorRewards.noReports', "You haven't submitted any reports yet.")}
            </Text>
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
  listContent: { padding: wp('5%') },
  
  reportCard: {
    padding: wp('4%'),
    borderWidth: 1,
    borderRadius: wp('4%'),
    marginBottom: hp('1.5%'),
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('0.5%'),
  },
  reportTitle: {
    fontSize: wp('4%'),
    flex: 1,
    marginRight: wp('2%'),
  },
  reportDate: {
    fontSize: wp('3.2%'),
    marginBottom: hp('1.5%'),
  },
  statusBadge: {
    paddingHorizontal: wp('2.5%'),
    paddingVertical: hp('0.5%'),
    borderRadius: wp('2%'),
  },
  statusText: {
    fontSize: wp('3%'),
  },
  
  rewardsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: hp('1.5%'),
    gap: wp('2%'),
  },
  rewardTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('2.5%'),
    paddingVertical: hp('0.5%'),
    borderRadius: wp('2%'),
  },
  rewardTagText: {
    fontSize: wp('3.2%'),
    marginLeft: wp('1%'),
  },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: hp('10%'),
  },
  emptyIcon: {
    width: wp('20%'),
    height: wp('20%'),
    borderRadius: wp('10%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('2%'),
  },
  emptyText: {
    fontSize: wp('4%'),
    textAlign: 'center',
  },
});

export default MyReportsScreen;
