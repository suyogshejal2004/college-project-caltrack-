import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, CheckCircle2, Sparkles, Star, ShieldCheck, Zap } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as RNIap from 'react-native-iap';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import { Logger } from '../../../../utils/logger';
import AppAlert from '../../../../components/AppAlert';

const itemSKUs = Platform.select({
  android: ['caltrack_premium_monthly', 'caltrack_premium_yearly'],
  ios: [], // Add iOS later if needed
}) || [];

interface Plan {
  id: string;
  title: string;
  price: string;
  period: string;
  isPopular?: boolean;
  hasTrial?: boolean;
  offerToken?: string;
}


const BillingSubscriptionsScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const isDark = theme.colors.background === '#030712';

  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('caltrack_premium_yearly');
  const [isPremium, setIsPremium] = useState(SubscriptionHelper.isPro());

  // AppAlert state
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: 'info' | 'error' | 'success';
    icon: 'info' | 'error' | 'success';
  }>({
    visible: false,
    title: '',
    message: '',
    variant: 'info',
    icon: 'info',
  });

  const showAlert = (title: string, message: string, variant: 'info' | 'error' | 'success' = 'info') => {
    setAlertConfig({ visible: true, title, message, variant, icon: variant });
  };
  const closeAlert = () => setAlertConfig(prev => ({ ...prev, visible: false }));

  // Localized features array
  const premiumFeatures = t('Premium.features', { returnObjects: true }) as string[];

  useEffect(() => {
    let purchaseUpdateSubscription: any = null;
    let purchaseErrorSubscription: any = null;

    const setupIAP = async () => {
      try {
        setLoading(true);
        await RNIap.initConnection();
        Logger.log('[IAP] Connection initialized');

        // Setup listeners
        purchaseUpdateSubscription = RNIap.purchaseUpdatedListener(
          async (purchase: RNIap.Purchase) => {
            Logger.log('[IAP] Purchase updated', purchase);
            const receipt = purchase.purchaseToken;
            if (receipt) {
              try {
                const ackResult = await RNIap.finishTransaction({ purchase, isConsumable: false });
                Logger.log('[IAP] Transaction finished', ackResult);
                SubscriptionHelper.setPro(true);
                setIsPremium(true);
                setPurchasing(false);
                showAlert(t('Premium.successTitle', 'Welcome to Pro!'), t('Premium.successDesc', 'Your premium features have been unlocked.'), 'success');
              } catch (ackErr) {
                Logger.error('[IAP] Ack Error', ackErr);
                setPurchasing(false);
              }
            }
          }
        );

        purchaseErrorSubscription = RNIap.purchaseErrorListener(
          (error: RNIap.PurchaseError) => {
            Logger.warn('[IAP] Purchase error', error);
            setPurchasing(false);
            if (String(error.code) !== 'E_USER_CANCELLED' && String(error.code) !== 'user-cancelled') {
              showAlert(t('Error'), error.message, 'error');
            }
          }
        );

        if (itemSKUs.length > 0) {
          const subscriptions = await RNIap.fetchProducts({ skus: itemSKUs, type: 'subs' });
          Logger.log('[IAP] Subscriptions loaded:', JSON.stringify(subscriptions, null, 2));

          const formattedPlans: Plan[] = [];

          (subscriptions as any[]).forEach(sub => {
            const subId = sub.id || sub.productId;
            if (Platform.OS === 'android') {
              // Extract Monthly
              if (subId === 'caltrack_premium_monthly') {
                const introOffer = sub.subscriptionOffers?.find((o: any) => o.id === 'intro-49' || o.offerId === 'intro-49');
                const baseOffer = sub.subscriptionOffers?.find((o: any) => o.basePlanIdAndroid === 'monthly-base');
                const offer = introOffer || baseOffer || sub.subscriptionOffers?.[0];
                if (offer) {
                  const pricingPhaseList = offer.pricingPhasesAndroid?.pricingPhaseList || [];
                  // If it's an intro offer, we want the first pricing phase which is discounted
                  const pricing = introOffer ? pricingPhaseList[0] : (pricingPhaseList.find((p: any) => Number(p.priceAmountMicros) > 0) || pricingPhaseList[0]);
                  formattedPlans.push({
                    id: subId,
                    title: t('Premium.monthly', 'Monthly'),
                    price: pricing?.formattedPrice || offer.displayPrice || '',
                    period: t('Premium.perMonth', '/ mo'),
                    offerToken: offer.offerTokenAndroid,
                  });
                }
              }
              // Extract Yearly
              if (subId === 'caltrack_premium_yearly') {
                const trialOffer = sub.subscriptionOffers?.find((o: any) => o.id === 'yearly-free-trial');
                const baseOffer = sub.subscriptionOffers?.find((o: any) => o.basePlanIdAndroid === 'yearly-base' && o.id !== 'yearly-free-trial');
                const bestOffer = trialOffer || baseOffer || sub.subscriptionOffers?.[0];
                
                if (bestOffer) {
                  const pricingPhaseList = bestOffer.pricingPhasesAndroid?.pricingPhaseList || [];
                  const pricing = pricingPhaseList.find((p: any) => Number(p.priceAmountMicros) > 0) || pricingPhaseList[0];
                  formattedPlans.push({
                    id: subId,
                    title: t('Premium.yearly', 'Yearly'),
                    price: pricing?.formattedPrice || sub.displayPrice || '',
                    period: t('Premium.perYear', '/ yr'),
                    isPopular: true,
                    hasTrial: !!trialOffer,
                    offerToken: bestOffer.offerTokenAndroid,
                  });
                }
              }
            } else {
              // iOS fallback structure (if added later)
              formattedPlans.push({
                id: subId,
                title: subId.includes('year') ? t('Premium.yearly', 'Yearly') : t('Premium.monthly', 'Monthly'),
                price: sub.localizedPrice || sub.displayPrice,
                period: '',
                isPopular: subId.includes('year'),
              });
            }
          });

          // Sort plans: Yearly first if it's popular
          formattedPlans.sort((a, b) => (a.isPopular ? -1 : 1));
          setPlans(formattedPlans);
          if (formattedPlans.length > 0) {
            setSelectedPlanId(formattedPlans[0].id);
          }
        }
      } catch (err) {
        Logger.error('[IAP] Setup error', err);
      } finally {
        setLoading(false);
      }
    };

    setupIAP();

    return () => {
      if (purchaseUpdateSubscription) {
        purchaseUpdateSubscription.remove();
        purchaseUpdateSubscription = null;
      }
      if (purchaseErrorSubscription) {
        purchaseErrorSubscription.remove();
        purchaseErrorSubscription = null;
      }
      RNIap.endConnection();
    };
  }, [t]);

  const handlePurchase = async () => {
    try {
      setPurchasing(true);
      const selectedPlan = plans.find(p => p.id === selectedPlanId);
      
      if (!selectedPlan) {
        setPurchasing(false);
        return;
      }

      if (Platform.OS === 'android') {
        if (!selectedPlan.offerToken) {
          showAlert('Error', 'Missing offer token for this plan.', 'error');
          setPurchasing(false);
          return;
        }
        await RNIap.requestPurchase({
          type: 'subs',
          request: {
            google: {
              skus: [selectedPlan.id],
              subscriptionOffers: [{ sku: selectedPlan.id, offerToken: selectedPlan.offerToken }],
            }
          }
        });
      } else {
        await RNIap.requestPurchase({
          type: 'subs',
          request: {
            apple: { sku: selectedPlan.id }
          }
        });
      }
      // Listener will handle success/failure
    } catch (err: any) {
      Logger.error('[IAP] Purchase error', err);
      setPurchasing(false);
      if (String(err.code) !== 'E_USER_CANCELLED' && String(err.code) !== 'user-cancelled') {
        showAlert(t('Error'), err.message, 'error');
      }
    }
  };

  const handleRestore = async () => {
    try {
      setPurchasing(true);
      const purchases = await RNIap.getAvailablePurchases();
      Logger.log('[IAP] Available purchases:', purchases);
      let restored = false;
      
      for (const purchase of purchases) {
        if (itemSKUs.includes(purchase.productId)) {
          SubscriptionHelper.setPro(true);
          setIsPremium(true);
          restored = true;
          break;
        }
      }

      if (restored) {
        showAlert(t('Premium.restoreSuccess', 'Success'), t('Premium.restoreMsg', 'Your purchases have been restored.'), 'success');
      } else {
        showAlert(t('Premium.restoreFailed', 'No Purchases'), t('Premium.noPurchasesMsg', 'We could not find any active subscriptions.'), 'info');
      }
    } catch (err: any) {
      Logger.error('[IAP] Restore error', err);
      showAlert(t('Error'), err.message, 'error');
    } finally {
      setPurchasing(false);
    }
  };

  if (isPremium) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <ChevronLeft color={theme.colors.text} size={wp('6%')} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('Profile.billingSubscriptions', 'Subscription')}
          </Text>
          <View style={{ width: wp('6%') }} />
        </View>
        <View style={styles.activeContainer}>
          <LinearGradient colors={['#F59E0B', '#D97706']} style={styles.proBadgeLarge}>
            <Star color="#FFF" fill="#FFF" size={wp('12%')} />
          </LinearGradient>
          <Text style={[styles.activeTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('Premium.activeTitle', 'You are a PRO Member!')}
          </Text>
          <Text style={[styles.activeDesc, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            {t('Premium.activeDesc', 'Thank you for supporting CalTrack. All premium features are unlocked.')}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: hp('5%') }}>
        <LinearGradient
          colors={isDark ? ['#312E81', '#1E1B4B'] : [theme.colors.primary, '#4338CA']}
          style={[styles.heroSection, { paddingTop: Math.max(insets.top, hp('2%')) }]}
        >
          <View style={styles.headerAbsolute}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ChevronLeft color="#fff" size={wp('6%')} />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleRestore}>
              <Text style={[styles.restoreText, { fontFamily: theme.fonts?.bold }]}>{t('Premium.restore', 'Restore')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroContent}>
            <View style={styles.iconContainer}>
              <Sparkles color="#FCD34D" size={wp('10%')} />
            </View>
            <Text style={[styles.title, { fontFamily: theme.fonts?.black }]}>
              {t('Premium.title', 'Unlock CalTrack Pro')}
            </Text>
            <Text style={[styles.subtitle, { fontFamily: theme.fonts?.medium }]}>
              {t('Premium.subtitle', 'Reach your goals faster with our advanced tools and insights.')}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.featuresContainer}>
          <Text style={[styles.featuresTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {t('Premium.featuresTitle', 'What you get')}
          </Text>
          {Array.isArray(premiumFeatures) && premiumFeatures.map((feature, idx) => (
            <View key={idx} style={styles.featureRow}>
              <CheckCircle2 color="#10B981" size={wp('5%')} />
              <Text style={[styles.featureText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>
                {feature}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.plansContainer}>
          {loading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginVertical: hp('4%') }} />
          ) : plans.length > 0 ? (
            plans.map((plan) => {
              const isSelected = selectedPlanId === plan.id;
              return (
                <TouchableOpacity
                  key={plan.id}
                  activeOpacity={0.8}
                  onPress={() => setSelectedPlanId(plan.id)}
                  style={[
                    styles.planCard,
                    { backgroundColor: theme.colors.card, borderColor: isSelected ? theme.colors.primary : theme.colors.inputBorder },
                    isSelected && { backgroundColor: theme.colors.primary + '10' },
                  ]}
                >
                  {plan.isPopular && (
                    <View style={[styles.popularBadge, { backgroundColor: theme.colors.primary }]}>
                      <Text style={[styles.popularText, { fontFamily: theme.fonts?.bold }]}>
                        {t('Premium.bestValue', 'Best Value')}
                      </Text>
                    </View>
                  )}
                  <View style={styles.planHeader}>
                    <View style={styles.radioContainer}>
                      <View style={[styles.radioOuter, { borderColor: isSelected ? theme.colors.primary : theme.colors.subText }]}>
                        {isSelected && <View style={[styles.radioInner, { backgroundColor: theme.colors.primary }]} />}
                      </View>
                      <Text style={[styles.planTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                        {plan.title}
                      </Text>
                    </View>
                    <View style={styles.priceContainer}>
                      <Text style={[styles.planPrice, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                        {plan.price}
                      </Text>
                      <Text style={[styles.planPeriod, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                        {plan.period}
                      </Text>
                    </View>
                  </View>
                  {plan.hasTrial && (
                    <Text style={[styles.trialText, { fontFamily: theme.fonts?.bold }]}>
                      {t('Premium.3DaysFree', '3 Days Free Trial')}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })
          ) : (
            <Text style={[styles.errorText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {t('Premium.noPlans', 'Could not load subscription plans. Please check your connection.')}
            </Text>
          )}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: theme.colors.primary }, (!selectedPlanId || loading || purchasing) && { opacity: 0.6 }]}
            disabled={!selectedPlanId || loading || purchasing}
            onPress={handlePurchase}
          >
            {purchasing ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={[styles.ctaText, { fontFamily: theme.fonts?.bold }]}>
                {t('Premium.cta', 'Continue')}
              </Text>
            )}
          </TouchableOpacity>
          <Text style={[styles.disclaimer, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            {t('Premium.disclaimer', 'Subscriptions automatically renew unless canceled at least 24 hours before the end of the current period. You can manage and cancel your subscriptions by going to your Google Play account settings.')}
          </Text>
        </View>
      </ScrollView>

      <AppAlert
        visible={alertConfig.visible}
        onClose={closeAlert}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        icon={alertConfig.icon}
        actions={[
          {
            label: t('common.ok', 'OK'),
            onPress: closeAlert,
            type: 'primary',
          },
        ]}
      />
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
    paddingBottom: hp('1.5%'),
  },
  headerTitle: { fontSize: wp('5%') },
  activeContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: wp('8%'),
  },
  proBadgeLarge: {
    width: wp('24%'),
    height: wp('24%'),
    borderRadius: wp('12%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('3%'),
    shadowColor: '#F59E0B',
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 8,
  },
  activeTitle: { fontSize: wp('6%'), marginBottom: hp('1%'), textAlign: 'center' },
  activeDesc: { fontSize: wp('4%'), textAlign: 'center', lineHeight: wp('6%') },
  heroSection: {
    paddingBottom: hp('4%'),
    borderBottomLeftRadius: wp('8%'),
    borderBottomRightRadius: wp('8%'),
  },
  headerAbsolute: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: wp('5%'),
    marginBottom: hp('3%'),
  },
  backBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreText: { color: '#FFF', fontSize: wp('3.5%') },
  heroContent: { alignItems: 'center', paddingHorizontal: wp('8%') },
  iconContainer: {
    width: wp('16%'),
    height: wp('16%'),
    borderRadius: wp('8%'),
    backgroundColor: 'rgba(252, 211, 77, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('2%'),
  },
  title: { fontSize: wp('7%'), color: '#FFF', textAlign: 'center', marginBottom: hp('1%') },
  subtitle: { fontSize: wp('4%'), color: 'rgba(255,255,255,0.9)', textAlign: 'center', lineHeight: wp('5.5%') },
  featuresContainer: { paddingHorizontal: wp('6%'), marginTop: hp('3%'), marginBottom: hp('2%') },
  featuresTitle: { fontSize: wp('4.5%'), marginBottom: hp('2%') },
  featureRow: { flexDirection: 'row', alignItems: 'center', marginBottom: hp('1.5%') },
  featureText: { fontSize: wp('3.8%'), marginLeft: wp('3%') },
  plansContainer: { paddingHorizontal: wp('5%'), marginTop: hp('1%') },
  planCard: {
    borderWidth: 2,
    borderRadius: wp('4%'),
    padding: wp('4%'),
    marginBottom: hp('2%'),
    position: 'relative',
  },
  popularBadge: {
    position: 'absolute',
    top: -hp('1.2%'),
    right: wp('4%'),
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.3%'),
    borderRadius: wp('3%'),
  },
  popularText: { color: '#FFF', fontSize: wp('2.8%') },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  radioContainer: { flexDirection: 'row', alignItems: 'center' },
  radioOuter: {
    width: wp('5%'),
    height: wp('5%'),
    borderRadius: wp('2.5%'),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  radioInner: { width: wp('2.5%'), height: wp('2.5%'), borderRadius: wp('1.25%') },
  planTitle: { fontSize: wp('4.2%') },
  priceContainer: { alignItems: 'flex-end' },
  planPrice: { fontSize: wp('5%') },
  planPeriod: { fontSize: wp('3%') },
  trialText: {
    color: '#10B981',
    fontSize: wp('3.2%'),
    marginTop: hp('1%'),
    marginLeft: wp('8%'),
  },
  errorText: { textAlign: 'center', marginTop: hp('2%'), fontSize: wp('3.5%') },
  footer: { paddingHorizontal: wp('5%'), marginTop: hp('2%') },
  ctaButton: {
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    marginBottom: hp('2%'),
  },
  ctaText: { color: '#FFF', fontSize: wp('4.5%') },
  disclaimer: { fontSize: wp('2.8%'), textAlign: 'center', lineHeight: wp('4%'), opacity: 0.8 },
});

export default BillingSubscriptionsScreen;
