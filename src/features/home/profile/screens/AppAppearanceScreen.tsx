import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Modal,
  Text,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { 
  ArrowLeft, Sun, Moon, Monitor, Globe, ChevronRight, 
  Star, Lock, CheckCircle2, Crown, CheckCircle 
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  withSpring,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';

// --- EXACT THEME DATA FROM TARGET UI ---
const ACCENT_THEMES = [
  {
    id: 'ocean',
    name: 'Ocean Blue',
    type: 'FREE',
    emoji: '🌊',
    colors: ['#60A5FA', '#3B82F6', '#2563EB', '#1D4ED8'],
  },
  {
    id: 'gold',
    name: 'Premium Gold',
    type: 'PREMIUM',
    emoji: '👑',
    colors: ['#FDE68A', '#FBBF24', '#F59E0B', '#D97706'],
  },
  {
    id: 'orange',
    name: 'Sunset Orange',
    type: 'PREMIUM',
    emoji: '🌅',
    colors: ['#FDBA74', '#FB923C', '#F97316', '#EA580C'],
  },
  {
    id: 'purple',
    name: 'Purple Dream',
    type: 'PREMIUM',
    emoji: '💜',
    colors: ['#D8B4FE', '#C084FC', '#A855F7', '#9333EA'],
  },
  {
    id: 'mint',
    name: 'Mint Fresh',
    type: 'FREE',
    emoji: '🍃',
    colors: ['#6EE7B7', '#34D399', '#10B981', '#059669'],
  },
  {
    id: 'rose',
    name: 'Rose Pink',
    type: 'PREMIUM',
    emoji: '🌸',
    colors: ['#FDA4AF', '#FB7185', '#F43F5E', '#E11D48'],
  },
  {
    id: 'cyan',
    name: 'Aqua Cyan',
    type: 'PREMIUM',
    emoji: '🏝️',
    colors: ['#67E8F9', '#22D3EE', '#06B6D4', '#0E7490'],
  },
];

const AppAppearanceScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();

  const { theme, themeMode, changeTheme, accentColor, changeAccentColor, activeThemeName } = useAppTheme();
  
  const isPro = SubscriptionHelper.isPro();
  const [tabWidth, setTabWidth] = useState(0);
  const [premiumDialogVisible, setPremiumDialogVisible] = useState(false);

  // --- 🎨 GLOBAL THEME COLORS ---
  const isDark = activeThemeName === 'dark';
  const figmaBg = theme.colors.background;
  const figmaHeader = theme.colors.card; // Using card color for header to create a sleek layout
  const figmaCard = theme.colors.card;
  const figmaBorder = theme.colors.inputBorder;
  const primaryColor = theme.colors.primary || '#A1CE50';  
  const textColor = theme.colors.text;
  const subTextColor = theme.colors.subText;

  // --- SLIDER LOGIC ---
  const themeIndex = themeMode === 'light' ? 0 : themeMode === 'dark' ? 1 : 2;
  const targetTranslateX = themeIndex * tabWidth;

  const animatedSliderStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          translateX: withSpring(targetTranslateX, {
            damping: 20,
            stiffness: 250,
            mass: 0.8,
          }),
        },
      ],
    };
  }, [targetTranslateX]);

  // --- TOAST LOGIC ---
  const [toastMessage, setToastMessage] = useState('');
  const toastOpacity = useSharedValue(0);
  const toastTranslateY = useSharedValue(-50);

  const animatedToastStyle = useAnimatedStyle(() => {
    return {
      opacity: toastOpacity.value,
      transform: [{ translateY: toastTranslateY.value }],
    };
  });

  const showToast = (message: string) => {
    setToastMessage(message);
    toastOpacity.value = withTiming(1, { duration: 300 });
    toastTranslateY.value = withSpring(0, { damping: 16, stiffness: 200 });

    setTimeout(() => {
      toastOpacity.value = withTiming(0, { duration: 300 });
      toastTranslateY.value = withTiming(-50, { duration: 300 });
    }, 3000);
  };

  // --- HELPERS ---
  const languageMap: Record<string, string> = {
    en: 'English',
    es: 'Spanish',
    fr: 'Français',
    de: 'Deutsch',
    it: 'Italiano',
    pt: 'Português',
    ru: 'Русский',
    ja: '日本語',
    ko: '한국어',
    zh: '中文',
    hi: 'Hindi',
    ar: 'العربية',
    bn: 'বাংলা',
  };
  const getCurrentLanguageLabel = () => languageMap[i18n.language] || 'English';

  const handleThemeSelect = async (themeItem: typeof ACCENT_THEMES[0]) => {
    if (themeItem.type === 'PREMIUM' && !isPro) {
      setPremiumDialogVisible(true);
      return;
    }
    await changeAccentColor(themeItem.id);
    showToast(`${themeItem.name} ${t('appearance.accentThemes.applied', 'applied!')}`);
  };

  const goToPaywall = () => {
    setPremiumDialogVisible(false);
    navigation.navigate(ScreenNames.BillingSubscriptionsScreen as never);
  };

  const SectionHeader = ({ title, rightContent }: { title: string; rightContent?: React.ReactNode }) => (
    <View style={styles.sectionHeaderContainer}>
      <Text style={[styles.sectionTitle, { color: subTextColor, fontFamily: theme.fonts?.black || 'System' }]}>
        {title}
      </Text>
      {rightContent}
    </View>
  );

  return (
    <View style={[styles.safeArea, { backgroundColor: figmaBg, paddingTop: Math.max(insets.top, hp('5%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={figmaHeader} />

      {/* TOAST NOTIFICATION */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.toastContainer,
          { backgroundColor: figmaCard, borderColor: figmaBorder },
          animatedToastStyle,
        ]}
      >
        <CheckCircle2 size={22} color={primaryColor} />
        <Text style={[styles.toastText, { color: textColor, fontFamily: theme.fonts?.bold || 'System' }]}>
          {toastMessage}
        </Text>
      </Animated.View>

      {/* HEADER */}
      <View style={[styles.header, { backgroundColor: figmaHeader }]}>
        <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft color={textColor} size={wp('6.5%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textColor, fontFamily: theme.fonts?.black || 'System' }]}>
          {t('Profile.appAppearance', 'App Appearance')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* --- DISPLAY MODE --- */}
        <View style={styles.section}>
          <SectionHeader title={t('appearance.displayMode.title', 'DISPLAY MODE')} />
          <View
            style={[styles.modeContainer, { backgroundColor: figmaCard, borderColor: figmaBorder }]}
            onLayout={e => setTabWidth((e.nativeEvent.layout.width - 12) / 3)}
          >
            {tabWidth > 0 && (
              <Animated.View
                style={[
                  styles.animatedSlider,
                  { width: tabWidth, backgroundColor: isDark ? '#111827' : '#f1f5f9' },
                  animatedSliderStyle,
                ]}
              >
                <View style={[styles.slidingDot, { backgroundColor: primaryColor }]} />
              </Animated.View>
            )}
            
            <TouchableOpacity activeOpacity={0.7} onPress={() => changeTheme('light')} style={styles.modeButton}>
              <Sun size={24} color={themeMode === 'light' ? primaryColor : subTextColor} />
              <Text style={[styles.modeText, { 
                color: themeMode === 'light' ? textColor : subTextColor,
                fontFamily: theme.fonts?.bold || 'System' 
              }]}>
                {t('appearance.displayMode.light', 'Light')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.7} onPress={() => changeTheme('dark')} style={styles.modeButton}>
              <Moon size={24} color={themeMode === 'dark' ? primaryColor : subTextColor} />
              <Text style={[styles.modeText, { 
                color: themeMode === 'dark' ? textColor : subTextColor,
                fontFamily: theme.fonts?.bold || 'System' 
              }]}>
                {t('appearance.displayMode.dark', 'Dark')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.7} onPress={() => changeTheme('auto')} style={styles.modeButton}>
              <Monitor size={24} color={themeMode === 'auto' ? primaryColor : subTextColor} />
              <Text style={[styles.modeText, { 
                color: themeMode === 'auto' ? textColor : subTextColor,
                fontFamily: theme.fonts?.bold || 'System' 
              }]}>
                {t('appearance.displayMode.systemDefault', 'System')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* --- LANGUAGE --- */}
        <View style={styles.section}>
          <SectionHeader title={t('appearance.languageSection.title', 'LANGUAGE')} />
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation.navigate(ScreenNames.LanguageSelectionScreen as never)}
            style={[styles.languageContainer, { backgroundColor: figmaCard, borderColor: figmaBorder }]}
          >
            <View style={styles.languageLeft}>
              <View style={[styles.languageIconBox, { backgroundColor: `${primaryColor}20` }]}>
                <Globe size={22} color={primaryColor} />
              </View>
              <View style={styles.languageTextContainer}>
                <Text style={[styles.languageTitle, { color: textColor, fontFamily: theme.fonts?.black || 'System' }]}>
                  {t('appearance.languageSection.appLanguage', 'App Language')}
                </Text>
                <Text style={[styles.languageSubtitle, { color: subTextColor, fontFamily: theme.fonts?.medium || 'System' }]}>
                  {getCurrentLanguageLabel()}
                </Text>
              </View>
            </View>
            <ChevronRight size={24} color={subTextColor} />
          </TouchableOpacity>
        </View>

        {/* --- ACCENT THEMES --- */}
        <View style={styles.section}>
          <SectionHeader
            title={t('appearance.accentThemes.title', 'ACCENT THEMES')}
            rightContent={
              !isPro ? (
                <View style={styles.premiumBadge}>
                  <Star size={12} color="#78350F" fill="#78350F" />
                  <Text style={styles.premiumBadgeText}>
                    {t('appearance.accentThemes.premiumBadge', 'PREMIUM')}
                  </Text>
                </View>
              ) : null
            }
          />

          <View style={styles.gridContainer}>
            {ACCENT_THEMES.map(item => {
              const isSelected = accentColor === item.id;
              const isLocked = item.type === 'PREMIUM' && !isPro;

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  onPress={() => handleThemeSelect(item)}
                  style={[
                    styles.themeCard,
                    {
                      backgroundColor: figmaCard,
                      borderColor: isSelected ? primaryColor : figmaBorder,
                      borderWidth: isSelected ? 2 : 1,
                    },
                  ]}
                >
                  {isLocked && (
                    <View style={styles.lockOverlay}>
                      <View style={styles.lockCircle}>
                        <Lock size={14} color="#FFFFFF" />
                      </View>
                    </View>
                  )}

                  {isSelected && (
                    <View style={[styles.checkIconWrapper, { backgroundColor: figmaCard }]}>
                      <CheckCircle2 size={20} color={primaryColor} />
                    </View>
                  )}

                  <View style={styles.cardTopRow}>
                    <View style={[styles.themeIconBox, { backgroundColor: item.colors[1] }]}>
                      <Text style={styles.emojiText}>{item.emoji}</Text>
                    </View>
                    <View style={styles.themeTextCol}>
                      <Text style={[styles.themeName, { color: textColor, fontFamily: theme.fonts?.black || 'System' }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={[styles.themeType, { color: subTextColor, fontFamily: theme.fonts?.bold || 'System' }]}>
                        {item.type === 'PREMIUM'
                          ? t('appearance.accentThemes.premiumBadge', 'PREMIUM')
                          : t('appearance.accentThemes.freeBadge', 'FREE')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.colorPillsRow}>
                    {item.colors.map((color, index) => (
                      <View key={index} style={[styles.colorPill, { backgroundColor: color }]} />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* --- FOOTER TEXT --- */}
        <View style={[styles.footerContainer, { backgroundColor: figmaCard, borderColor: figmaBorder }]}>
          <Text style={[styles.footerText, { color: subTextColor, fontFamily: theme.fonts?.medium || 'System' }]}>
            {t('appearance.footer.text', "These settings affect the visual appearance of the entire app. System default matches your device's global setting.")}
          </Text>
        </View>
      </ScrollView>

      {/* ✨ NEW PREMIUM REDIRECT DIALOG ✨ */}
      <Modal visible={premiumDialogVisible} transparent animationType="fade" onRequestClose={() => setPremiumDialogVisible(false)}>
        <View style={styles.dialogOverlay}>
          <View style={[styles.dialogContainer, { backgroundColor: figmaCard, borderColor: figmaBorder }]}>
            
            <View style={styles.dialogIconContainer}>
              <View style={[styles.dialogIconCircle, { backgroundColor: 'rgba(251, 191, 36, 0.2)' }]}>
                <Crown size={34} color="#F59E0B" />
              </View>
            </View>

            <Text style={[styles.dialogTitle, { color: textColor, fontFamily: theme.fonts?.black || 'System' }]}>
              {t('appearance.accentThemes.premiumAlertTitle', 'Unlock Premium Themes ✨')}
            </Text>

            <Text style={[styles.dialogText, { color: subTextColor, fontFamily: theme.fonts?.medium || 'System' }]}>
              {t('appearance.accentThemes.premiumAlertBody', 'Get access to this beautiful accent color, ad-free tracking, and advanced insights with Premium.')}
            </Text>

            <View style={styles.dialogActions}>
              <TouchableOpacity onPress={() => setPremiumDialogVisible(false)} style={styles.dialogBtnCancel}>
                <Text style={[styles.dialogBtnCancelText, { color: subTextColor, fontFamily: theme.fonts?.bold || 'System' }]}>
                  {t('appearance.accentThemes.cancel', 'Maybe Later')}
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity onPress={goToPaywall} style={styles.dialogBtnConfirm}>
                <Text style={[styles.dialogBtnConfirmText, { fontFamily: theme.fonts?.black || 'System' }]}>
                  {t('appearance.accentThemes.upgradeNow', 'See Premium Plans')}
                </Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>
    </View>
  );
};

export default AppAppearanceScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  toastContainer: {
    position: 'absolute',
    top: hp('10%'),
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('1.5%'),
    borderRadius: 30,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 999,
  },
  toastText: { fontSize: wp('3.5%'), marginLeft: 8 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('2%'),
    paddingVertical: hp('1%'),
  },
  headerBtn: { padding: wp('3%') },
  headerTitle: { fontSize: wp('5.5%') },
  scrollContent: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('5%'),
    paddingTop: hp('2%'),
  },
  section: { marginBottom: hp('3.5%') },
  sectionHeaderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('1.5%'),
    paddingRight: wp('1%'),
  },
  sectionTitle: {
    fontSize: wp('2.8%'),
    letterSpacing: 2.5,
    marginLeft: wp('2%'),
    textTransform: 'uppercase',
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBBF24',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 4,
  },
  premiumBadgeText: {
    fontSize: wp('2.2%'),
    color: '#78350F',
    letterSpacing: 0.5,
  },
  modeContainer: {
    flexDirection: 'row',
    borderRadius: 24,
    padding: 6,
    borderWidth: 1,
    position: 'relative',
  },
  animatedSlider: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
  },
  slidingDot: { width: 4, height: 4, borderRadius: 2 },
  modeButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp('1.8%'),
    borderRadius: 20,
    zIndex: 2,
  },
  modeText: { fontSize: wp('3%'), marginTop: 8 },
  languageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('4%'),
    borderRadius: 24,
    borderWidth: 1,
  },
  languageLeft: { flexDirection: 'row', alignItems: 'center' },
  languageIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3.5%'),
  },
  languageTextContainer: { justifyContent: 'center' },
  languageTitle: { fontSize: wp('4%'), marginBottom: 2 },
  languageSubtitle: { fontSize: wp('3%') },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  themeCard: {
    width: '48%',
    borderRadius: 20,
    padding: wp('4%'),
    marginBottom: hp('1.5%'),
    position: 'relative',
    overflow: 'hidden',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('2.5%'),
  },
  themeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  emojiText: { fontSize: 22 },
  themeTextCol: { flex: 1, justifyContent: 'center' },
  themeName: { fontSize: wp('3.5%'), marginBottom: 2 },
  themeType: {
    fontSize: wp('2.2%'),
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  colorPillsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  colorPill: { flex: 1, height: 6, borderRadius: 3 },
  checkIconWrapper: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 2,
    borderRadius: 12,
    padding: 2,
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockCircle: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  footerContainer: {
    padding: wp('5%'),
    borderRadius: 24,
    marginTop: hp('1%'),
    borderWidth: 1,
    marginBottom: hp('4%'),
  },
  footerText: {
    fontSize: wp('3%'),
    textAlign: 'center',
    lineHeight: 20,
  },

  // --- NEW DIALOG STYLES ---
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: wp('5%'),
  },
  dialogContainer: {
    width: '100%',
    borderRadius: 24,
    padding: wp('6%'),
    borderWidth: 1,
    alignItems: 'center',
  },
  dialogIconContainer: {
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 15,
  },
  dialogIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogTitle: {
    textAlign: 'center',
    fontSize: wp('5%'),
    marginBottom: 10,
  },
  dialogText: {
    textAlign: 'center',
    fontSize: wp('3.5%'),
    lineHeight: 22,
    paddingHorizontal: 10,
    marginBottom: 25,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
    gap: wp('3%'),
  },
  dialogBtnCancel: {
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('5%'),
    justifyContent: 'center',
  },
  dialogBtnCancelText: {
    fontSize: wp('3.8%'),
  },
  dialogBtnConfirm: {
    backgroundColor: '#F59E0B',
    paddingVertical: hp('1.5%'),
    paddingHorizontal: wp('5%'),
    borderRadius: 12,
    justifyContent: 'center',
  },
  dialogBtnConfirmText: {
    color: '#78350F',
    fontSize: wp('3.8%'),
  },
});
