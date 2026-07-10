import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TouchableWithoutFeedback, Platform, Animated } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/ThemeContext';
import { ScreenNames } from '../../ScreenNames/ScreenNames';
import { SubscriptionHelper } from '../../../utils/SubscriptionHelper';
import RemoteConfigService from '../../../services/RemoteConfigService';
import Toast from 'react-native-toast-message';
import { Apple, Droplet, Activity, ScanLine, NotebookPen, Crown } from 'lucide-react-native';

interface QuickLogBottomSheetProps {
  visible: boolean;
  onClose: () => void;
}

const QuickLogBottomSheet: React.FC<QuickLogBottomSheetProps> = ({ visible, onClose }) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  // Animation Values
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(400)).current;
  const animValues = useRef([
    new Animated.Value(0), // Food
    new Animated.Value(0), // Water
    new Animated.Value(0), // Activity
    new Animated.Value(0), // AI Scan
    new Animated.Value(0), // AI Text
  ]).current;

  useEffect(() => {
    if (visible) {
      // Reset
      animValues.forEach(v => v.setValue(0));
      
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(sheetTranslateY, {
          toValue: 0,
          friction: 8,
          tension: 60,
          useNativeDriver: true,
        }),
      ]).start();

      Animated.stagger(60, 
        animValues.map(v => 
          Animated.spring(v, {
            toValue: 1,
            friction: 6,
            tension: 50,
            useNativeDriver: true,
          })
        )
      ).start();
    } else {
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 400,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handleSelect = async (route: string, isAiFeature: boolean = false, isAiText: boolean = false) => {
    const getCurrentMeal = () => {
      const hour = new Date().getHours();
      if (hour >= 4 && hour < 11) return 'Breakfast';
      if (hour >= 11 && hour < 15) return 'Lunch';
      if (hour >= 15 && hour < 18) return 'Snacks';
      return 'Dinner';
    };

    const navigateParams = {
      mealName: getCurrentMeal(),
      selectedDateStr: new Date().toISOString().split('T')[0],
      ...(isAiText ? { openAiText: true } : {})
    };

    const navigateAction = () => {
      onClose();
      setTimeout(() => {
        navigation.navigate(route, navigateParams);
      }, 200);
    };

    if (isAiFeature) {
      const access = await RemoteConfigService.checkAiLimitAccess();
      if (!access.allowed) {
        if (access.reason === 'disabled') {
          Toast.show({ type: 'info', text1: t('Home.aiDisabled', 'AI scanning is temporarily disabled.') });
        } else if (access.reason === 'limit_reached') {
          if (!SubscriptionHelper.isPro() && access.showModal) {
            Toast.show({ type: 'error', text1: t('Home.aiScansDesc', 'Unlock unlimited AI scanning with CalTrack Pro.') });
            onClose();
            setTimeout(() => {
              navigation.navigate(ScreenNames.BillingSubscriptionsScreen);
            }, 200);
          } else {
            Toast.show({ type: 'error', text1: t('Home.aiLimitReached', 'You have reached your AI scan limit.') });
          }
        }
        return;
      }
      navigateAction();
    } else {
      navigateAction();
    }
  };

  const renderAnimatedCard = (
    index: number,
    icon: React.ReactNode,
    titleKey: string,
    subKey: string,
    route: string,
    color: string,
    isPro: boolean = false,
    isAiText: boolean = false
  ) => {
    const scale = animValues[index].interpolate({
      inputRange: [0, 1],
      outputRange: [0.8, 1]
    });
    const translateY = animValues[index].interpolate({
      inputRange: [0, 1],
      outputRange: [20, 0]
    });

    return (
      <Animated.View style={[styles.cardWrapper, { opacity: animValues[index], transform: [{ scale }, { translateY }] }]}>
        <TouchableOpacity 
          style={[styles.optionCard, { backgroundColor: theme.colors.background }]} 
          onPress={() => handleSelect(route, isPro, isAiText)}
          activeOpacity={0.7}
        >
          {isPro && (
            <View style={styles.proBadge}>
              <Crown color="#FFD700" size={14} strokeWidth={2.5} />
            </View>
          )}
          <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
            {icon}
          </View>
          <Text style={[styles.optionTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {t(titleKey)}
          </Text>
          <Text style={[styles.optionSub, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            {t(subKey)}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent onRequestClose={onClose} animationType="none">
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <Animated.View style={[styles.sheet, { backgroundColor: theme.colors.card, transform: [{ translateY: sheetTranslateY }] }]}>
              
              <View style={styles.handle} />
              
              <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {t('QuickLog.title', 'What would you like to log?')}
              </Text>

              <View style={styles.gridContainer}>
                <View style={styles.row}>
                  {renderAnimatedCard(0, <Apple color="#FF3B30" size={28} />, 'QuickLog.food', 'QuickLog.foodDesc', ScreenNames.AddFoodScreen, '#FF3B30')}
                  {renderAnimatedCard(1, <Droplet color="#3399FF" size={28} />, 'QuickLog.water', 'QuickLog.waterDesc', ScreenNames.WaterTrackerScreen, '#3399FF')}
                </View>
                <View style={styles.row}>
                  {renderAnimatedCard(2, <Activity color="#34C759" size={28} />, 'QuickLog.activity', 'QuickLog.activityDesc', ScreenNames.AddActivityScreen, '#34C759')}
                  {renderAnimatedCard(3, <ScanLine color="#8b5cf6" size={28} />, 'QuickLog.aiScan', 'QuickLog.aiScanDesc', ScreenNames.FoodCameraScreen, '#8b5cf6', true)}
                </View>
                <View style={styles.rowCentered}>
                  {renderAnimatedCard(4, <NotebookPen color="#06b6d4" size={28} />, 'QuickLog.aiText', 'QuickLog.aiTextDesc', ScreenNames.AddFoodScreen, '#06b6d4', true, true)}
                </View>
              </View>

              <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: theme.colors.inputBorder }]} onPress={onClose}>
                <Text style={[styles.cancelText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                  {t('QuickLog.cancel', 'Cancel')}
                </Text>
              </TouchableOpacity>

            </Animated.View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 20,
  },
  handle: {
    width: 48,
    height: 6,
    backgroundColor: '#888',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 24,
    opacity: 0.3,
  },
  title: {
    fontSize: 22,
    marginBottom: 24,
    textAlign: 'center',
  },
  gridContainer: {
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  rowCentered: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '50%',
    alignSelf: 'center',
  },
  cardWrapper: {
    flex: 1,
    marginHorizontal: 6,
  },
  optionCard: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 8,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
  },
  proBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#FFFBEA',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  optionTitle: {
    fontSize: 16,
    marginBottom: 4,
    textAlign: 'center',
  },
  optionSub: {
    fontSize: 12,
    textAlign: 'center',
  },
  cancelBtn: {
    paddingVertical: 18,
    borderRadius: 100,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
  },
});

export default QuickLogBottomSheet;
