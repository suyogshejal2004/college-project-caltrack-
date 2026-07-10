import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, FlatList, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useTranslation } from 'react-i18next';
import { supportedLanguages, changeAppLanguage } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeContext';
import { ArrowLeft, Check, Globe, Sparkles } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import AppAlert from '../../../../components/AppAlert';

const FLAG_MAP: Record<string, string> = {
  en: '🇺🇸',
  es: '🇪🇸',
  fr: '🇫🇷',
  de: '🇩🇪',
  it: '🇮🇹',
  pt: '🇵🇹',
  ru: '🇷🇺',
  ja: '🇯🇵',
  ko: '🇰🇷',
  zh: '🇨🇳',
  hi: '🇮🇳',
  ar: '🇸🇦',
  bn: '🇧🇩',
};

const LanguageSelectionScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const { theme } = useAppTheme();

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertData, setAlertData] = useState({ title: '', message: '' });

  const current = i18n.language || 'en';

  const handleSelect = async (code: string, label: string) => {
    if (code === current) return;
    try {
      await changeAppLanguage(code);
      setAlertData({
        title: label,
        message: t('appearance.languageSection.changeSuccess', 'Language applied successfully'),
      });
      setAlertVisible(true);
    } catch (err) {
      console.error('Language change failed', err);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <TouchableOpacity 
        style={[styles.backBtn, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]} 
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
      >
        <ArrowLeft color={theme.colors.text} size={wp('5.5%')} />
      </TouchableOpacity>
      
      <View style={styles.headerTextContainer}>
        <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.fonts?.black || 'System' }]}>
          {t('appearance.languageSection.title', 'Language')}
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.subText, fontFamily: theme.fonts?.medium || 'System' }]}>
          {t('appearance.languageSection.subtitle', 'Choose your preferred language')}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      
      {renderHeader()}

      <FlatList
        data={supportedLanguages}
        keyExtractor={item => item.code}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => {
          const selected = item.code === current;
          const flag = FLAG_MAP[item.code] || '🌐';

          return (
            <LanguageItem 
              item={item} 
              flag={flag} 
              selected={selected} 
              onSelect={() => handleSelect(item.code, item.label)} 
              theme={theme} 
              index={index} 
            />
          );
        }}
      />

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title={alertData.title}
        message={alertData.message}
        icon="success"
        variant="success"
        actions={[
          {
            label: 'OK',
            onPress: () => {
              setAlertVisible(false);
              navigation.goBack();
            },
            type: 'primary',
          },
        ]}
      />
    </View>
  );
};

const LanguageItem = ({ item, flag, selected, onSelect, theme, index }: any) => {
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const pressAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        delay: index * 50,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      })
    ]).start();
  }, []);

  const handlePressIn = () => {
    Animated.spring(pressAnim, { toValue: 0.95, useNativeDriver: true }).start();
  };
  const handlePressOut = () => {
    Animated.spring(pressAnim, { toValue: 1, useNativeDriver: true }).start();
  };

  const content = (
    <>
      <View style={styles.itemLeft}>
        <View style={[styles.flagContainer, { backgroundColor: selected ? 'rgba(255,255,255,0.2)' : theme.colors.background }]}>
          <Text style={styles.flagText}>{flag}</Text>
        </View>
        <View style={styles.textContainer}>
          <Text style={[styles.itemLabel, { color: selected ? '#FFF' : theme.colors.text, fontFamily: selected ? (theme.fonts?.black || 'System') : (theme.fonts?.bold || 'System') }]}>
            {item.label}
          </Text>
          <Text style={[styles.itemCode, { color: selected ? 'rgba(255,255,255,0.7)' : theme.colors.subText, fontFamily: theme.fonts?.medium || 'System' }]}>
            {item.code.toUpperCase()}
          </Text>
        </View>
      </View>

      {selected ? (
        <View style={[styles.checkCircle, { backgroundColor: '#FFF' }]}>
          <Check size={16} color={theme.colors.primary} strokeWidth={3} />
        </View>
      ) : (
        <View style={[styles.uncheckCircle, { borderColor: theme.colors.border || theme.colors.inputBorder }]} />
      )}
    </>
  );

  return (
    <Animated.View style={{ opacity: opacityAnim, transform: [{ scale: scaleAnim }, { scale: pressAnim }] }}>
      <TouchableOpacity 
        onPress={onSelect} 
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
        style={[
          styles.item, 
          { 
            backgroundColor: selected ? 'transparent' : theme.colors.card, 
            borderColor: selected ? 'transparent' : (theme.colors.border || theme.colors.inputBorder),
            borderWidth: selected ? 0 : 1,
            shadowColor: selected ? theme.colors.primary : theme.colors.text,
            shadowOpacity: selected ? 0.3 : 0.05,
            shadowOffset: { width: 0, height: selected ? 8 : 4 },
            shadowRadius: selected ? 15 : 10,
            elevation: selected ? 8 : 2,
          }
        ]}
      >
        {selected ? (
          <LinearGradient
            colors={[theme.colors.primary, theme.colors.primary + 'CC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: wp('4.5%') }]}
          />
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          {content}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default LanguageSelectionScreen;

const styles = StyleSheet.create({
  container: { 
    flex: 1 
  },
  headerContainer: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('0%'),
    paddingTop: hp('0%'),
  },
  backBtn: { 
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: hp('1%'),
  },
  headerTextContainer: {
    marginTop: hp('0%'),
  },
  title: { 
    fontSize: wp('7.5%'), 
    marginBottom: hp('0.5%'),
  },
  subtitle: {
    fontSize: wp('3.8%'),
  },
  list: { 
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('5%'),
    paddingTop: hp('1%'),
  },
  item: {
    padding: wp('4%'),
    borderRadius: wp('4.5%'),
    marginBottom: hp('1.5%'),
    overflow: 'hidden',
    justifyContent: 'center',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flagContainer: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  flagText: {
    fontSize: wp('6%'),
  },
  textContainer: {
    justifyContent: 'center',
  },
  itemLabel: { 
    fontSize: wp('4.2%'),
    marginBottom: 2,
  },
  itemCode: { 
    fontSize: wp('3.2%'), 
  },
  checkCircle: {
    width: wp('6%'),
    height: wp('6%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  uncheckCircle: {
    width: wp('6%'),
    height: wp('6%'),
    borderRadius: wp('3%'),
    borderWidth: 2,
  },
});
