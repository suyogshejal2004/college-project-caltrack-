import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Modal, TextInput, Platform, Image
} from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Mail, Activity, AlertCircle, Plus, CheckCircle2, Shield, X } from 'lucide-react-native';
import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { HealthConnectService, HCSdkState } from '../../../../services/HealthConnectService';
import AppAlert from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';

const WEB_CLIENT_ID = '152568858498-f0mbna62j12h8j73hcl40mf4e455va9c.apps.googleusercontent.com';

const LinkedAccountsScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  
  // Auth providers
  const [isGoogleLinked, setIsGoogleLinked] = useState(false);
  const [isEmailLinked, setIsEmailLinked] = useState(false);
  const [isGuest, setIsGuest] = useState(false);

  // Health connect
  const [hcState, setHcState] = useState<HCSdkState>('unknown');
  const [isHcConnected, setIsHcConnected] = useState(false);

  // Alerts
  const [alertConfig, setAlertConfig] = useState({ visible: false, title: '', message: '', type: 'default' as any });

  // Email Linking Modal
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLinkingEmail, setIsLinkingEmail] = useState(false);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      const user = auth().currentUser;
      if (user) {
        setIsGuest(user.isAnonymous);
        const providers = user.providerData.map(p => p.providerId);
        setIsGoogleLinked(providers.includes('google.com'));
        setIsEmailLinked(providers.includes('password'));
      }

      if (Platform.OS === 'android') {
        const state = await HealthConnectService.getSdkState();
        setHcState(state);
        if (state === 'available') {
          try {
            // Need to initialize first
            const { initialize, getGrantedPermissions } = require('react-native-health-connect');
            await initialize();
            const granted = await getGrantedPermissions();
            setIsHcConnected(granted.length > 0);
          } catch (e) {
            Logger.error('Failed to check HC permissions', e);
          }
        }
      }
    } catch (e) {
      Logger.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const showAlert = (title: string, message: string, type: 'primary' | 'danger' = 'primary') => {
    setAlertConfig({ visible: true, title, message, type });
  };

  const getFirebaseErrorMessage = (error: any) => {
    const code = error.code || error.message;
    switch (code) {
      case 'auth/credential-already-in-use':
        return t('LinkedAccounts.errAlreadyInUse', 'This account is already linked to another user.');
      case 'auth/email-already-in-use':
        return t('LinkedAccounts.errEmailInUse', 'This email address is already in use by another account.');
      case 'auth/invalid-email':
        return t('LinkedAccounts.errInvalidEmail', 'The email address is invalid.');
      case 'auth/weak-password':
        return t('LinkedAccounts.errWeakPassword', 'The password is too weak. Please use at least 6 characters.');
      default:
        return t('LinkedAccounts.errDefault', 'An error occurred while linking the account.');
    }
  };

  const handleLinkGoogle = async () => {
    if (isGoogleLinked) return;
    try {
      setIsLinkingGoogle(true);
      GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type === 'cancelled') return;
      
      const idToken = response.data?.idToken || (response as any).idToken;
      if (!idToken) throw new Error('No ID token');

      const credential = auth.GoogleAuthProvider.credential(idToken);
      await auth().currentUser?.linkWithCredential(credential);
      
      showAlert(t('LinkedAccounts.success'), t('LinkedAccounts.googleLinked', 'Google account linked successfully!'));
      fetchStatus();
    } catch (error: any) {
      if (error.message === 'SIGN_IN_CANCELLED') return;
      Logger.error('Link Google Error', error);
      showAlert(t('LinkedAccounts.error'), getFirebaseErrorMessage(error), 'danger');
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleLinkEmail = async () => {
    if (!email || !password) {
      showAlert(t('LinkedAccounts.error'), t('LinkedAccounts.fillAllFields', 'Please enter both email and password.'), 'danger');
      return;
    }
    try {
      setIsLinkingEmail(true);
      const credential = auth.EmailAuthProvider.credential(email, password);
      await auth().currentUser?.linkWithCredential(credential);
      
      setEmailModalVisible(false);
      showAlert(t('LinkedAccounts.success'), t('LinkedAccounts.emailLinked', 'Email account linked successfully!'));
      fetchStatus();
    } catch (error: any) {
      Logger.error('Link Email Error', error);
      showAlert(t('LinkedAccounts.error'), getFirebaseErrorMessage(error), 'danger');
    } finally {
      setIsLinkingEmail(false);
    }
  };

  const handleLinkHealthConnect = async () => {
    if (hcState === 'not_installed') {
      HealthConnectService.openPlayStoreForHealthConnect();
      return;
    }
    if (hcState === 'update_required') {
      HealthConnectService.openPlayStoreForHealthConnect();
      return;
    }
    try {
      const granted = await HealthConnectService.setupAndRequestPermissions();
      if (granted.length > 0) {
        setIsHcConnected(true);
        showAlert(t('LinkedAccounts.success'), t('LinkedAccounts.hcLinked', 'Health Connect is now synced!'));
      }
    } catch (e) {
      Logger.error('HC Link error', e);
      showAlert(t('LinkedAccounts.error'), t('LinkedAccounts.errDefault'), 'danger');
    }
  };

  const renderAccountItem = (
    icon: React.ReactNode, 
    title: string, 
    desc: string, 
    isLinked: boolean, 
    onConnect: () => void,
    isLoading: boolean = false
  ) => {
    return (
      <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconWrapper, { backgroundColor: theme.colors.background }]}>
            {icon}
          </View>
          <View style={styles.cardTextContent}>
            <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{title}</Text>
            <Text style={[styles.cardDesc, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]} numberOfLines={2}>
              {desc}
            </Text>
          </View>
        </View>
        <View style={styles.cardFooter}>
          {isLinked ? (
            <View style={[styles.linkedBadge, { backgroundColor: '#22c55e15', borderColor: '#22c55e30' }]}>
              <CheckCircle2 color="#22c55e" size={wp('4%')} />
              <Text style={[styles.linkedText, { color: '#22c55e', fontFamily: theme.fonts?.bold }]}>
                {t('LinkedAccounts.connected', 'Connected')}
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.connectBtn, { backgroundColor: theme.colors.primary }]}
              onPress={onConnect}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Plus color="#fff" size={wp('4%')} />
                  <Text style={[styles.connectText, { fontFamily: theme.fonts?.bold }]}>
                    {t('LinkedAccounts.connect', 'Connect')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('3%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {t('Profile.linkedAccounts', 'Linked Accounts')}
        </Text>
        <View style={{ width: wp('7%') }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        
        <View style={[styles.infoBanner, { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary + '30' }]}>
          <Shield color={theme.colors.primary} size={wp('6%')} />
          <Text style={[styles.infoBannerText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>
            {t('LinkedAccounts.infoText', 'Link your accounts to secure your data and easily restore your progress across devices.')}
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
          {t('LinkedAccounts.authSection', 'Authentication')}
        </Text>

        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: hp('5%') }} />
        ) : (
          <>
            {renderAccountItem(
              <Image source={require('../../../../assets/icons/google.png')} style={{ width: wp('6%'), height: wp('6%') }} resizeMode="contain" />,
              t('LinkedAccounts.googleTitle', 'Google'),
              t('LinkedAccounts.googleDesc', 'Connect your Google account for secure one-tap login.'),
              isGoogleLinked,
              handleLinkGoogle,
              isLinkingGoogle
            )}

            {renderAccountItem(
              <Mail color="#6366f1" size={wp('6%')} />,
              t('LinkedAccounts.emailTitle', 'Email & Password'),
              t('LinkedAccounts.emailDesc', 'Link an email and password to access your account securely.'),
              isEmailLinked,
              () => setEmailModalVisible(true)
            )}

            <Text style={[styles.sectionTitle, { color: theme.colors.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
              {t('LinkedAccounts.healthSection', 'Health & Fitness')}
            </Text>

            {Platform.OS === 'android' && renderAccountItem(
              <Activity color="#ec4899" size={wp('6%')} />,
              t('LinkedAccounts.hcTitle', 'Google Health Connect'),
              hcState === 'not_installed' 
                ? t('LinkedAccounts.hcInstall', 'Health Connect is not installed. Tap to install.')
                : t('LinkedAccounts.hcDesc', 'Sync steps, workouts, and calories seamlessly from Google Fit and Samsung Health.'),
              isHcConnected,
              handleLinkHealthConnect
            )}
          </>
        )}
      </ScrollView>

      {/* Email Link Modal */}
      <Modal visible={emailModalVisible} transparent animationType="slide" onRequestClose={() => setEmailModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {t('LinkedAccounts.linkEmail', 'Link Email')}
              </Text>
              <TouchableOpacity onPress={() => setEmailModalVisible(false)}>
                <X color={theme.colors.subText} size={wp('6%')} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.inputBorder, backgroundColor: theme.colors.background, fontFamily: theme.fonts?.medium }]}
              placeholder={t('LinkedAccounts.emailPlaceholder', 'Email address')}
              placeholderTextColor={theme.colors.subText}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.inputBorder, backgroundColor: theme.colors.background, fontFamily: theme.fonts?.medium }]}
              placeholder={t('LinkedAccounts.passwordPlaceholder', 'Password')}
              placeholderTextColor={theme.colors.subText}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: theme.colors.primary }]}
              onPress={handleLinkEmail}
              disabled={isLinkingEmail}
            >
              {isLinkingEmail ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.modalBtnText, { fontFamily: theme.fonts?.bold }]}>
                  {t('LinkedAccounts.connect', 'Connect')}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <AppAlert
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        actions={[{ label: t('Global.okay', 'Okay'), onPress: () => setAlertConfig(prev => ({ ...prev, visible: false })), type: alertConfig.type }]}
        onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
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
    paddingBottom: hp('2%'),
  },
  headerTitle: { fontSize: wp('5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('10%'), paddingTop: hp('1%') },
  
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('3%'),
    gap: wp('3%'),
  },
  infoBannerText: { flex: 1, fontSize: wp('3.3%'), lineHeight: hp('2.2%') },
  
  sectionTitle: {
    fontSize: wp('3.5%'),
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: hp('1.5%'),
    marginLeft: wp('1%'),
  },

  card: {
    borderRadius: wp('4%'),
    borderWidth: 1,
    padding: wp('4%'),
    marginBottom: hp('1.5%'),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('3%'),
    marginBottom: hp('2%'),
  },
  iconWrapper: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTextContent: { flex: 1 },
  cardTitle: { fontSize: wp('4.2%'), marginBottom: hp('0.5%') },
  cardDesc: { fontSize: wp('3.2%'), lineHeight: hp('2%') },
  
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: 'rgba(150,150,150,0.1)',
    paddingTop: hp('1.5%'),
  },
  connectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1%'),
    borderRadius: wp('5%'),
    gap: wp('1.5%'),
    minWidth: wp('25%'),
    justifyContent: 'center',
  },
  connectText: { color: '#fff', fontSize: wp('3.5%') },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.8%'),
    borderRadius: wp('5%'),
    borderWidth: 1,
    gap: wp('1.5%'),
  },
  linkedText: { fontSize: wp('3.5%') },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    padding: wp('5%'),
    paddingBottom: hp('5%'),
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('3%'),
  },
  modalTitle: { fontSize: wp('5%') },
  input: {
    height: hp('6%'),
    borderWidth: 1,
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
    fontSize: wp('4%'),
    marginBottom: hp('2%'),
  },
  modalBtn: {
    height: hp('6.5%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp('1%'),
  },
  modalBtnText: { color: '#fff', fontSize: wp('4%') },
});

export default LinkedAccountsScreen;
