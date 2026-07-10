import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Download, Upload, Database, CheckCircle2 } from 'lucide-react-native';
import auth from '@react-native-firebase/auth';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { DataExportService } from '../services/DataExportService';
import AppAlert, { AlertVariant } from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';
import { syncWithFirebase, checkCloudBackup, restoreCloudBackup } from '../../../../database/FirebaseSyncAdapter';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Cloud, CloudSync, History } from 'lucide-react-native';

const DataAnalyticsScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const C = theme.colors;

  const user = auth().currentUser;
  const ORANGE_ACCENT = '#FF7A00';

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    variant: 'error' as AlertVariant,
    actions: [] as any[],
  });

  const [isCloudSyncEnabled, setIsCloudSyncEnabled] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedStr, setLastSyncedStr] = useState('Never');

  React.useEffect(() => {
    loadSyncState();
  }, []);

  const loadSyncState = async () => {
    const enabled = await AsyncStorage.getItem('@cloud_sync_enabled');
    setIsCloudSyncEnabled(enabled === 'true');
    const lastSync = await AsyncStorage.getItem('@cloud_sync_last_time');
    if (lastSync) {
      const date = new Date(parseInt(lastSync, 10));
      setLastSyncedStr(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  };

  const showAlert = (title: string, message: string, variant: AlertVariant, customActions?: any[]) => {
    setAlertConfig({ 
      title, 
      message, 
      variant,
      actions: customActions || [
        {
          label: t('personalDetails.ok', 'OK'),
          onPress: () => setAlertVisible(false),
          type: variant === 'error' ? 'danger' : 'primary',
        }
      ]
    });
    setAlertVisible(true);
  };

  const handleExportData = async () => {
    if (!user) return;
    setIsExporting(true);
    try {
      await DataExportService.exportData(user.uid);
      // The native share sheet handles the success feedback visually, 
      // but we can also show a toast or alert if needed.
    } catch (error: any) {
      showAlert(t('personalDetails.error', 'Error'), error.message, 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportData = async () => {
    if (!user) return;
    setIsImporting(true);
    try {
      const recordsImported = await DataExportService.importData(user.uid);
      if (recordsImported > 0) {
        showAlert(
          t('DataAnalytics.importSuccess', 'Import Successful'),
          `${recordsImported} records were successfully restored to your account.`,
          'success'
        );
      }
    } catch (error: any) {
      showAlert(t('personalDetails.error', 'Error'), error.message, 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const toggleCloudSync = async () => {
    SubscriptionHelper.requirePro(
      async () => {
        const newValue = !isCloudSyncEnabled;
        setIsCloudSyncEnabled(newValue);
        await AsyncStorage.setItem('@cloud_sync_enabled', newValue.toString());
        
        if (newValue) {
          handleManualSync();
        }
      },
      () => {
        navigation.navigate('BillingSubscriptionsScreen');
      }
    );
  };

  const handleManualSync = async () => {
    SubscriptionHelper.requirePro(
      async () => {
        if (!user) return;
        setIsSyncing(true);
        try {
          await syncWithFirebase(true);
          const lastSync = await AsyncStorage.getItem('@cloud_sync_last_time');
          if (lastSync) {
            setLastSyncedStr(new Date(parseInt(lastSync, 10)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
          }
        } catch (error: any) {
          showAlert(t('DataAnalytics.syncFailed', 'Sync Failed'), t('DataAnalytics.syncFailedDesc', 'Failed to sync with cloud. We will try again automatically later.'), 'error');
        } finally {
          setIsSyncing(false);
        }
      },
      () => navigation.navigate('BillingSubscriptionsScreen')
    );
  };

  const handleRestore = async () => {
    SubscriptionHelper.requirePro(
      async () => {
        setIsSyncing(true);
        try {
          const hasBackup = await checkCloudBackup();
          if (!hasBackup) {
            showAlert('No Backup Found', 'We could not find any saved data in the cloud.', 'info');
            return;
          }

          showAlert('Restore Cloud Backup?', 'This will REPLACE your current local meals with the backup from the cloud.', 'warning', [
            { label: 'Cancel', onPress: () => setAlertVisible(false), type: 'ghost' },
            { 
              label: 'Replace', 
              type: 'danger', 
              onPress: async () => {
                setAlertVisible(false);
                try {
                  await restoreCloudBackup();
                  showAlert('Restore Complete', 'Your data was successfully restored.', 'success');
                } catch (e: any) {
                  showAlert('Error', e.message, 'error');
                }
              }
            }
          ]);
        } finally {
          setIsSyncing(false);
        }
      },
      () => navigation.navigate('BillingSubscriptionsScreen')
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <StatusBar barStyle={theme.colors.background === '#030712' ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + hp('2%') }]}>
        <TouchableOpacity
          style={[styles.floatingBackButton, { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.05)' }]}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft color={C.text} size={wp('6%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('Profile.dataAnalytics', 'Data & Analytics')}
        </Text>
        <View style={{ width: wp('11%') }} /> 
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO */}
        <View style={styles.heroSection}>
          <View style={[styles.heroIconCircle, { backgroundColor: `${ORANGE_ACCENT}15` }]}>
            <Database color={ORANGE_ACCENT} size={wp('8%')} />
          </View>
          <Text style={[styles.heroTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
            Your Data, Your Control
          </Text>
          <Text style={[styles.heroSubtitle, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
            Securely backup your progress or restore it from a previous file.
          </Text>
        </View>

        {/* CLOUD SYNC (PRO) */}
        <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          PRO CLOUD SYNC
        </Text>
        <View style={[styles.proCard, { backgroundColor: 'rgba(168, 85, 247, 0.05)', borderColor: 'rgba(168, 85, 247, 0.2)' }]}>
          <View style={styles.syncRow}>
            <View style={[styles.iconBox, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
              <Cloud color="#A855F7" size={wp('6%')} />
            </View>
            <View style={styles.cardContent}>
              <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Auto Cloud Sync</Text>
              <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.regular }]}>Safely backup your data to the cloud.</Text>
            </View>
            <TouchableOpacity 
              style={[styles.toggleBtn, isCloudSyncEnabled && styles.toggleBtnActive]}
              onPress={toggleCloudSync}
            >
              <View style={[styles.toggleThumb, isCloudSyncEnabled && styles.toggleThumbActive]} />
            </TouchableOpacity>
          </View>

          {isCloudSyncEnabled && (
            <View style={styles.syncActions}>
              <Text style={[styles.lastSyncText, { color: C.subText }]}>Last synced: {lastSyncedStr}</Text>
              
              <View style={{ flexDirection: 'row', gap: wp('2%') }}>
                <TouchableOpacity 
                  style={[styles.smallBtn, { backgroundColor: 'rgba(168, 85, 247, 0.1)' }]} 
                  onPress={handleManualSync}
                  disabled={isSyncing}
                >
                  {isSyncing ? <ActivityIndicator size="small" color="#A855F7" /> : <CloudSync color="#A855F7" size={wp('4%')} />}
                  <Text style={[styles.smallBtnText, { color: '#A855F7' }]}>Sync Now</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.smallBtn, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]} 
                  onPress={handleRestore}
                  disabled={isSyncing}
                >
                  <History color="#EF4444" size={wp('4%')} />
                  <Text style={[styles.smallBtnText, { color: '#EF4444' }]}>Restore</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          MANUAL BACKUPS
        </Text>

        {/* Action Cards */}
        <View style={styles.actionsContainer}>
          {/* Export Card */}
          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.05)' }]}
            onPress={handleExportData}
            disabled={isExporting || isImporting}
          >
            <View style={[styles.iconBox, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
              <Download color="#3B82F6" size={wp('6%')} />
            </View>
            <View style={styles.cardContent}>
              <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                {t('DataAnalytics.exportTitle', 'Export Data')}
              </Text>
              <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
                {t('DataAnalytics.exportDesc', 'Download a complete JSON backup of your tracked meals, water, weight, and history.')}
              </Text>
            </View>
            {isExporting && <ActivityIndicator color="#3B82F6" />}
          </TouchableOpacity>

          {/* Import Card */}
          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.05)' }]}
            onPress={handleImportData}
            disabled={isExporting || isImporting}
          >
            <View style={[styles.iconBox, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
              <Upload color="#22C55E" size={wp('6%')} />
            </View>
            <View style={styles.cardContent}>
              <Text style={[styles.cardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                {t('DataAnalytics.importTitle', 'Import Data')}
              </Text>
              <Text style={[styles.cardDesc, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
                {t('DataAnalytics.importDesc', 'Restore your database from a previously exported CalTrack JSON backup file.')}
              </Text>
            </View>
            {isImporting && <ActivityIndicator color="#22C55E" />}
          </TouchableOpacity>
        </View>

        {/* Security Note */}
        <View style={styles.noteContainer}>
          <CheckCircle2 color={ORANGE_ACCENT} size={wp('4.5%')} style={styles.noteIcon} />
          <Text style={[styles.noteText, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
            {t('DataAnalytics.privacyNote', 'Your backups are encrypted locally and only you have access to them. CalTrack does not store your backup files.')}
          </Text>
        </View>

      </KeyboardAwareScrollView>

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        cancelable={true}
        actions={alertConfig.actions}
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
    zIndex: 10,
  },
  floatingBackButton: {
    width: wp('11%'),
    height: wp('11%'),
    borderRadius: wp('5.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTitle: {
    fontSize: wp('4.5%'),
  },
  scrollContent: {
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('10%'),
    paddingTop: hp('2%'),
  },

  heroSection: {
    alignItems: 'center',
    marginBottom: hp('5%'),
    marginTop: hp('2%'),
  },
  heroIconCircle: {
    width: wp('16%'),
    height: wp('16%'),
    borderRadius: wp('8%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('2%'),
  },
  heroTitle: {
    fontSize: wp('6%'),
    marginBottom: hp('1%'),
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: wp('3.8%'),
    textAlign: 'center',
    paddingHorizontal: wp('5%'),
    lineHeight: wp('5.5%'),
  },

  actionsContainer: {
    gap: hp('2%'),
    marginBottom: hp('4%'),
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  iconBox: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: wp('4.2%'),
    marginBottom: hp('0.5%'),
  },
  cardDesc: {
    fontSize: wp('3.2%'),
    lineHeight: wp('4.5%'),
  },

  noteContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,122,0,0.05)',
    padding: wp('4%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    borderColor: 'rgba(255,122,0,0.1)',
  },
  noteIcon: {
    marginRight: wp('3%'),
    marginTop: hp('0.2%'),
  },
  noteText: {
    flex: 1,
    fontSize: wp('3.3%'),
    lineHeight: wp('4.8%'),
  },
  sectionTitle: {
    fontSize: wp('3.2%'),
    letterSpacing: 1,
    marginBottom: hp('1.5%'),
    marginTop: hp('1%'),
  },
  proCard: {
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
    marginBottom: hp('4%'),
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleBtn: {
    width: wp('12%'),
    height: hp('3%'),
    borderRadius: hp('1.5%'),
    backgroundColor: '#374151',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleBtnActive: {
    backgroundColor: '#A855F7',
  },
  toggleThumb: {
    width: hp('2.5%'),
    height: hp('2.5%'),
    borderRadius: hp('1.25%'),
    backgroundColor: 'white',
  },
  toggleThumbActive: {
    transform: [{ translateX: wp('12%') - hp('2.5%') - 4 }],
  },
  syncActions: {
    marginTop: hp('2%'),
    paddingTop: hp('2%'),
    borderTopWidth: 1,
    borderTopColor: 'rgba(168, 85, 247, 0.1)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastSyncText: {
    fontSize: wp('3%'),
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('1%'),
    borderRadius: wp('2%'),
    gap: wp('1.5%'),
  },
  smallBtnText: {
    fontSize: wp('3.2%'),
    fontWeight: 'bold',
  },
});

export default DataAnalyticsScreen;
