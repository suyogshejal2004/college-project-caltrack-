import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  Search,
  Plus,
  ChevronLeft,
  Trash2,
  Zap,
  Sparkles,
  History,
} from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../theme/ThemeContext';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { useActivityStore } from '../store/activityStore';
import { activityLocalService, ActivityItem } from '../services/activityLocalService';
import AppAlert from '../../../components/AppAlert';
import { Logger } from '../../../utils/logger';
import { database } from '../../../database';
import Activity from '../../../database/models/Activity';
import User from '../../../database/models/User';
import { Q } from '@nozbe/watermelondb';
import { bannerAdUnitId } from '../../../services/AdService';
import { SubscriptionHelper } from '../../../utils/SubscriptionHelper';
import { getLocalDateString } from '../../../utils/dateUtils';
import AiActivityModal from '../../../components/AiActivityModal';
import { AiActivityScanResult } from '../services/AiActivityService';
import { useTranslation } from 'react-i18next';
import auth from '@react-native-firebase/auth';
import RemoteConfigService from '../../../services/RemoteConfigService';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { Pressable } from 'react-native';

const TABS = ['All', 'Recent', 'Favorites', 'Personal'];
const LIMIT = 15;

// ─── Animated Activity Card (extracted so hooks are legal) ───────────────────

interface AnimatedCardProps {
  item: ActivityItem;
  theme: any;
  isFav: boolean;
  kcalPerHour: number;
  activeTab: string;
  onPress: () => void;
  onFavPress: () => void;
  onDeletePress: () => void;
}

