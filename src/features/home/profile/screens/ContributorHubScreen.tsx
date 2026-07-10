import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, FileText, Bug, CheckCircle, Award, Smartphone } from 'lucide-react-native';
import auth from '@react-native-firebase/auth';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useShakeReporter } from '../../../../contexts/ShakeReporterContext';
import { contributorService, CommunityStats, UserContribution } from '../../../../services/ContributorService';

export const ContributorHubScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { openModalDirectly } = useShakeReporter();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const [refreshing, setRefreshing] = useState(false);
  const [communityStats, setCommunityStats] = useState<CommunityStats>({ totalBugReports: 0, totalFixedBugs: 0, rewardedUsers: 0 });
  const [userContribution, setUserContribution] = useState<UserContribution | null>(null);
  const user = auth().currentUser;

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [stats, contribution] = await Promise.all([
        contributorService.getCommunityStats(),
        contributorService.getUserContribution(),
      ]);
      setCommunityStats(stats);
      setUserContribution(contribution);
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleReportBug = () => {
    openModalDirectly('bug');
  };

  const renderTimelineStep = (number: string, title: string, desc: string, isLast = false) => (
    <View style={styles.timelineRow}>
      <View style={styles.timelineGraphic}>
        <View style={[styles.timelineNumberNode, { backgroundColor: C.primary }]}>
          <Text style={styles.timelineNumber}>{number}</Text>
        </View>
        {!isLast && <View style={[styles.timelineLine, { backgroundColor: C.primary + '50' }]} />}
      </View>
      <View style={styles.timelineContent}>
        <Text style={[styles.timelineTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{title}</Text>
        <Text style={[styles.timelineDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{desc}</Text>
      </View>
    </View>
  );

  const renderBugLevel = (label: string, icon: React.ReactNode) => (
    <View style={[styles.rewardCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
      <View style={styles.rewardIconContainer}>
        {icon}
      </View>
      <View style={styles.rewardTextContainer}>
        <Text style={[styles.rewardLabel, { color: C.text, fontFamily: theme.fonts?.bold }]}>{label}</Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('ContributorHub.title', 'Contributor Hub')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchData} tintColor={C.primary} />}
      >
        {/* Action Card */}
        <View style={styles.section}>
          <View style={[styles.actionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            <Text style={[styles.actionTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
              {t('ContributorHub.reportBugEarnRewards', 'Help Improve CalTrack AI')}
            </Text>
            <View style={[styles.shakeHighlight, { backgroundColor: C.primary + '15', borderColor: C.primary + '40' }]}>
              <Smartphone color={C.primary} size={wp('5%')} />
              <Text style={[styles.shakeHighlightText, { color: C.primary, fontFamily: theme.fonts?.bold }]}>
                {t('ContributorHub.shakeTip', 'Pro Tip: Shake your phone anywhere in the app to report a bug instantly!')}
              </Text>
            </View>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: C.primary }]} onPress={handleReportBug}>
              <Bug color="#FFF" size={wp('4.5%')} />
              <Text style={[styles.actionBtnText, { fontFamily: theme.fonts?.bold }]}>
                {t('ContributorHub.reportBug', 'Report Issue or Suggest Feature')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* My Contribution (If logged in) */}
        {user ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
              {t('ContributorHub.myContribution', 'My Contribution')}
            </Text>
            
            {/* Primary Credits Card */}
            <View style={[styles.contributionCard, { backgroundColor: C.primary + '15', borderColor: C.primary + '30', marginBottom: hp('1.5%') }]}>
              <View style={[styles.contributionItem, { alignItems: 'flex-start', paddingBottom: hp('1%') }]}>
                <Text style={[styles.contributionLabel, { color: C.text, fontFamily: theme.fonts?.bold, fontSize: wp('4%') }]}>
                  {t('ContributorRewards.aiCredits', '🤖 AI Credits Balance')}
                </Text>
                <Text style={[styles.contributionValue, { color: '#8B5CF6', fontFamily: theme.fonts?.black, fontSize: wp('8%'), marginTop: hp('0.5%') }]}>
                  {userContribution?.aiCredits || 0}
                </Text>
              </View>
            </View>

            {/* Bugs Stats Grid */}
            <View style={[styles.contributionCard, { backgroundColor: C.card, borderColor: C.inputBorder, marginBottom: hp('2%') }]}>
              <View style={[styles.contributionRow, { marginBottom: hp('2%') }]}>
                <View style={styles.contributionItem}>
                  <Text style={[styles.contributionValue, { color: C.text, fontFamily: theme.fonts?.black }]}>{userContribution?.bugReportsSubmitted || 0}</Text>
                  <Text style={[styles.contributionLabel, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('ContributorRewards.bugsSubmitted', 'Submitted Bugs')}</Text>
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View style={[styles.loginPrompt, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            <Text style={[styles.loginPromptText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
              {t('ContributorHub.notLoggedIn', 'Log in to track your contributions and earn rewards.')}
            </Text>
          </View>
        )}

        {/* How It Works */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
            {t('ContributorHub.howItWorks', 'How It Works')}
          </Text>
          <View style={[styles.timelineCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            {renderTimelineStep(
              '1', 
              t('ContributorHub.step1Title', 'Shake Device or Submit Report'), 
              t('ContributorHub.step1Desc', 'Found a bug? Just shake your phone or use the button above to let us know.')
            )}
            {renderTimelineStep(
              '2', 
              t('ContributorHub.step2Title', 'Team Reviews the Issue'), 
              t('ContributorHub.step2Desc', 'Our developers verify and prioritize your report.')
            )}
            {renderTimelineStep(
              '3', 
              t('ContributorHub.step3Title', 'Earn AI Credits'), 
              t('ContributorHub.step3Desc', 'Get AI Credits granted directly by the admin team to use across the app!'),
              true
            )}
          </View>
        </View>

        <View style={{ height: hp('5%') }} />
      </ScrollView>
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
  scrollContent: { paddingBottom: hp('4%') },
  
  actionCard: {
    padding: wp('5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('1%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontSize: wp('4.8%'),
    marginBottom: hp('1.5%'),
    textAlign: 'center',
  },
  shakeHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3%'),
    borderRadius: wp('2%'),
    borderWidth: 1,
    marginBottom: hp('2.5%'),
    width: '100%',
  },
  shakeHighlightText: {
    fontSize: wp('3.5%'),
    marginLeft: wp('2%'),
    flex: 1,
    lineHeight: wp('5%'),
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('1.5%'),
    borderRadius: wp('3%'),
    width: '100%',
    justifyContent: 'center',
  },
  actionBtnText: {
    color: '#FFF',
    fontSize: wp('3.8%'),
    marginLeft: wp('2%'),
  },

  section: {
    paddingHorizontal: wp('5%'),
    marginBottom: hp('3.5%'),
  },
  sectionTitle: {
    fontSize: wp('4.5%'),
    marginBottom: hp('1.5%'),
  },
  
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: hp('2%'),
    borderWidth: 1,
    borderRadius: wp('4%'),
    marginHorizontal: wp('1%'),
  },
  statValue: {
    fontSize: wp('5.5%'),
    marginTop: hp('1%'),
  },
  statLabel: {
    fontSize: wp('2.8%'),
    marginTop: hp('0.5%'),
    textAlign: 'center',
  },

  contributionCard: {
    borderWidth: 1,
    borderRadius: wp('4%'),
    padding: wp('4%'),
  },
  contributionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  contributionItem: {
    alignItems: 'center',
    flex: 1,
  },
  contributionValue: {
    fontSize: wp('5.5%'),
  },
  contributionLabel: {
    fontSize: wp('3.2%'),
    marginTop: hp('0.5%'),
  },

  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3%'),
    borderWidth: 1,
    borderRadius: wp('4%'),
    width: '48%',
  },
  actionIconContainer: {
    width: wp('8%'),
    height: wp('8%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('2%'),
  },
  actionBtnText: {
    fontSize: wp('3.5%'),
    flex: 1,
  },

  loginPrompt: {
    marginHorizontal: wp('5%'),
    padding: wp('4%'),
    borderWidth: 1,
    borderRadius: wp('4%'),
    alignItems: 'center',
    marginBottom: hp('3.5%'),
  },
  loginPromptText: {
    fontSize: wp('3.5%'),
  },

  timelineCard: {
    borderWidth: 1,
    borderRadius: wp('4%'),
    padding: wp('5%'),
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: hp('8%'),
  },
  timelineGraphic: {
    alignItems: 'center',
    width: wp('8%'),
    marginRight: wp('3%'),
  },
  timelineNumberNode: {
    width: wp('6%'),
    height: wp('6%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  timelineNumber: {
    color: '#FFF',
    fontSize: wp('3.2%'),
    fontWeight: 'bold',
  },
  timelineLine: {
    flex: 1,
    width: 2,
    marginTop: -wp('1%'),
    marginBottom: -wp('1%'),
    zIndex: 1,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: hp('2.5%'),
  },
  timelineTitle: {
    fontSize: wp('4%'),
    marginBottom: hp('0.5%'),
  },
  timelineDesc: {
    fontSize: wp('3.5%'),
    lineHeight: wp('5%'),
  },

  explanationCard: {
    borderWidth: 1,
    borderRadius: wp('4%'),
    padding: wp('4%'),
    marginBottom: hp('2%'),
  },
  explanationText: {
    fontSize: wp('3.5%'),
    lineHeight: wp('5%'),
  },

  rewardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  rewardCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3%'),
    borderWidth: 1,
    borderRadius: wp('3%'),
    marginBottom: hp('1.5%'),
    justifyContent: 'center',
  },
  rewardIconContainer: {
    width: wp('8%'),
    alignItems: 'center',
  },
  rewardTextContainer: {
    flex: 1,
    marginLeft: wp('2%'),
  },
  rewardLabel: {
    fontSize: wp('3.2%'),
  },
});

export default ContributorHubScreen;
