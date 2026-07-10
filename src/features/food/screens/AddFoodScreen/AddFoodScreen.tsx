import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
  Image,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import {
  Search,
  ScanLine,
  Plus,
  ChevronLeft,
  ChevronDown,
  Check,
  BadgeCheck,
  ShoppingCart,
  Globe,
  Zap,
  ChefHat,
  Trash2,
  SearchX,
} from 'lucide-react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useFoodStore, FoodItem } from '../../store/foodStore';
import { foodLocalService } from '../../services/foodLocalService';
import { database } from '../../../../database';
import { Q } from '@nozbe/watermelondb';
import Food from '../../../../database/models/Food';
import { foodApiService } from '../../services/foodApiService';
import { adService } from '../../../../services/AdService';
import foodsData from '../../../../assets/foods.json';
import AppAlert from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';
import { launchCamera, CameraOptions } from 'react-native-image-picker';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';

import { getLocalDateString } from '../../../../utils/dateUtils';
import { useTranslation } from 'react-i18next';
import AiTextLogModal from '../../../../components/AiTextLogModal';
import { ScanResult } from '../../../../services/AiScannerService';
import { NotebookPen } from 'lucide-react-native';
import RemoteConfigService from '../../../../services/RemoteConfigService';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
const TABS = ['Recent', 'Favorites', 'Personal'];
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const LIMIT = 15;

const AddFoodScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const [mealName, setMealName] = useState(route.params?.mealName || 'Dinner');
  const selectedDateStr = route.params?.selectedDateStr || getLocalDateString();
  const [activeTab, setActiveTab] = useState(TABS[0]);
  const [isMealSelectorVisible, setMealSelectorVisible] = useState(false);
  const [isBasketVisible, setBasketVisible] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(0);

  const [searchResults, setSearchResults] = useState<FoodItem[]>([]);
  const [isRequestingFood, setIsRequestingFood] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [personalFoods, setPersonalFoods] = useState<FoodItem[]>([]);
  const [isDeleteAlertVisible, setDeleteAlertVisible] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<FoodItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isPremiumAlertVisible, setPremiumAlertVisible] = useState(false);
  const [premiumAlertMsg, setPremiumAlertMsg] = useState('');
  const [isAiTextModalVisible, setAiTextModalVisible] = useState(false);
  const [aiSuccessAlert, setAiSuccessAlert] = useState<{ visible: boolean; message: string; title: string }>({ visible: false, message: '', title: '' });

  const {
    recentFoods,
    favorites,
    basketFoods,
    addToBasket,
    removeFromBasket,
    addRecentFood,
    removeRecentFood,
    removeFavoriteFood,
    apiUsageCount,
    incrementApiUsage,
    decrementApiUsage,
    checkAndResetDailyLimit,
  } = useFoodStore();

  // ✅ Single source of truth for premium status — toggle in SubscriptionHelper for testing
  const isProUser = SubscriptionHelper.isPro();

  useEffect(() => {
    checkAndResetDailyLimit();
    if (route.params?.openAiText) {
      // Small delay to ensure the screen transitions smoothly before popping the modal
      setTimeout(() => {
        handleAiText();
      }, 300);
    }
  }, [route.params?.openAiText]);

  useFocusEffect(
    useCallback(() => {
      if (activeTab === 'Personal') {
        fetchPersonalFoods();
      }
    }, [activeTab])
  );

  const fetchPersonalFoods = async () => {
    try {
      setRefreshing(true);
      // ⚡ Query only custom foods directly (indexed tag column) — no full table scan
      const foodsCollection = database.collections.get<Food>('foods');
      const dbResults = await foodsCollection
        .query(
          Q.or(
            Q.where('tags', Q.like('%custom_food%')),
            Q.where('remote_id', Q.like('custom_%')),
          ),
          Q.take(100),
        )
        .fetch();
      setPersonalFoods(dbResults.map(foodLocalService.mapDbToFoodItem));
    } catch (e) {
      Logger.error(e);
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    if (activeTab === 'Personal') {
      fetchPersonalFoods();
    } else {
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 500); // UI visual refresh
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(0);
    }, 300); // ⚡ 300ms debounce (was 500ms)
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    // ⚡ Don't query for empty or very short strings
    if (debouncedQuery.length === 0 || debouncedQuery.length >= 2) {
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
      // 1️⃣ Search WatermelonDB (has all synced + user foods)
      const dbResults = await foodLocalService.searchLocalFoods(debouncedQuery, LIMIT, page);

      // 2️⃣ Also search the bundled JSON in-memory (always available, even offline)
      const lowerQuery = debouncedQuery.toLowerCase();
      const jsonResults = (foodsData.foods as any[])
        .filter((food: any) => {
          const matchName = food.name?.toLowerCase().includes(lowerQuery);
          const matchTerms = food.searchTerms?.some((t: string) =>
            t.toLowerCase().includes(lowerQuery),
          );
          return matchName || matchTerms;
        })
        .slice(0, LIMIT) as unknown as FoodItem[];

      // 3️⃣ Merge: DB results first (have full data + AI scanned), then JSON fallbacks
      //    De-dup by food id so no duplicates appear
      const seenIds = new Set<string>(dbResults.map((f) => f.id));
      const merged = [...dbResults];
      for (const jf of jsonResults) {
        if (!seenIds.has(jf.id)) {
          merged.push(jf);
          seenIds.add(jf.id);
        }
      }

      if (page === 0) {
        setSearchResults(merged.slice(0, LIMIT));
      } else {
        setSearchResults((prev) => [...prev, ...merged.slice(0, LIMIT)]);
      }
    } catch (error) {
      console.error('[Search] performLocalSearch error:', error);
      // Last resort: just show JSON matches
      const lowerQuery = debouncedQuery.toLowerCase();
      const jsonFallback = (foodsData.foods as any[])
        .filter((f: any) => f.name?.toLowerCase().includes(lowerQuery))
        .slice(0, LIMIT) as unknown as FoodItem[];
      setSearchResults(jsonFallback);
    } finally {
      setIsSearching(false);
    }
  };


  const handleSearchOnline = async () => {
    if (!debouncedQuery) return;

    if (!isProUser) {
      if (apiUsageCount >= 4) {
        Toast.show({
          type: 'info',
          text1: 'Free Searches Exhausted',
          text2: 'Loading a video ad to unlock another search...',
        });

        adService.showRewarded(
          () => {
            // Earned reward!
            decrementApiUsage();
            Toast.show({
              type: 'success',
              text1: 'Search Unlocked!',
              text2: 'You earned 1 additional online search.',
            });
            performApiSearch();
          },
          () => {
            // Ad closed or failed to load
            Toast.show({
              type: 'error',
              text1: 'Unlock Failed',
              text2: 'You must watch the full ad to unlock.',
            });
          }
        );
        return;
      }
      incrementApiUsage();
      performApiSearch();
    } else {
      performApiSearch();
    }
  };

  const performApiSearch = async () => {
    setIsSearchingOnline(true);
    try {
      const apiResults = await foodApiService.searchUSDAApi(debouncedQuery);
      if (apiResults.length === 0) {
        Toast.show({
          type: 'info',
          text1: 'No Results',
          text2: 'Could not find that food online.',
        });
      } else {
        setSearchResults(apiResults);
      }
    } catch (error: any) {
      if (error.message === 'OVER_RATE_LIMIT') {
        Toast.show({
          type: 'error',
          text1: 'Rate Limited',
          text2: 'Too many requests, try later',
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Search Failed',
          text2: 'Try again later',
        });
      }
    } finally {
      setIsSearchingOnline(false);
    }
  };

  const handleRequestFood = async () => {
    if (!debouncedQuery.trim() || isRequestingFood) return;
    setIsRequestingFood(true);
    try {
      const uid = auth().currentUser?.uid || 'guest';
      await firestore().collection('requested_foods').add({
        foodName: debouncedQuery.trim(),
        requestedBy: uid,
        requestedAt: firestore.FieldValue.serverTimestamp(),
        status: 'pending'
      });
      Toast.show({
        type: 'success',
        text1: t('AddFoodScreen.requestSent', 'Request Sent'),
        text2: t('AddFoodScreen.requestSentDesc', 'Our team will review and add this food shortly.'),
      });
      setSearchQuery(''); // clear the search
    } catch (err) {
      Logger.error('Failed to request food:', err);
      Toast.show({
        type: 'error',
        text1: t('AddFoodScreen.error', 'Error'),
        text2: t('AddFoodScreen.requestErrorDesc', 'Failed to send request. Please try again.'),
      });
    } finally {
      setIsRequestingFood(false);
    }
  };

  const loadMore = () => {
    if (debouncedQuery && !isSearchingOnline && searchResults.length >= LIMIT * (page + 1)) {
      setPage((prev) => prev + 1);
    }
  };

  const totalKcal = useMemo(() => {
    return basketFoods.reduce((sum, item) => {
      const totalGrams = item.unit === 'serving' ? item.quantity * item.food.default_serving.grams : item.quantity;
      const multiplier = totalGrams / item.food.base.qty;
      const actualCalories = Math.round(item.food.nutrition.calories * multiplier);
      return sum + actualCalories;
    }, 0);
  }, [basketFoods]);

  // ⚡ FIX #1: O(1) Set lookup instead of O(n) .some() on every row render
  const selectedFoodIds = useMemo(
    () => new Set(basketFoods.map((b) => b.food.id)),
    [basketFoods],
  );

  // ⚡ FIX #4: fire-and-forget DB save — never blocks the tap response
  const toggleFoodSelection = useCallback((food: FoodItem) => {
    const isSelected = selectedFoodIds.has(food.id);
    if (isSelected) {
      removeFromBasket(food.id);
      if (basketFoods.length === 1) setBasketVisible(false);
    } else {
      addToBasket({ food, quantity: 1, unit: 'serving' });
      if (food.id.startsWith('api_')) {
        // ⚡ No await — DB write happens in background, UI stays instant
        foodLocalService.saveFoodToLocalDB(food).catch((e) => Logger.error('saveFoodToLocalDB', e));
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFoodIds, basketFoods.length]);

  const handleReview = () => {
    setBasketVisible(false);
    // AddFoodReviewScreen will now read directly from basketFoods!
    navigation.navigate('AddFoodReviewScreen', { mealName, selectedDateStr });
  };

  const handleScan = async () => {
    const access = await RemoteConfigService.checkAiLimitAccess();
    if (!access.allowed) {
      if (access.reason === 'disabled') {
        Toast.show({ type: 'info', text1: t('Home.aiDisabled', 'AI scanning is temporarily disabled.') });
      } else if (access.reason === 'limit_reached') {
        if (!isProUser && access.showModal) {
          Toast.show({ type: 'error', text1: t('Home.aiScansDesc', 'Unlock unlimited AI food scanning with CalTrack Pro.') });
          navigation.navigate('BillingSubscriptionsScreen');
        } else {
          Toast.show({ type: 'error', text1: t('Home.aiLimitReached', 'You have reached your AI scan limit.') });
        }
      }
      return;
    }
    navigation.navigate('FoodCameraScreen', { mealName, selectedDateStr });
  };

  // ── AI Text Log ───────────────────────────────────────────────────────────
  const handleAiText = useCallback(async () => {
    const access = await RemoteConfigService.checkAiLimitAccess();
    if (!access.allowed) {
      if (access.reason === 'disabled') {
        Toast.show({ type: 'info', text1: t('Home.aiDisabled', 'AI scanning is temporarily disabled.') });
      } else if (access.reason === 'limit_reached') {
        if (!isProUser && access.showModal) {
          Toast.show({ type: 'error', text1: t('Home.aiScansDesc', 'Unlock unlimited AI food scanning with CalTrack Pro.') });
          navigation.navigate('BillingSubscriptionsScreen');
        } else {
          Toast.show({ type: 'error', text1: t('Home.aiLimitReached', 'You have reached your AI scan limit.') });
        }
      }
      return;
    }
    setAiTextModalVisible(true);
  }, [isProUser, t, navigation]);

  const handleAiTextAddToBasket = useCallback(async (scan: ScanResult) => {
    const totalGrams = scan.ingredients.reduce((sum, ing) => sum + (ing.grams || 0), 0) || 300;
    const food: FoodItem = {
      id: `ai_text_${Date.now()}`,
      name: scan.dishName,
      emoji: scan.dishEmoji || '🍽️',
      category: 'AI Logged',
      base: { unit: 'g', qty: totalGrams },
      nutrition: {
        calories: scan.totalCalories,
        protein: scan.totalProtein,
        carbs: scan.totalCarbs,
        fat: scan.totalFat,
        fiber: scan.totalFiber || 0,
        sugar: scan.totalSugars || 0,
      },
      default_serving: { name: '1 serving', grams: totalGrams },
      is_verified: false,
      tags: ['ai_scanned'],
      searchTerms: [JSON.stringify(scan.ingredients), ''],
      regions: [],
    };
    
    await foodLocalService.saveFoodToLocalDB(food);
    await foodLocalService.logSingleFoodToDailyLog(food, mealName || 'Snacks', selectedDateStr);
    addRecentFood(food);
    
    const shortName = scan.dishName.length > 25 ? scan.dishName.substring(0, 22) + '…' : scan.dishName;
    setAiTextModalVisible(false);
    setAiSuccessAlert({
      visible: true,
      title: 'Food Added!',
      message: `${scan.totalCalories} kcal added to ${mealName || 'Meal'}.`,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mealName, selectedDateStr, navigation]);

  const handleDeleteItem = (item: FoodItem) => {
    setItemToDelete(item);
    setDeleteAlertVisible(true);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    const item = itemToDelete;
    setDeleteAlertVisible(false);

    if (activeTab === 'Recent') {
      removeRecentFood(item.id);
      Toast.show({ type: 'success', text1: 'Removed', text2: 'Item removed from Recent.' });
    } else if (activeTab === 'Favorites') {
      removeFavoriteFood(item.id);
      Toast.show({ type: 'success', text1: 'Removed', text2: 'Item removed from Favorites.' });
    } else if (activeTab === 'Personal') {
      try {
        const foodsCollection = database.collections.get<Food>('foods');
        const dbFoods = await foodsCollection.query(Q.where('remote_id', item.id)).fetch();
        const target = dbFoods[0];
        if (target) {
          await database.write(async () => {
            await target.destroyPermanently();
          });
          fetchPersonalFoods();
          Toast.show({ type: 'success', text1: 'Deleted', text2: 'Personal food deleted.' });
        }
      } catch (e) {
        Logger.error(e);
      }
    }
    setItemToDelete(null);
  };

  // ⚡ FIX #2 + #3 + #5: useCallback deps on selectedFoodIds Set (not basketFoods array)
  //   No nested ScrollView — replaced with long-press delete (huge render win)
  //   React.memo is applied via the stable ref returned by useCallback
  const renderFoodItem = useCallback(({ item }: { item: FoodItem }) => {
    // ⚡ O(1) lookup — no .some() loop on every row
    const isSelected = selectedFoodIds.has(item.id);
    const multiplier = item.default_serving.grams / item.base.qty;
    const servingCalories = Math.round(item.nutrition.calories * multiplier);
    const isCustom = item.tags?.includes('custom_food') || item.id.startsWith('custom_');
    const isAiScanned = item.tags?.includes('ai_scanned');
    const aiImageUri: string | null =
      isAiScanned && Array.isArray(item.searchTerms) && item.searchTerms.length >= 2
        ? ((item.searchTerms[1] as string) || null)
        : null;

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        style={[styles.foodListItem, { borderBottomColor: theme.colors.inputBorder, borderBottomWidth: StyleSheet.hairlineWidth }]}
        onPress={() => {
          if (isCustom) {
            navigation.navigate('PersonalFoodDetailScreen', { food: item });
          } else {
            navigation.navigate('FoodDetailScreen', { food: item });
          }
        }}
        onLongPress={() => handleDeleteItem(item)}
        delayLongPress={500}
      >
        {/* Avatar */}
        {isAiScanned && aiImageUri ? (
          <Image source={{ uri: aiImageUri }} style={[styles.emojiAvatar, { borderRadius: wp('3.5%') }]} resizeMode="cover" />
        ) : (
          <View style={[styles.emojiAvatar, { backgroundColor: theme.colors.card }]}>
            <Text style={{ fontSize: wp('7%') }}>{item.emoji}</Text>
          </View>
        )}

        <View style={styles.foodInfoContent}>
          <View style={styles.nameRow}>
            <Text
              style={[styles.foodNameText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}
              numberOfLines={1}
            >
              {item.name}
            </Text>
            {item.is_verified && (
              <BadgeCheck color="#10B981" size={wp('4.5%')} style={{ marginLeft: wp('1%') }} />
            )}
            {isCustom && (
              <View style={styles.customBadge}>
                <Text style={[styles.customBadgeText, { color: theme.colors.primary }]}>Custom</Text>
              </View>
            )}
            {isAiScanned && (
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>✨ AI</Text>
              </View>
            )}
          </View>
          <Text style={[styles.foodMetaText, { color: theme.colors.subText }]}>
            {servingCalories} kcal  •  {item.default_serving.name} ({item.default_serving.grams}g)
          </Text>
        </View>

        {/* ⚡ Add/Remove button — style computed via ternary to minimize new object creation */}
        <TouchableOpacity
          style={isSelected ? styles.actionAddBtnSelected : styles.actionAddBtnDefault}
          onPress={() => toggleFoodSelection(item)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {isSelected ? (
            <Check color="#FFF" size={wp('5%')} />
          ) : (
            <Plus color={theme.colors.primary} size={wp('5%')} />
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFoodIds, theme]);

  // ⚡ useMemo — only recomputes when data sources actually change
  const displayedData = useMemo(
    () => debouncedQuery
      ? searchResults
      : activeTab === 'Favorites'
        ? favorites
        : activeTab === 'Personal'
          ? personalFoods
          : recentFoods,
    [debouncedQuery, searchResults, activeTab, favorites, personalFoods, recentFoods],
  );

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.appHeader, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <ChevronLeft color={theme.colors.text} size={wp('8%')} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.mealTitleSelector} onPress={() => setMealSelectorVisible(true)}>
            <Text style={[styles.mealTitleText, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
              {mealName}
            </Text>
            <ChevronDown color={theme.colors.primary} size={wp('5.5%')} style={{ marginTop: 2 }} />
          </TouchableOpacity>
          <View style={{ width: wp('8%') }} />
        </View>

        <View style={styles.searchSection}>
          <View style={[styles.pillSearchBar, { backgroundColor: theme.colors.card }]}>
            <Search color={theme.colors.subText} size={wp('5%')} />
            <TextInput
              style={[styles.searchInputField, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
              placeholder="Find a food..."
              placeholderTextColor={theme.colors.subText}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <TouchableOpacity style={styles.scanBtnWrapper} onPress={handleScan}>
              <ScanLine color={theme.colors.primary} size={wp('5.5%')} />
            </TouchableOpacity>
          </View>
          
          {/* Quick Actions Grid — 2×2 so each button has enough room */}
          <View style={styles.quickActionsGrid}>
            <TouchableOpacity
              style={[styles.quickActionBtn, { backgroundColor: theme.colors.primary + '15' }]}
              onPress={() => navigation.navigate('QuickLogScreen', { mealName, selectedDateStr })}
            >
              <Zap color={theme.colors.primary} size={wp('4.5%')} />
              <Text style={[styles.quickActionText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>
                {t('AddFoodScreen.quickLog')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickActionBtn, { backgroundColor: '#8b5cf615' }]}
              onPress={handleScan}
            >
              <ScanLine color="#8b5cf6" size={wp('4.5%')} />
              <Text style={[styles.quickActionText, { color: '#8b5cf6', fontFamily: theme.fonts?.bold }]}>
                {t('AddFoodScreen.aiScan')}
              </Text>
            </TouchableOpacity>

            {/* ✍️ AI Text Log — Pro Feature */}
            <TouchableOpacity
              style={[styles.quickActionBtn, { backgroundColor: '#06b6d415' }]}
              onPress={handleAiText}
            >
              <NotebookPen color="#06b6d4" size={wp('4.5%')} />
              <Text style={[styles.quickActionText, { color: '#06b6d4', fontFamily: theme.fonts?.bold }]}>
                {t('AddFoodScreen.aiText')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickActionBtn, { backgroundColor: '#f9731615' }]}
              onPress={() => navigation.navigate('CreateFoodScreen')}
            >
              <ChefHat color="#f97316" size={wp('4.5%')} />
              <Text style={[styles.quickActionText, { color: '#f97316', fontFamily: theme.fonts?.bold }]}>
                {t('AddFoodScreen.create')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {!debouncedQuery && (
          <View style={[styles.modernTabsContainer, { borderBottomColor: theme.colors.inputBorder }]}>
            {TABS.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <TouchableOpacity key={tab} style={styles.modernTabItem} onPress={() => setActiveTab(tab)}>
                  <Text
                    style={[
                      styles.modernTabText,
                      {
                        color: isActive ? theme.colors.primary : theme.colors.subText,
                        fontFamily: isActive ? theme.fonts?.bold : theme.fonts?.medium,
                      },
                    ]}
                  >
                    {tab}
                  </Text>
                  {isActive && <View style={[styles.activeTabIndicator, { backgroundColor: theme.colors.primary }]} />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {debouncedQuery.length > 0 && searchResults.length === 0 && !isSearching && !isSearchingOnline && (
          <View style={styles.onlineSearchPrompt}>
            <View style={{ alignItems: 'center', marginBottom: hp('2%') }}>
              <SearchX size={wp('10%')} color={theme.colors.subText} style={{ marginBottom: hp('1%') }} />
              <Text style={[styles.noResultsText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                {t('AddFoodScreen.noExactMatch', '🔍 No exact match found')}
              </Text>
              <Text style={{ color: theme.colors.subText, fontFamily: theme.fonts?.medium, textAlign: 'center', marginTop: hp('0.5%') }}>
                {t('AddFoodScreen.helpImprove', 'Help us improve the database.')}
              </Text>
            </View>

            <TouchableOpacity 
              style={[styles.onlineSearchBtn, { backgroundColor: theme.colors.primary, marginBottom: hp('1.5%') }]}
              onPress={handleSearchOnline}
            >
              <Globe color="#FFF" size={wp('5%')} style={{ marginRight: wp('2%') }} />
              <Text style={[styles.onlineSearchBtnText, { fontFamily: theme.fonts?.bold }]}>
                {t('AddFoodScreen.searchOnlineDb', 'Search Online Database')}
              </Text>
            </TouchableOpacity>
            {!isProUser && (
              <Text style={[styles.limitsText, { color: theme.colors.subText, marginBottom: hp('2%') }]}>
                {Math.max(0, 4 - apiUsageCount)} {t('AddFoodScreen.freeOnlineSearches', 'free online searches remaining today')}
              </Text>
            )}

            <TouchableOpacity 
              style={[
                styles.onlineSearchBtn, 
                { 
                  backgroundColor: 'transparent', 
                  borderWidth: 1, 
                  borderColor: theme.colors.primary,
                  marginTop: hp('0.5%'),
                  opacity: isRequestingFood ? 0.6 : 1
                }
              ]}
              disabled={isRequestingFood}
              onPress={handleRequestFood}
            >
              {isRequestingFood ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <Text style={[styles.onlineSearchBtnText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>
                  {t('AddFoodScreen.requestThisFood', 'Request This Food')}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {isSearchingOnline && (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={{ color: theme.colors.subText, marginTop: hp('1%') }}>Searching global database...</Text>
            </View>
        )}

        {!isSearchingOnline && (
          <FlashList
            data={displayedData}
            // ⚡ FlashList: 5-10× faster than FlatList via recycler pattern
            keyExtractor={(item, index) => `${item.id}_${index}`}
            renderItem={renderFoodItem}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={<View style={{ height: basketFoods.length > 0 ? hp('15%') : hp('4%') }} />}
            ListEmptyComponent={
              !debouncedQuery ? (
                <View style={styles.emptyRecent}>
                  <Text style={{ color: theme.colors.subText, fontFamily: theme.fonts?.medium }}>
                    {activeTab === 'Favorites' ? 'No favorites yet.' : 'No recent foods.'}
                  </Text>
                </View>
              ) : null
            }
          />
        )}
      </KeyboardAvoidingView>

      {/* BASKET */}
      {basketFoods.length > 0 && (
        <View style={[styles.floatingBasket, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
          <View style={styles.floatingBasketLeft}>
            <View style={[styles.basketBadge, { backgroundColor: theme.colors.primary }]}>
              <Text style={{ fontFamily: theme.fonts?.bold, color: '#FFF', fontSize: wp('4%') }}>{basketFoods.length}</Text>
            </View>
            <View>
              <Text style={{ fontSize: wp('3%'), color: theme.colors.subText, fontFamily: theme.fonts?.medium, marginBottom: -2 }}>Total</Text>
              <Text style={[styles.floatingTotalKcal, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {totalKcal} <Text style={{ fontSize: wp('3.5%'), color: theme.colors.subText, fontFamily: theme.fonts?.medium }}>kcal</Text>
              </Text>
            </View>
          </View>
          <TouchableOpacity style={[styles.reviewBtn, { backgroundColor: theme.colors.primary }]} onPress={handleReview}>
            <ShoppingCart color="#FFF" size={wp('4.5%')} style={{ marginRight: wp('1.5%') }} />
            <Text style={[styles.reviewBtnText, { fontFamily: theme.fonts?.bold }]}>Review</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* MEAL SELECTOR MODAL */}
      <Modal visible={isMealSelectorVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMealSelectorVisible(false)} />
          <View style={[styles.dropdownMenu, { backgroundColor: theme.colors.card }]}>
            {MEALS.map((meal) => (
              <TouchableOpacity key={meal} style={styles.dropdownItem} onPress={() => { setMealName(meal); setMealSelectorVisible(false); }}>
                <Text style={{ fontSize: wp('4.5%'), color: meal === mealName ? theme.colors.primary : theme.colors.text, fontFamily: theme.fonts?.bold }}>{meal}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
      <AppAlert
        visible={isDeleteAlertVisible}
        title="Remove Item"
        message="Are you sure you want to remove this item from the list?"
        icon="warning"
        variant="warning"
        cancelable={true}
        onClose={() => { setDeleteAlertVisible(false); setItemToDelete(null); }}
        actionLayout="horizontal"
        actions={[
          { label: 'Cancel', type: 'secondary', onPress: () => { setDeleteAlertVisible(false); setItemToDelete(null); } },
          { label: 'Remove', type: 'danger', onPress: confirmDelete }
        ]}
      />
      <AppAlert
        visible={isPremiumAlertVisible}
        title={t('AddFoodScreen.premiumTitle')}
        message={premiumAlertMsg || t('AddFoodScreen.aiScanPremiumMsg')}
        icon="info"
        variant="info"
        cancelable={true}
        onClose={() => setPremiumAlertVisible(false)}
        actionLayout="horizontal"
        actions={[
          { label: t('AddFoodScreen.notNow'), type: 'secondary', onPress: () => setPremiumAlertVisible(false) },
          { label: t('AddFoodScreen.upgradePro'), type: 'primary', onPress: () => { setPremiumAlertVisible(false); navigation.navigate('BillingSubscriptionsScreen'); } }
        ]}
      />

      {/* ✨ AI Text Log Modal */}
      <AiTextLogModal
        visible={isAiTextModalVisible}
        onClose={() => setAiTextModalVisible(false)}
        onAddToBasket={handleAiTextAddToBasket}
      />

      <AppAlert
        visible={aiSuccessAlert.visible}
        title={aiSuccessAlert.title}
        message={aiSuccessAlert.message}
        icon="success"
        variant="success"
        onClose={() => {
          setAiSuccessAlert({ ...aiSuccessAlert, visible: false });
          navigation.replace('MainTabNavigator', { screen: 'Home' });
        }}
        actions={[
          {
            label: 'Done',
            onPress: () => {
              setAiSuccessAlert({ ...aiSuccessAlert, visible: false });
              navigation.replace('MainTabNavigator', { screen: 'Home' });
            },
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },
  appHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('4%'), paddingBottom: hp('1.5%') },
  mealTitleSelector: { flexDirection: 'row', alignItems: 'center', gap: wp('1.5%') },
  mealTitleText: { fontSize: wp('6.5%'), letterSpacing: -0.5 },
  
  searchSection: { paddingHorizontal: wp('5%'), paddingTop: hp('1%') },
  pillSearchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 100, height: hp('6.5%'), paddingHorizontal: wp('4%'), shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  searchInputField: { flex: 1, marginLeft: wp('3%'), fontSize: wp('4.2%') },
  scanBtnWrapper: { padding: wp('1.5%') },

  // 2×2 grid so 4 buttons never collapse on any screen width
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: wp('2.5%'),
    marginTop: hp('1.5%'),
  },
  quickActionBtn: {
    // Each button takes exactly half the row minus the gap
    width: '47.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp('1.4%'),
    borderRadius: wp('3%'),
    gap: wp('1.5%'),
  },
  quickActionText: { fontSize: wp('3.5%') },

  modernTabsContainer: { flexDirection: 'row', paddingHorizontal: wp('5%'), marginTop: hp('2%'), borderBottomWidth: 1 },
  modernTabItem: { marginRight: wp('6%'), paddingVertical: hp('1.5%'), position: 'relative' },
  modernTabText: { fontSize: wp('4%') },
  activeTabIndicator: { position: 'absolute', bottom: -1, left: 0, right: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3 },

  foodListItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: hp('2%'), paddingHorizontal: wp('5%'), borderBottomWidth: StyleSheet.hairlineWidth },
  emojiAvatar: { width: wp('13%'), height: wp('13%'), borderRadius: 100, alignItems: 'center', justifyContent: 'center', marginRight: wp('4%') },
  foodInfoContent: { flex: 1, justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: hp('0.5%') },
  foodNameText: { fontSize: wp('4.2%'), maxWidth: '85%' },
  foodMetaText: { fontSize: wp('3.5%') },
  // \u26a1 Pre-computed static styles \u2014 avoids inline object creation on every render
  actionAddBtn: { width: wp('9%'), height: wp('9%'), borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  actionAddBtnSelected: { width: wp('9%'), height: wp('9%'), borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: '#22c55e' },
  actionAddBtnDefault: { width: wp('9%'), height: wp('9%'), borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.06)' },
  customBadge: { backgroundColor: '#22c55e20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, marginLeft: 6 },
  customBadgeText: { fontSize: wp('2.8%'), fontWeight: '700' },
  aiBadge: { backgroundColor: '#8b5cf620', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, marginLeft: 6 },
  aiBadgeText: { fontSize: wp('2.8%'), color: '#8b5cf6', fontWeight: '700' },

  floatingBasket: { position: 'absolute', bottom: hp('3%'), alignSelf: 'center', width: '92%', height: hp('8.5%'), borderRadius: wp('4%'), borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('4%'), shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5 },
  floatingBasketLeft: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  basketBadge: { width: wp('10%'), height: wp('10%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  floatingTotalKcal: { fontSize: wp('5.5%') },
  reviewBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: wp('5%'), height: hp('5.5%'), borderRadius: wp('3%'), justifyContent: 'center' },
  reviewBtnText: { color: '#FFF', fontSize: wp('4%') },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  dropdownMenu: { width: wp('60%'), borderRadius: hp('2%'), paddingVertical: hp('1%') },
  dropdownItem: { paddingVertical: hp('2%'), alignItems: 'center' },

  onlineSearchPrompt: { alignItems: 'center', marginTop: hp('5%'), paddingHorizontal: wp('10%') },
  noResultsText: { fontSize: wp('5%'), marginBottom: hp('2%') },
  onlineSearchBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: wp('6%'), paddingVertical: hp('1.5%'), borderRadius: 100 },
  onlineSearchBtnText: { color: '#FFF', fontSize: wp('4.2%') },
  limitsText: { marginTop: hp('1.5%'), fontSize: wp('3.5%') },
  
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: hp('10%') },
  emptyRecent: { alignItems: 'center', marginTop: hp('10%') },
});

export default AddFoodScreen;
