import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, StatusBar, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Mail, Bug, Lightbulb, ChevronDown, ChevronUp, FileText, Shield } from 'lucide-react-native';
import DeviceInfo from 'react-native-device-info';
import auth from '@react-native-firebase/auth';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useShakeReporter } from '../../../../contexts/ShakeReporterContext';

const SUPPORT_EMAIL = 'aquaalert.app@gmail.com';

const FAQItem = ({ question, answer, C, theme }: any) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={[styles.faqCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
      <TouchableOpacity 
        style={styles.faqHeader} 
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
      >
        <Text style={[styles.faqQuestion, { color: C.text, fontFamily: theme.fonts?.bold }]}>{question}</Text>
        {expanded ? <ChevronUp size={wp('5%')} color={C.subText} /> : <ChevronDown size={wp('5%')} color={C.subText} />}
      </TouchableOpacity>
      {expanded && (
        <View style={styles.faqBody}>
          <Text style={[styles.faqAnswer, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{answer}</Text>
        </View>
      )}
    </View>
  );
};

export const HelpSupportScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { openModalDirectly } = useShakeReporter();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const handleEmail = async (subject: string) => {
    const user = auth().currentUser;
    const uid = user ? user.uid : 'Not logged in';
    
    const osVersion = Platform.Version;
    const appVersion = DeviceInfo.getVersion();
    const buildNumber = DeviceInfo.getBuildNumber();
    const deviceModel = DeviceInfo.getModel();

    const body = `
    
------------------------------
Please write your message above this line.

Diagnostic Info:
User ID: ${uid}
Device: ${deviceModel}
OS: ${Platform.OS} ${osVersion}
App Version: ${appVersion} (${buildNumber})
------------------------------
`;
    
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(mailtoUrl);
  };

  const handleOpenURL = (url: string) => {
    Linking.openURL(url);
  };

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('HelpSupport.title', 'Help & Support')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
            {t('HelpSupport.contactSupport', 'Contact Support').toUpperCase()}
          </Text>
          
          <TouchableOpacity style={[styles.actionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]} onPress={() => handleEmail('Support Request')}>
            <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
              <Mail size={wp('5%')} color={C.primary} />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('HelpSupport.contactSupport', 'Contact Support')}</Text>
              <Text style={[styles.actionDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('HelpSupport.contactSupportDesc', 'Email us at ' + SUPPORT_EMAIL)}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]} onPress={() => navigation.navigate('ContributorHubScreen' as never)}>
            <View style={[styles.iconCircle, { backgroundColor: '#EF444415' }]}>
              <Bug size={wp('5%')} color="#EF4444" />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('ContributorHub.reportBugEarnRewards', 'Report a Bug & Earn Rewards')}</Text>
              <Text style={[styles.actionDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('ContributorHub.reportBugEarnRewardsDesc', 'Help us improve CalTrack AI and earn Pro!')}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]} onPress={() => openModalDirectly('feature')}>
            <View style={[styles.iconCircle, { backgroundColor: '#F59E0B15' }]}>
              <Lightbulb size={wp('5%')} color="#F59E0B" />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('HelpSupport.suggestFeature', 'Suggest a Feature')}</Text>
              <Text style={[styles.actionDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('HelpSupport.suggestFeatureDesc', 'Got an idea? Let us know!')}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* FAQs */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
            {t('HelpSupport.faqs', 'Frequently Asked Questions').toUpperCase()}
          </Text>

          <FAQItem 
            question={t('HelpSupport.faq1_q', 'How do I log my meals?')} 
            answer={t('HelpSupport.faq1_a', "Tap the '+' button on the Home screen, or use the quick 'Log Food' button. You can search manually, scan a barcode, or take a picture of your food.")} 
            C={C} theme={theme} 
          />
          <FAQItem 
            question={t('HelpSupport.faq2_q', 'How does the AI Scanner work?')} 
            answer={t('HelpSupport.faq2_a', "Our AI Scanner analyzes a photo of your meal and estimates the portion size and nutritional values. Free users get 3 scans!")} 
            C={C} theme={theme} 
          />
          <FAQItem 
            question={t('HelpSupport.faq3_q', 'How do I edit my profile?')} 
            answer={t('HelpSupport.faq3_a', "Go to the Profile tab and tap 'Personal Information' to update your height, weight, activity level, and more.")} 
            C={C} theme={theme} 
          />
          <FAQItem 
            question={t('HelpSupport.faq4_q', 'Is my data private?')} 
            answer={t('HelpSupport.faq4_a', "Yes! We securely sync your data and do not share your personal information with third parties.")} 
            C={C} theme={theme} 
          />
        </View>

        {/* Legal */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
            {t('HelpSupport.legal', 'Legal').toUpperCase()}
          </Text>

          <TouchableOpacity style={[styles.actionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]} onPress={() => handleOpenURL('https://www.google.com')}>
            <View style={[styles.iconCircle, { backgroundColor: C.subText + '15' }]}>
              <Shield size={wp('5%')} color={C.subText} />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('HelpSupport.privacyPolicy', 'Privacy Policy')}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionCard, { backgroundColor: C.card, borderColor: C.inputBorder }]} onPress={() => handleOpenURL('https://www.google.com')}>
            <View style={[styles.iconCircle, { backgroundColor: C.subText + '15' }]}>
              <FileText size={wp('5%')} color={C.subText} />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('HelpSupport.termsOfService', 'Terms of Service')}</Text>
            </View>
          </TouchableOpacity>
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
  scrollContent: { paddingHorizontal: wp('5%'), paddingBottom: hp('4%'), paddingTop: hp('1%') },
  section: { marginBottom: hp('3%') },
  sectionTitle: { fontSize: wp('3.2%'), letterSpacing: 1, marginBottom: hp('1.5%'), marginLeft: wp('1%') },
  actionCard: {
    flexDirection: 'row', alignItems: 'center', padding: wp('4%'),
    borderRadius: wp('4%'), borderWidth: 1, marginBottom: hp('1%'),
  },
  iconCircle: {
    width: wp('10%'), height: wp('10%'), borderRadius: wp('5%'),
    alignItems: 'center', justifyContent: 'center', marginRight: wp('3.5%'),
  },
  actionTextContainer: { flex: 1 },
  actionTitle: { fontSize: wp('4.2%') },
  actionDesc: { fontSize: wp('3.2%'), marginTop: hp('0.3%') },
  faqCard: {
    borderRadius: wp('4%'), borderWidth: 1, marginBottom: hp('1%'),
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: wp('4%'),
  },
  faqQuestion: { fontSize: wp('4%'), flex: 1, marginRight: wp('2%') },
  faqBody: {
    paddingHorizontal: wp('4%'), paddingBottom: wp('4%'),
  },
  faqAnswer: { fontSize: wp('3.8%'), lineHeight: wp('5.5%') },
});

export default HelpSupportScreen;