const AnimatedActivityCard: React.FC<AnimatedCardProps> = ({
  item, theme, isFav, kcalPerHour, activeTab, onPress, onFavPress, onDeletePress,
}) => {
  const pressScale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        style={[styles.activityCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
        onPress={onPress}
        onPressIn={() => { pressScale.value = withSpring(0.96, { damping: 20, stiffness: 400 }); }}
        onPressOut={() => { pressScale.value = withSpring(1, { damping: 12, stiffness: 200 }); }}
      >
        <View style={styles.activityCardLeft}>
          <View style={[styles.emojiContainer, { backgroundColor: theme.colors.background }]}>
            <Text style={{ fontSize: wp('6%') }}>{item.emoji || '🏃'}</Text>
          </View>
          <View style={styles.activityInfo}>
            <Text style={[styles.activityName, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.activityCategory, { color: theme.colors.subText }]}>
              {item.category.charAt(0).toUpperCase() + item.category.slice(1)} • ~{kcalPerHour} kcal/hr
            </Text>
          </View>
        </View>
        <View style={styles.activityCardRight}>
          <TouchableOpacity onPress={onFavPress} style={styles.actionBtn}>
            <Text style={{ fontSize: wp('5%') }}>{isFav ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
          {activeTab !== 'All' && (
            <TouchableOpacity onPress={onDeletePress} style={styles.actionBtn}>
              <Trash2 color={theme.colors.subText} size={wp('5%')} />
            </TouchableOpacity>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
};

const AddActivityScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const selectedDateStr = route.params?.selectedDateStr || getLocalDateString();

  const [activeTab, setActiveTab] = useState(TABS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(0);
  const [userWeight, setUserWeight] = useState(70); // Default 70kg

  const [searchResults, setSearchResults] = useState<ActivityItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [personalActivities, setPersonalActivities] = useState<ActivityItem[]>([]);
  const [allActivities, setAllActivities] = useState<ActivityItem[]>([]);
  
  const [isDeleteAlertVisible, setDeleteAlertVisible] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<ActivityItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [isPremiumAlertVisible, setPremiumAlertVisible] = useState(false);
  const [premiumAlertMsg, setPremiumAlertMsg] = useState('');
  const [isAiModalVisible, setAiModalVisible] = useState(false);
  const [aiSuccessAlert, setAiSuccessAlert] = useState<{ visible: boolean; message: string; title: string }>({ visible: false, message: '', title: '' });
  const [isAdLoaded, setIsAdLoaded] = useState(false);

  const { recentActivities, favorites, removeRecentActivity, removeFavoriteActivity, toggleFavorite } = useActivityStore();

  useEffect(() => {
    const fetchWeight = async () => {
      try {
        const uid = auth().currentUser?.uid;
        if (!uid) return;
        const users = await database.collections.get<User>('users')
          .query(Q.where('firebase_uid', uid))
          .fetch();
        if (users.length > 0 && users[0].currentWeight) {
          let weight = users[0].currentWeight;
          if (users[0].weightUnit === 'lbs') {
            weight = weight * 0.453592;
          }
          setUserWeight(weight);
        }
      } catch (e) {
        Logger.error(e);
      }
    };
    fetchWeight();
  }, []);

  useEffect(() => {
    if (activeTab === 'Personal') {
      fetchPersonalActivities();
    } else if (activeTab === 'All' && searchQuery.trim() === '') {
      fetchAllActivities();
    }
  }, [activeTab]);

  const fetchPersonalActivities = async () => {
    setRefreshing(true);
    try {
      const customOnly = await activityLocalService.getPersonalActivities(50, 0);
      setPersonalActivities(customOnly);
    } catch (e) {
      Logger.error(e);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchAllActivities = async () => {
    setRefreshing(true);
    try {
      // Just fetch the first 50 activities to show when not searching
      const dbActivities = await database.collections.get<Activity>('activities').query().fetch();
      setAllActivities(dbActivities.map(activityLocalService.mapDbToActivityItem).slice(0, 50));
    } catch (e) {
      Logger.error(e);
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    if (activeTab === 'Personal') {
      fetchPersonalActivities();
    } else if (activeTab === 'All' && !searchQuery) {
      fetchAllActivities();
    } else {
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(0);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (activeTab === 'All' && debouncedQuery) {
      performLocalSearch();
    }
  }, [debouncedQuery, page]);

  const performLocalSearch = async () => {
    if (!debouncedQuery) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const dbResults = await activityLocalService.searchLocalActivities(debouncedQuery, LIMIT, page);
      if (dbResults.length > 0) {
        if (page === 0) {
          setSearchResults(dbResults);
        } else {
          setSearchResults((prev) => [...prev, ...dbResults]);
        }
      }
    } catch (error) {
      Logger.error(error);
    } finally {
      setIsSearching(false);
    }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setDeleteAlertVisible(false);
    try {
      if (activeTab === 'Personal') {
        const activitiesCollection = database.collections.get<Activity>('activities');
        await database.write(async () => {
          const toDelete = await activitiesCollection.query().fetch();
          const target = toDelete.find(a => a.remoteId === itemToDelete.id);
          if (target) await target.destroyPermanently();
        });
        Toast.show({ type: 'success', text1: 'Deleted', text2: 'Personal activity removed.' });
        fetchPersonalActivities();
      } else if (activeTab === 'Recent') {
        removeRecentActivity(itemToDelete.id);
      } else if (activeTab === 'Favorites') {
        removeFavoriteActivity(itemToDelete.id);
      }
    } catch (e) {
      Logger.error(e);
    }
    setItemToDelete(null);
  };

  const getDisplayData = () => {
    if (activeTab === 'Recent') return recentActivities;
    if (activeTab === 'Favorites') return favorites;
    if (activeTab === 'Personal') return personalActivities;
    return debouncedQuery ? searchResults : allActivities;
  };

  const handleAiAddActivity = async (result: AiActivityScanResult) => {
    if (!result.activityItem || !result.durationMinutes) return;

    try {
      // Use the user-edited kcal from the modal if provided, else calculate from MET
      const kcalBurned = (result as any)._editedKcal != null
        ? (result as any)._editedKcal
        : Math.round(result.activityItem.met * userWeight * (result.durationMinutes / 60));

      // Save to DB (skips if already exists)
      await activityLocalService.saveActivityToLocalDB(result.activityItem);
      // Write the activity log entry under today's daily log
      await activityLocalService.logSingleActivity(
        result.activityItem,
        result.durationMinutes,
        kcalBurned,
        selectedDateStr,
      );
      // Update recent activities in store for UI
      const { addRecentActivity } = useActivityStore.getState();
      addRecentActivity(result.activityItem);

      setAiModalVisible(false);
      setAiSuccessAlert({
        visible: true,
        title: t('AddActivity.activityLogged'),
        message: `${result.durationMinutes} min of ${result.activityItem.name} (${kcalBurned} kcal).`
      });
    } catch (e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Could not log activity' });
    }
  };

  const renderActivityItem = ({ item }: { item: ActivityItem }) => {
    const isFav = favorites.some((f) => f.id === item.id);
    const kcalPerHour = Math.round(item.met * userWeight * 1);
    return (
      <AnimatedActivityCard
        item={item}
        theme={theme}
        isFav={isFav}
        kcalPerHour={kcalPerHour}
        activeTab={activeTab}
        onPress={() => navigation.navigate(ScreenNames.ActivityDetailScreen, { activity: item, selectedDateStr })}
        onFavPress={() => toggleFavorite(item)}
        onDeletePress={() => { setItemToDelete(item); setDeleteAlertVisible(true); }}
      />
    );
  };

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: theme.colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <ChevronLeft color={theme.colors.text} size={wp('8%')} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('AddActivity.title')}
          </Text>
          <TouchableOpacity 
            onPress={() => navigation.navigate(ScreenNames.ActivityHistoryScreen, { selectedDateStr })} 
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <History color={theme.colors.text} size={wp('6%')} />
          </TouchableOpacity>
        </View>

        {/* SEARCH BAR */}
        <View style={[styles.searchContainer, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
          <Search color={theme.colors.subText} size={wp('5%')} />
          <TextInput
            style={[styles.searchInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
            placeholder={t('AddActivity.searchPlaceholder')}
            placeholderTextColor={theme.colors.subText}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
        </View>
      </View>

      {/* TABS */}
      <View style={styles.tabsContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={TABS}
          keyExtractor={(item) => item}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => { setActiveTab(item); setSearchQuery(''); }}
              style={[
                styles.tab,
                activeTab === item ? [styles.activeTab, { backgroundColor: theme.colors.primary }] : [styles.inactiveTab, { backgroundColor: theme.colors.card }]
              ]}
            >
              <Text style={[styles.tabText, { color: activeTab === item ? '#fff' : theme.colors.subText, fontFamily: activeTab === item ? theme.fonts?.bold : theme.fonts?.medium }]}>
                {item}
              </Text>
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingHorizontal: wp('5%'), gap: wp('3%') }}
        />
      </View>

      {!SubscriptionHelper.isPro() && (
        <View style={{ alignItems: 'center', marginBottom: isAdLoaded ? hp('1%') : 0, height: isAdLoaded ? 'auto' : 0, overflow: 'hidden' }}>
          <BannerAd
            unitId={bannerAdUnitId}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
            requestOptions={{ requestNonPersonalizedAdsOnly: true }}
            onAdLoaded={() => setIsAdLoaded(true)}
            onAdFailedToLoad={() => setIsAdLoaded(false)}
          />
        </View>
      )}

      {/* QUICK ACTIONS */}
      {activeTab === 'All' && !searchQuery && (
        <>
          <View style={styles.quickActionsContainer}>
            <TouchableOpacity style={[styles.quickActionBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]} onPress={() => navigation.navigate(ScreenNames.QuickLogActivityScreen)}>
              <Zap color={theme.colors.primary} size={wp('5%')} />
              <Text style={[styles.quickActionText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{t('AddActivity.quickLog')}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={[styles.quickActionBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]} onPress={() => navigation.navigate(ScreenNames.CreateActivityScreen)}>
              <Plus color="#10b981" size={wp('5%')} />
              <Text style={[styles.quickActionText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{t('AddActivity.createActivity')}</Text>
            </TouchableOpacity>
          </View>
          
          <View style={[styles.quickActionsContainer, { marginTop: 0 }]}>
            <TouchableOpacity 
              style={[styles.quickActionBtn, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]} 
              onPress={async () => {
                const access = await RemoteConfigService.checkAiLimitAccess();
                if (!access.allowed) {
                  if (access.reason === 'disabled') {
                    Toast.show({ type: 'info', text1: t('Home.aiDisabled', 'AI scanning is temporarily disabled.') });
                  } else if (access.reason === 'limit_reached') {
                    if (!SubscriptionHelper.isPro() && access.showModal) {
                      Toast.show({ type: 'error', text1: t('Home.aiScansDesc', 'Unlock unlimited AI logging with CalTrack Pro.') });
                      navigation.navigate('BillingSubscriptionsScreen');
                    } else {
                      Toast.show({ type: 'error', text1: t('Home.aiLimitReached', 'You have reached your AI scan limit.') });
                    }
                  }
                  return;
                }
                setAiModalVisible(true);
              }}
            >
              <Sparkles color="#FFF" size={wp('5%')} />
              <Text style={[styles.quickActionText, { color: '#FFF', fontFamily: theme.fonts?.bold }]}>{t('AddActivity.aiLog')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* LIST */}
      <View style={styles.listContainer}>
        {isSearching ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: hp('5%') }} />
        ) : (
          <FlatList
            data={getDisplayData()}
            keyExtractor={(item, idx) => item.id + idx}
            renderItem={renderActivityItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: hp('15%') }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
            onEndReached={() => {
              if (activeTab === 'All' && debouncedQuery && searchResults.length >= LIMIT) {
                setPage(prev => prev + 1);
              }
            }}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={{ fontSize: wp('15%'), marginBottom: hp('2%') }}>
                  {activeTab === 'Recent' ? '🕒' : activeTab === 'Favorites' ? '❤️' : activeTab === 'Personal' ? '🏋️' : '🔍'}
                </Text>
                <Text style={[styles.emptyText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                  {t('AddActivity.noActivitiesFound')}
                </Text>
                <Text style={[styles.emptySubText, { color: theme.colors.subText }]}>
                  {activeTab === 'Recent' ? t('AddActivity.emptyRecent')
                  : activeTab === 'Favorites' ? t('AddActivity.emptyFavorites')
                  : activeTab === 'Personal' ? t('AddActivity.emptyPersonal')
                  : t('AddActivity.emptySearch')}
                </Text>
              </View>
            }
          />
        )}
      </View>

      <AppAlert
        visible={isDeleteAlertVisible}
        title={t('AddActivity.deleteTitle')}
        message={t('AddActivity.deleteMessage')}
        icon="warning"
        variant="warning"
        cancelable={true}
        onClose={() => { setDeleteAlertVisible(false); setItemToDelete(null); }}
        actionLayout="horizontal"
        actions={[
          { label: t('AddActivity.cancel'), type: 'secondary', onPress: () => { setDeleteAlertVisible(false); setItemToDelete(null); } },
          { label: t('AddActivity.delete'), type: 'danger', onPress: confirmDelete }
        ]}
      />

      <AppAlert
        visible={isPremiumAlertVisible}
        title={t('AddActivity.premiumTitle')}
        message={premiumAlertMsg}
        icon="star"
        variant="warning"
        onClose={() => setPremiumAlertVisible(false)}
        actionLayout="horizontal"
        actions={[
          { label: t('AddActivity.notNow'), type: 'secondary', onPress: () => setPremiumAlertVisible(false) },
          { label: t('AddActivity.upgrade'), type: 'primary', onPress: () => { setPremiumAlertVisible(false); navigation.navigate('SubscriptionScreen'); } },
        ]}
      />

      <AiActivityModal
        visible={isAiModalVisible}
        onClose={() => setAiModalVisible(false)}
        onAddActivity={handleAiAddActivity}
      />

      <AppAlert
        visible={aiSuccessAlert.visible}
        title={aiSuccessAlert.title}
        message={aiSuccessAlert.message}
        icon="success"
        variant="success"
        onClose={() => {
          setAiSuccessAlert({ ...aiSuccessAlert, visible: false });
          navigation.goBack();
        }}
        actions={[
          {
            label: 'Done',
            onPress: () => {
              setAiSuccessAlert({ ...aiSuccessAlert, visible: false });
              navigation.goBack();
            },
          },
        ]}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
    borderBottomLeftRadius: wp('6%'),
    borderBottomRightRadius: wp('6%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    zIndex: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('2%'),
  },
  headerTitle: { fontSize: wp('5.5%') },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    height: hp('6.5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: wp('2%'),
    fontSize: wp('4%'),
  },
  tabsContainer: {
    marginTop: hp('2%'),
    marginBottom: hp('1%'),
  },
  tab: {
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('1.2%'),
    borderRadius: wp('8%'),
  },
  activeTab: {},
  inactiveTab: { borderWidth: 1, borderColor: 'transparent' },
  tabText: { fontSize: wp('3.8%') },
  quickActionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: wp('5%'),
    marginVertical: hp('1%'),
    gap: wp('3%'),
  },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: hp('1.5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    gap: wp('2%'),
  },
  quickActionText: { fontSize: wp('3.5%') },
  listContainer: {
    flex: 1,
    paddingTop: hp('1%'),
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('4%'),
    marginHorizontal: wp('5%'),
    marginBottom: hp('1.5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  activityCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  emojiContainer: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  activityInfo: { flex: 1 },
  activityName: { fontSize: wp('4.2%'), marginBottom: hp('0.5%') },
  activityCategory: { fontSize: wp('3.2%') },
  activityCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('2%'),
  },
  actionBtn: {
    padding: wp('2%'),
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: hp('10%'),
    paddingHorizontal: wp('10%'),
  },
  emptyText: {
    fontSize: wp('4.5%'),
    marginBottom: hp('1%'),
  },
  emptySubText: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
    lineHeight: wp('5%'),
  },
});

export default AddActivityScreen;
