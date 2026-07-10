import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Lock, Trash2, Mail, AlertTriangle, X, Check, UserCircle } from 'lucide-react-native';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { database } from '../../../../database';
import { ScreenNames } from '../../../../navigation/ScreenNames/ScreenNames';
import AppAlert from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';
import { wipeAllCloudData } from '../../../../utils/dataWiper';

export const AccountSecurityScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const user = auth().currentUser;
  const isPasswordProvider = user?.providerData.some(p => p.providerId === 'password');
  const primaryProvider = user?.providerData[0]?.providerId === 'google.com' ? 'Google' : 'Email / Password';

  // State for Modals & Alerts
  const [resetAlertVisible, setResetAlertVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteType, setDeleteType] = useState<'data_only' | 'account'>('account');
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteReason, setDeleteReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [deleteErrorAlert, setDeleteErrorAlert] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccessAlert, setDeleteSuccessAlert] = useState(false);

  const deleteAccountReasons = [
    { id: 'no_need', label: t('AccountSecurity.reasonNoLongerNeed', 'I no longer need the app') },
    { id: 'complex', label: t('AccountSecurity.reasonTooComplex', 'The app is too complex') },
    { id: 'better', label: t('AccountSecurity.reasonFoundBetter', 'I found a better alternative') },
    { id: 'privacy', label: t('AccountSecurity.reasonPrivacy', 'Privacy concerns') },
    { id: 'other', label: t('AccountSecurity.reasonOther', 'Other') },
  ];

  const wipeDataReasons = [
    { id: 'fresh', label: t('AccountSecurity.reasonStartFresh', 'I want to start fresh') },
    { id: 'messed_up', label: t('AccountSecurity.reasonMessedUp', 'I messed up my tracking') },
    { id: 'testing', label: t('AccountSecurity.reasonTesting', 'I am just testing') },
    { id: 'other', label: t('AccountSecurity.reasonOther', 'Other') },
  ];

  const currentReasons = deleteType === 'account' ? deleteAccountReasons : wipeDataReasons;

  const handleSendResetEmail = async () => {
    if (user && user.email) {
      try {
        await auth().sendPasswordResetEmail(user.email);
        setResetAlertVisible(true);
      } catch (error) {
        Logger.error('Password reset error', error);
      }
    }
  };

  const handleStartDelete = (type: 'data_only' | 'account') => {
    setDeleteType(type);
    setDeleteStep(1);
    setDeleteReason('');
    setOtherReason('');
    setDeleteModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    try {
      if (!user) return;
      setIsDeleting(true);

      // 1. Save feedback to Firestore before deleting user
      try {
        await firestore().collection('deleted_accounts_feedback').add({
          uid: user.uid,
          type: deleteType,
          reason: deleteReason,
          details: otherReason,
          deletedAt: firestore.FieldValue.serverTimestamp(),
        });
      } catch (e) {
        Logger.warn('Failed to save deletion feedback', e);
      }

      // 2. Wipe Cloud Data
      await wipeAllCloudData(user.uid);

      if (deleteType === 'account') {
        // 3. Delete Firebase Auth user FIRST (throws if session old)
        await user.delete();
      } else {
        // Just log out for data_only
        await auth().signOut();
      }

      // 4. Wipe local WatermelonDB data ONLY if Auth deletion/logout succeeded
      await database.write(async () => {
        await database.unsafeResetDatabase();
      });

      setDeleteModalVisible(false);
      setDeleteSuccessAlert(true);
    } catch (error: any) {
      Logger.error('Account deletion error', error);
      setDeleteModalVisible(false);
      
      if (error.code === 'auth/requires-recent-login') {
        setDeleteErrorAlert(true);
      } else {
        Alert.alert('Error', error.message || 'Failed to delete account.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogoutAfterError = async () => {
    setDeleteErrorAlert(false);
    await auth().signOut();
    navigation.reset({ index: 0, routes: [{ name: ScreenNames.WelcomeScreen }] });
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
          {t('AccountSecurity.title', 'Account & Security')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Current Account Info */}
        {user && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
              {t('AccountSecurity.accountInfo', 'Current Account').toUpperCase()}
            </Text>
            
            <View style={[styles.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
              <View style={[styles.cardInfo, { marginBottom: 0 }]}>
                <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                  <UserCircle size={wp('5%')} color={C.primary} />
                </View>
                <View style={styles.cardTextContainer}>
                  <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]} numberOfLines={1}>
                    {user.email || t('AccountSecurity.noEmail', 'No Email')}
                  </Text>
                  <Text style={[styles.cardDesc, { color: C.primary, fontFamily: theme.fonts?.medium, marginTop: 2 }]}>
                    {t('AccountSecurity.signedInVia', 'Signed in via')} {primaryProvider}
                  </Text>
                  <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.regular, fontSize: wp('3%'), marginTop: hp('0.5%') }]}>
                    ID: {user.uid}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Change Password (Only if Email/Password login) */}
        {isPasswordProvider && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
              {t('AccountSecurity.changePassword', 'Change Password').toUpperCase()}
            </Text>
            
            <View style={[styles.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
              <View style={styles.cardInfo}>
                <View style={[styles.iconCircle, { backgroundColor: C.primary + '15' }]}>
                  <Lock size={wp('5%')} color={C.primary} />
                </View>
                <View style={styles.cardTextContainer}>
                  <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('AccountSecurity.changePassword', 'Change Password')}</Text>
                  <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('AccountSecurity.changePasswordDesc', 'Send a secure password reset link to your email.')}</Text>
                </View>
              </View>
              
              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: C.primary }]}
                onPress={handleSendResetEmail}
              >
                <Mail size={wp('4%')} color="#FFF" style={{ marginRight: wp('2%') }} />
                <Text style={[styles.actionBtnText, { fontFamily: theme.fonts?.bold }]}>
                  {t('AccountSecurity.sendResetLink', 'Send Reset Link')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Delete Data Only */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: '#F97316', fontFamily: theme.fonts?.bold }]}>
            {t('AccountSecurity.deleteDataOnly', 'Wipe All Data').toUpperCase()}
          </Text>

          <View style={[styles.card, { backgroundColor: C.card, borderColor: '#F9731630', borderWidth: 1 }]}>
            <View style={styles.cardInfo}>
              <View style={[styles.iconCircle, { backgroundColor: '#F9731615' }]}>
                <Trash2 size={wp('5%')} color="#F97316" />
              </View>
              <View style={styles.cardTextContainer}>
                <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('AccountSecurity.deleteDataOnly', 'Wipe All Data')}</Text>
                <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('AccountSecurity.deleteDataOnlyDesc', 'Delete your tracked data but keep your account.')}</Text>
              </View>
            </View>

            <TouchableOpacity 
              style={[styles.actionBtn, { backgroundColor: '#F97316' }]}
              onPress={() => handleStartDelete('data_only')}
            >
              <Trash2 size={wp('4%')} color="#FFF" style={{ marginRight: wp('2%') }} />
              <Text style={[styles.actionBtnText, { fontFamily: theme.fonts?.bold }]}>
                {t('AccountSecurity.deleteDataBtn', 'Wipe My Data')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Delete Account */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: '#EF4444', fontFamily: theme.fonts?.bold }]}>
            {t('AccountSecurity.deleteAccount', 'Delete Account').toUpperCase()}
          </Text>

          <View style={[styles.card, { backgroundColor: C.card, borderColor: '#EF444430', borderWidth: 1 }]}>
            <View style={styles.cardInfo}>
              <View style={[styles.iconCircle, { backgroundColor: '#EF444415' }]}>
                <Trash2 size={wp('5%')} color="#EF4444" />
              </View>
              <View style={styles.cardTextContainer}>
                <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('AccountSecurity.deleteAccount', 'Delete Account')}</Text>
                <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('AccountSecurity.deleteAccountDesc', 'Permanently remove your account and all data.')}</Text>
              </View>
            </View>

            <TouchableOpacity 
              style={[styles.actionBtn, { backgroundColor: '#EF4444' }]}
              onPress={() => handleStartDelete('account')}
            >
              <Trash2 size={wp('4%')} color="#FFF" style={{ marginRight: wp('2%') }} />
              <Text style={[styles.actionBtnText, { fontFamily: theme.fonts?.bold }]}>
                {t('AccountSecurity.deleteBtn', 'Delete My Account')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>

      {/* Delete Modal */}
      <Modal visible={deleteModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: C.background, paddingBottom: insets.bottom + hp('2%') }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                {deleteStep === 1 
                  ? (deleteType === 'account' 
                      ? t('AccountSecurity.deleteReasonTitle', 'Why are you leaving?') 
                      : t('AccountSecurity.wipeReasonTitle', 'Why are you wiping your data?'))
                  : (deleteType === 'account'
                      ? t('AccountSecurity.warningTitle', 'Delete Account Permanently?')
                      : t('AccountSecurity.warningTitleData', 'Wipe Data Permanently?'))}
              </Text>
              <TouchableOpacity onPress={() => setDeleteModalVisible(false)} style={styles.closeBtn}>
                <X size={wp('6%')} color={C.subText} />
              </TouchableOpacity>
            </View>

            {deleteStep === 1 ? (
              <ScrollView style={styles.reasonList}>
                {currentReasons.map((r) => (
                  <TouchableOpacity 
                    key={r.id} 
                    style={[styles.reasonItem, { borderColor: C.inputBorder }]}
                    onPress={() => setDeleteReason(r.id)}
                  >
                    <View style={[styles.radioOuter, { borderColor: deleteReason === r.id ? C.primary : C.subText }]}>
                      {deleteReason === r.id && <View style={[styles.radioInner, { backgroundColor: C.primary }]} />}
                    </View>
                    <Text style={[styles.reasonText, { color: C.text, fontFamily: theme.fonts?.medium }]}>{r.label}</Text>
                  </TouchableOpacity>
                ))}

                {deleteReason === 'other' && (
                  <TextInput
                    style={[styles.otherInput, { backgroundColor: C.card, color: C.text, borderColor: C.inputBorder, fontFamily: theme.fonts?.medium }]}
                    placeholder={t('AccountSecurity.otherReasonPlaceholder', 'Please tell us why...')}
                    placeholderTextColor={C.subText}
                    value={otherReason}
                    onChangeText={setOtherReason}
                    multiline
                  />
                )}

                <TouchableOpacity 
                  style={[styles.primaryBtn, { backgroundColor: C.primary, opacity: deleteReason ? 1 : 0.5, marginTop: hp('3%') }]}
                  disabled={!deleteReason}
                  onPress={() => setDeleteStep(2)}
                >
                  <Text style={[styles.primaryBtnText, { fontFamily: theme.fonts?.bold }]}>{t('AccountSecurity.continue', 'Continue')}</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : (
              <View style={styles.warningContainer}>
                <View style={[styles.warningIconCircle, { backgroundColor: deleteType === 'account' ? '#EF444415' : '#F9731615' }]}>
                  <AlertTriangle size={wp('10%')} color={deleteType === 'account' ? "#EF4444" : "#F97316"} />
                </View>
                <Text style={[styles.warningText, { color: C.text, fontFamily: theme.fonts?.medium }]}>
                  {deleteType === 'account'
                    ? t('AccountSecurity.warningMsg', 'WARNING: This action cannot be undone. All your tracked data, history, and settings will be permanently erased and your account will be deleted.')
                    : t('AccountSecurity.warningDataOnlyMsg', 'WARNING: This action cannot be undone. All your tracked data, history, and settings will be permanently erased. You will be logged out and start completely fresh next time.')}
                </Text>
                
                <TouchableOpacity 
                  style={[styles.primaryBtn, { backgroundColor: deleteType === 'account' ? '#EF4444' : '#F97316', marginTop: hp('4%'), opacity: isDeleting ? 0.7 : 1 }]}
                  onPress={handleConfirmDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={[styles.primaryBtnText, { fontFamily: theme.fonts?.bold }]}>
                      {deleteType === 'account' 
                        ? t('AccountSecurity.confirmDelete', 'I understand, delete everything')
                        : t('AccountSecurity.confirmDeleteData', 'I understand, wipe all my data')}
                    </Text>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.secondaryBtn]}
                  onPress={() => setDeleteModalVisible(false)}
                >
                  <Text style={[styles.secondaryBtnText, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('AccountSecurity.cancel', 'Cancel')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Password Reset Alert */}
      <AppAlert
        visible={resetAlertVisible}
        title={t('AccountSecurity.resetLinkSent', 'Reset Link Sent')}
        message={t('AccountSecurity.resetLinkSentMsg', 'Check your email for the password reset link.')}
        variant="success"
        icon="success"
        actions={[{ label: t('personalDetails.ok', 'OK'), onPress: () => setResetAlertVisible(false), type: 'primary' }]}
        onClose={() => setResetAlertVisible(false)}
      />

      {/* Delete/Wipe Success Alert */}
      <AppAlert
        visible={deleteSuccessAlert}
        title={t('AccountSecurity.actionSuccess', 'Success')}
        message={
          deleteType === 'account' 
            ? t('AccountSecurity.deleteSuccessMsg', 'Your account and data have been completely removed.')
            : t('AccountSecurity.wipeSuccessMsg', 'Your data has been completely wiped. You have been logged out.')
        }
        variant="success"
        icon="success"
        actions={[{ 
          label: t('personalDetails.ok', 'OK'), 
          onPress: () => {
            setDeleteSuccessAlert(false);
            navigation.reset({ index: 0, routes: [{ name: ScreenNames.WelcomeScreen }] });
          }, 
          type: 'primary' 
        }]}
        onClose={() => {}}
      />

      {/* Delete Requires Recent Login Alert */}
      <AppAlert
        visible={deleteErrorAlert}
        title={t('AccountSecurity.deleteError', 'Action Required')}
        message={t('AccountSecurity.deleteErrorMsg', 'For security reasons, please log out and log back in before deleting your account.')}
        variant="warning"
        icon="warning"
        actions={[
          { label: t('AccountSecurity.cancel', 'Cancel'), onPress: () => setDeleteErrorAlert(false), type: 'secondary' },
          { label: t('Profile.logout', 'Log Out'), onPress: handleLogoutAfterError, type: 'primary' }
        ]}
        onClose={() => setDeleteErrorAlert(false)}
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
  scrollContent: { paddingHorizontal: wp('5%'), paddingBottom: hp('4%'), paddingTop: hp('1%') },
  section: { marginBottom: hp('4%') },
  sectionTitle: { fontSize: wp('3.2%'), letterSpacing: 1, marginBottom: hp('1.5%'), marginLeft: wp('1%') },
  card: {
    borderRadius: wp('4%'), padding: wp('4%'), borderWidth: 1,
  },
  cardInfo: { flexDirection: 'row', alignItems: 'center', marginBottom: hp('2%') },
  iconCircle: {
    width: wp('12%'), height: wp('12%'), borderRadius: wp('6%'),
    alignItems: 'center', justifyContent: 'center', marginRight: wp('4%'),
  },
  cardTextContainer: { flex: 1 },
  cardTitle: { fontSize: wp('4.5%') },
  cardDesc: { fontSize: wp('3.5%'), marginTop: hp('0.5%'), lineHeight: wp('5%') },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: hp('1.5%'), borderRadius: wp('3%'),
  },
  actionBtnText: { color: '#FFF', fontSize: wp('4%') },
  
  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: wp('6%'), borderTopRightRadius: wp('6%'), minHeight: hp('50%'), paddingHorizontal: wp('5%') },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: hp('2.5%'), borderBottomWidth: 1, borderBottomColor: '#333' },
  modalTitle: { fontSize: wp('5%') },
  closeBtn: { padding: wp('2%') },
  reasonList: { paddingVertical: hp('2%') },
  reasonItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: hp('2%'), borderBottomWidth: 1 },
  radioOuter: { width: wp('6%'), height: wp('6%'), borderRadius: wp('3%'), borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginRight: wp('3%') },
  radioInner: { width: wp('3%'), height: wp('3%'), borderRadius: wp('1.5%') },
  reasonText: { fontSize: wp('4%') },
  otherInput: { marginTop: hp('2%'), borderRadius: wp('3%'), padding: wp('3%'), minHeight: hp('10%'), borderWidth: 1, textAlignVertical: 'top' },
  primaryBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: hp('1.8%'), borderRadius: wp('3%') },
  primaryBtnText: { color: '#FFF', fontSize: wp('4.5%') },
  secondaryBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: hp('1.8%'), marginTop: hp('1%') },
  secondaryBtnText: { fontSize: wp('4.5%') },
  warningContainer: { alignItems: 'center', paddingVertical: hp('4%') },
  warningIconCircle: { width: wp('20%'), height: wp('20%'), borderRadius: wp('10%'), alignItems: 'center', justifyContent: 'center', marginBottom: hp('3%') },
  warningText: { fontSize: wp('4.2%'), textAlign: 'center', lineHeight: wp('6%'), paddingHorizontal: wp('2%') },
});

export default AccountSecurityScreen;
