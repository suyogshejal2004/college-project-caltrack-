import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Switch, TextInput, Modal, KeyboardAvoidingView, Platform, Alert, Pressable, Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, BellRing, Droplets, Clock, Volume2, Vibrate, CheckCircle2, RotateCcw, Target, Music, ShieldAlert, MonitorSmartphone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import Sound from 'react-native-sound';
import DatePicker from 'react-native-date-picker';
import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { useAppTheme } from '../../../../theme/ThemeContext';
import AppAlert from '../../../../components/AppAlert';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import { getWaterGoal, setWaterGoal } from '../../tracker/services/trackerService';
import { useWaterSettingsStore, CupUnit, RepeatMode, ReminderMode, Ringtone } from '../../tracker/store/useWaterSettingsStore';
import { formatWaterUnit, getUnitLabel } from '../../../../utils/waterUnitConverter';
import { BatteryOptimizationService } from '../../../../services/BatteryOptimizationService';
import { sendFullScreenReminder, checkFullScreenPermission } from '../../tracker/services/waterNotificationService';
Sound.setCategory('Playback');
const WaterSettingsScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const C = theme.colors;

  const store = useWaterSettingsStore();

  const [goalMl, setGoalMl] = useState(2500);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [tempGoal, setTempGoal] = useState('');

  const [intervalModalVisible, setIntervalModalVisible] = useState(false);
  const [tempInterval, setTempInterval] = useState('');

  const [staticTimesModalVisible, setStaticTimesModalVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [tempTimes, setTempTimes] = useState<string[]>([]);

  const [ringtoneModalVisible, setRingtoneModalVisible] = useState(false);

  const [customTextModalVisible, setCustomTextModalVisible] = useState(false);
  const [tempCustomTitle, setTempCustomTitle] = useState('');
  const [tempCustomMessage, setTempCustomMessage] = useState('');

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ title: '', message: '', icon: 'warning' as any, variant: 'warning' as any });

  // Battery tip card visibility
  const [showBatteryTip, setShowBatteryTip] = useState(false);
  // Full-screen reminders toggle (Pro)
  const [fullScreenEnabled, setFullScreenEnabled] = useState(false);

  // Load battery tip visibility on mount
  useEffect(() => {
    BatteryOptimizationService.shouldShowTip().then(setShowBatteryTip);
  }, []);

  const showAlert = (title: string, message: string, variant: 'warning' | 'info' | 'error' | 'success' = 'warning') => {
    setAlertConfig({ title, message, icon: variant, variant });
    setAlertVisible(true);
  };

  const RINGTONES: { id: Ringtone, label: string }[] = [
    { id: 'default', label: 'Default' },
    { id: 'waterdrop', label: 'Water Drop' },
    { id: 'waterdrop2', label: 'Water Drop 2' },
    { id: 'waterdrop3', label: 'Water Drop 3' },
    { id: 'waterdroppop', label: 'Water Drop Pop' },
  ];

  const playSoundPreview = (soundName: string) => {
    if (soundName === 'default') return;
    try {
      // Graceful require so it won't crash if library isn't installed yet
       Sound.setCategory('Playback');
      const sound = new Sound(`${soundName}.mp3`, Sound.MAIN_BUNDLE, (error: any) => {
        if (error) {
          console.log('failed to load the sound', error);
          return;
        }
        sound.play((success: boolean) => {
          sound.release();
        });
      });
    } catch (err) {
      console.log('react-native-sound not installed yet, please npm install react-native-sound');
    }
  };

  useEffect(() => {
    const fetchGoal = async () => {
      const g = await getWaterGoal();
      setGoalMl(g);
    };
    fetchGoal();
  }, []);

  const handleToggleReminders = async (val: boolean) => {
    if (val) {
      const settings = await notifee.requestPermission();
      if (settings.authorizationStatus < AuthorizationStatus.AUTHORIZED) {
        showAlert(
          t('WaterTracker.permissionRequired', 'Permission Required'), 
          t('WaterTracker.permissionMsg', 'Please enable notification permissions to get reminders.'), 
          'error'
        );
        store.setRemindersEnabled(false);
        return;
      }
    }
    store.setRemindersEnabled(val);
  };

  const handleSaveGoal = async () => {
    const parsed = parseInt(tempGoal, 10);
    if (!isNaN(parsed) && parsed > 0) {
      await setWaterGoal(parsed);
      setGoalMl(parsed);
    }
    setGoalModalVisible(false);
  };

  const renderSectionHeader = (title: string) => (
    <Text style={[styles.sectionHeader, { color: C.subText, fontFamily: theme.fonts?.bold }]}>
      {title.toUpperCase()}
    </Text>
  );

  const renderRow = ({
    icon, title, subtitle, rightElement, onPress, noBorder
  }: any) => (
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: C.border || C.inputBorder, borderBottomWidth: noBorder ? 0 : 1 }]}
    >
      <View style={styles.rowLeft}>
        <View style={[styles.iconWrap, { backgroundColor: C.primary + '15' }]}>
          {icon}
        </View>
        <View style={styles.rowTextWrap}>
          <Text style={[styles.rowTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>{title}</Text>
          {!!subtitle && <Text style={[styles.rowSubtitle, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{subtitle}</Text>}
        </View>
      </View>
      <View style={styles.rowRight}>
        {rightElement}
      </View>
    </TouchableOpacity>
  );

  const renderSegment = (options: { label: string, value: string }[], currentValue: string, onChange: (v: any) => void) => (
    <View style={[styles.segmentContainer, { backgroundColor: C.inputBackground, borderColor: C.inputBorder }]}>
      {options.map((opt) => {
        const isSelected = opt.value === currentValue;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.segmentBtn, isSelected && { backgroundColor: C.primary }]}
            onPress={() => onChange(opt.value)}
          >
            <Text style={[styles.segmentText, { color: isSelected ? '#fff' : C.text, fontFamily: isSelected ? theme.fonts?.bold : theme.fonts?.medium }]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          <ChevronLeft size={wp('6%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.settingsTitle')}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        
        {/* GENERAL */}
        {renderSectionHeader(t('WaterTracker.general'))}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          {renderRow({
            icon: <Target size={wp('5%')} color={C.primary} />,
            title: t('WaterTracker.dailyGoal'),
            subtitle: formatWaterUnit(goalMl, store.cupUnit),
            onPress: () => { setTempGoal(goalMl.toString()); setGoalModalVisible(true); },
            rightElement: <Text style={{ color: C.primary, fontFamily: theme.fonts?.bold }}>{t('WaterTracker.edit')}</Text>,
          })}
          {renderRow({
            icon: <Droplets size={wp('5%')} color={C.primary} />,
            title: t('WaterTracker.cupUnits'),
            noBorder: true,
            rightElement: renderSegment(
              [
                { label: 'mL', value: 'ml' }, 
                { label: 'L', value: 'liter' },
                { label: 'US oz', value: 'us_oz' },
                { label: 'UK oz', value: 'uk_oz' }
              ],
              store.cupUnit,
              store.setCupUnit
            )
          })}
        </View>

        {/* REMINDERS */}
        {renderSectionHeader(t('WaterTracker.drinkReminders'))}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          {renderRow({
            icon: <BellRing size={wp('5%')} color={C.primary} />,
            title: t('WaterTracker.enableReminders'),
            rightElement: <Switch value={store.remindersEnabled} onValueChange={handleToggleReminders} trackColor={{ true: C.primary }} />
          })}

          {store.remindersEnabled && (
            <>
              {renderRow({
                icon: <RotateCcw size={wp('5%')} color={C.primary} />,
                title: t('WaterTracker.repeat'),
                rightElement: renderSegment(
                  [{ label: t('WaterTracker.everyday'), value: 'everyday' }, { label: t('WaterTracker.weekdays'), value: 'weekdays' }],
                  store.repeatMode,
                  store.setRepeatMode
                )
              })}
              {renderRow({
                icon: <Clock size={wp('5%')} color={C.primary} />,
                title: t('WaterTracker.reminderMode'),
                rightElement: renderSegment(
                  [{ label: t('WaterTracker.interval'), value: 'interval' }, { label: t('WaterTracker.static'), value: 'static' }],
                  store.reminderMode,
                  (val) => {
                    if (val === 'interval') {
                      SubscriptionHelper.requirePro(
                        () => store.setReminderMode(val), 
                        () => showAlert(t('Premium.required', 'Premium Required'), t('Premium.intervalMsg', 'Interval reminders are a Pro feature!'), 'warning')
                      );
                    } else {
                      store.setReminderMode(val);
                    }
                  }
                )
              })}
              
              {store.reminderMode === 'interval' ? (
                renderRow({
                  icon: <Clock size={wp('5%')} color={C.primary} />,
                  title: t('WaterTracker.intervalDuration'),
                  subtitle: t('WaterTracker.everyXMinutes', { minutes: store.intervalMinutes }),
                  rightElement: <Text style={{ color: C.primary, fontFamily: theme.fonts?.bold }}>{t('WaterTracker.edit')}</Text>,
                  onPress: () => { setTempInterval(store.intervalMinutes.toString()); setIntervalModalVisible(true); }
                })
              ) : (
                renderRow({
                  icon: <Clock size={wp('5%')} color={C.primary} />,
                  title: t('WaterTracker.scheduledTimes'),
                  subtitle: t('WaterTracker.xTimesSet', { count: store.staticTimes.length }),
                  rightElement: <Text style={{ color: C.primary, fontFamily: theme.fonts?.bold }}>{t('WaterTracker.edit')}</Text>,
                  onPress: () => { setTempTimes([...store.staticTimes]); setStaticTimesModalVisible(true); }
                })
              )}
            </>
          )}

          {renderRow({
            icon: <CheckCircle2 size={wp('5%')} color={C.primary} />,
            title: t('WaterTracker.stopWhen100'),
            subtitle: t('WaterTracker.noRemindersAfterGoal'),
            noBorder: true,
            rightElement: <Switch value={store.stopWhenGoalReached} onValueChange={store.setStopWhenGoalReached} trackColor={{ true: C.primary }} />
          })}
        </View>

        {/* SOUND & VIBRATION */}
        {renderSectionHeader(t('WaterTracker.alertStyle'))}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          {renderRow({
            icon: <Volume2 size={wp('5%')} color={C.primary} />,
            title: t('WaterTracker.ringtone'),
            subtitle: store.ringtone === 'waterdroppop' 
              ? 'WATER DROP POP' 
              : store.ringtone.replace('waterdrop', 'WATER DROP ').toUpperCase(),
            rightElement: <Text style={{ color: C.primary, fontFamily: theme.fonts?.bold }}>{t('WaterTracker.change')}</Text>,
            onPress: () => {
              SubscriptionHelper.requirePro(
                () => setRingtoneModalVisible(true), 
                () => showAlert(t('Premium.required', 'Premium Required'), t('Premium.ringtoneMsg', 'Custom ringtones are a Pro feature!'), 'warning')
              );
            }
          })}
          {renderRow({
            icon: <Vibrate size={wp('5%')} color={C.primary} />,
            title: t('WaterTracker.vibration'),
            noBorder: true,
            rightElement: <Switch value={store.vibrate} onValueChange={store.setVibrate} trackColor={{ true: C.primary }} />
          })}
        </View>

        {/* CUSTOM NOTIFICATION */}
        {renderSectionHeader(t('WaterTracker.customNotification', 'CUSTOM NOTIFICATION'))}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          {renderRow({
            icon: <Music size={wp('5%')} color={C.primary} />, // Using Music or we can use another icon
            title: t('WaterTracker.customText', 'Custom Text'),
            subtitle: store.customTitle ? `${store.customTitle} - ${store.customMessage}` : t('WaterTracker.defaultMsg', 'Default Message'),
            noBorder: true,
            rightElement: <Text style={{ color: C.primary, fontFamily: theme.fonts?.bold }}>{t('WaterTracker.edit')}</Text>,
            onPress: () => {
              SubscriptionHelper.requirePro(() => {
                setTempCustomTitle(store.customTitle);
                setTempCustomMessage(store.customMessage);
                setCustomTextModalVisible(true);
              }, () => showAlert(t('Premium.required', 'Premium Required'), t('Premium.customTextMsg', 'Custom notifications are a Pro feature!'), 'warning'));
            }
          })}
        </View>

        {/* NOTIFICATION RELIABILITY */}
        {showBatteryTip && (
          <>
            {renderSectionHeader('NOTIFICATION RELIABILITY')}
            <View style={[styles.tipCard, { backgroundColor: '#F59E0B12', borderColor: '#F59E0B40' }]}>
              <View style={styles.tipHeader}>
                <View style={[styles.tipIconWrap, { backgroundColor: '#F59E0B20' }]}>
                  <ShieldAlert size={wp('5%')} color="#F59E0B" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tipTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
                    Missing reminders?
                  </Text>
                  <Text style={[styles.tipBody, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
                    Some Android devices limit background apps. To ensure reminders always arrive, set CalTrack to{' '}
                    <Text style={{ color: C.text, fontFamily: theme.fonts?.bold }}>Unrestricted</Text> in battery settings.
                  </Text>
                </View>
              </View>
              <View style={styles.tipSteps}>
                <Text style={[styles.tipStep, { color: C.subText, fontFamily: theme.fonts?.medium }]}>1. Tap <Text style={{ color: C.text, fontFamily: theme.fonts?.bold }}>Open Settings</Text> below</Text>
                <Text style={[styles.tipStep, { color: C.subText, fontFamily: theme.fonts?.medium }]}>2. Go to Battery → Battery optimization</Text>
                <Text style={[styles.tipStep, { color: C.subText, fontFamily: theme.fonts?.medium }]}>3. Find CalTrack AI → Select <Text style={{ color: C.text, fontFamily: theme.fonts?.bold }}>Don't optimize</Text></Text>
              </View>
              <View style={styles.tipBtns}>
                <TouchableOpacity
                  onPress={async () => { await BatteryOptimizationService.dismiss(); setShowBatteryTip(false); }}
                  style={[styles.tipBtnGhost, { borderColor: C.inputBorder }]}
                >
                  <Text style={[styles.tipBtnGhostText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Got It</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => BatteryOptimizationService.openSettings()}
                  style={[styles.tipBtnPrimary, { backgroundColor: '#F59E0B' }]}
                >
                  <Text style={[styles.tipBtnPrimaryText, { fontFamily: theme.fonts?.black }]}>⚡ Open Settings</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}

        {/* FULL SCREEN REMINDERS — PRO */}
        {renderSectionHeader('FULL SCREEN REMINDERS')}
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border || C.inputBorder }]}>
          {renderRow({
            icon: <MonitorSmartphone size={wp('5%')} color="#8B5CF6" />,
            title: 'Full Screen Reminder',
            subtitle: SubscriptionHelper.isPro()
              ? 'Alarm-style reminder that lights up your screen'
              : '✨ Pro — Never miss a water break',
            noBorder: false,
            rightElement: (
              <Switch
                value={fullScreenEnabled && SubscriptionHelper.isPro()}
                onValueChange={(val) => {
                  SubscriptionHelper.requirePro(
                    async () => {
                      setFullScreenEnabled(val);
                      if (val) {
                        // Check Android 14+ USE_FULL_SCREEN_INTENT permission
                        const permStatus = await checkFullScreenPermission();
                        if (permStatus === 'denied') {
                          showAlert(
                            '⚠️ Permission Needed',
                            'For alarm-style reminders that wake your screen, go to:\n\nSettings → Apps → CalTrack AI → Special app access → Alarms & reminders → Allow',
                            'warning',
                          );
                        }
                        // Send a test full-screen reminder regardless (works on Android < 14)
                        await sendFullScreenReminder(
                          '💧 Full Screen Reminders On!',
                          'Alarm-style reminders will now light up your screen — just like phone calls!',
                        );
                      }
                    },
                    () => showAlert('Pro Required', 'Alarm-style full screen reminders are a Pro feature!', 'warning'),
                  );
                }}
                trackColor={{ true: '#8B5CF6' }}
              />
            ),
          })}
          {fullScreenEnabled && SubscriptionHelper.isPro() && renderRow({
            icon: <BellRing size={wp('5%')} color="#8B5CF6" />,
            title: 'Test Full Screen',
            subtitle: 'Send a test alarm-style reminder now',
            noBorder: true,
            rightElement: <Text style={{ color: '#8B5CF6', fontFamily: theme.fonts?.bold }}>Send</Text>,
            onPress: () => sendFullScreenReminder(),
          })}
        </View>

        <View style={{ height: hp('5%') }} />
      </ScrollView>

      {/* Goal Edit Modal */}
      <Modal visible={goalModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: C.card }]}>
            <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.editGoal')}</Text>
            <Text style={[styles.modalSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WaterTracker.editGoalSubSettings')}</Text>
            <View style={[styles.inputWrap, { backgroundColor: C.inputBackground, borderColor: C.inputBorder }]}>
              <TextInput 
                style={[styles.input, { color: C.text }]} 
                value={tempGoal} 
                onChangeText={setTempGoal} 
                keyboardType="numeric" 
                maxLength={5} 
                autoFocus
              />
              <Text style={{ color: C.subText }}>mL</Text>
            </View>
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setGoalModalVisible(false)} style={[styles.modalBtn, { backgroundColor: C.inputBackground }]}>
                <Text style={[styles.modalBtnText, { color: C.text }]}>{t('WaterTracker.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveGoal} style={[styles.modalBtn, { backgroundColor: C.primary }]}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>{t('WaterTracker.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Interval Edit Modal */}
      <Modal visible={intervalModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: C.card }]}>
            <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.intervalDuration')}</Text>
            <Text style={[styles.modalSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>How often should we remind you?</Text>
            <View style={[styles.inputWrap, { backgroundColor: C.inputBackground, borderColor: C.inputBorder }]}>
              <TextInput 
                style={[styles.input, { color: C.text }]} 
                value={tempInterval} 
                onChangeText={setTempInterval} 
                keyboardType="numeric" 
                maxLength={3} 
                autoFocus
              />
              <Text style={{ color: C.subText }}>minutes</Text>
            </View>
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setIntervalModalVisible(false)} style={[styles.modalBtn, { backgroundColor: C.inputBackground }]}>
                <Text style={[styles.modalBtnText, { color: C.text }]}>{t('WaterTracker.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                const parsed = parseInt(tempInterval, 10);
                if (!isNaN(parsed) && parsed > 0) store.setIntervalMinutes(parsed);
                setIntervalModalVisible(false);
              }} style={[styles.modalBtn, { backgroundColor: C.primary }]}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>{t('WaterTracker.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Static Times Modal */}
      <Modal visible={staticTimesModalVisible} transparent animationType="slide" onRequestClose={() => setStaticTimesModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} 
            activeOpacity={1} 
            onPress={() => setStaticTimesModalVisible(false)} 
          />
          <View style={[styles.sheetCard, { backgroundColor: C.card }]}>
            <View style={[styles.handle, { backgroundColor: C.inputBorder }]} />
            <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.black, marginBottom: hp('1%') }]}>{t('WaterTracker.scheduledTimes')}</Text>
            
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: hp('40%'), width: '100%' }}>
              {tempTimes.map((time, idx) => (
                <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: hp('1.5%'), borderBottomWidth: 1, borderBottomColor: C.border || C.inputBorder }}>
                  <Text style={{ fontSize: wp('4.5%'), color: C.text, fontFamily: theme.fonts?.bold }}>{time}</Text>
                  <TouchableOpacity onPress={() => setTempTimes(prev => prev.filter((_, i) => i !== idx))}>
                    <Text style={{ color: '#EF4444', fontFamily: theme.fonts?.medium }}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity onPress={() => setDatePickerVisible(true)} style={{ paddingVertical: hp('2%'), width: '100%', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.border || C.inputBorder, marginBottom: hp('2%') }}>
              <Text style={{ color: C.primary, fontSize: wp('4%'), fontFamily: theme.fonts?.bold }}>+ Add Time</Text>
            </TouchableOpacity>
            
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setStaticTimesModalVisible(false)} style={[styles.modalBtn, { backgroundColor: C.inputBackground }]}>
                <Text style={[styles.modalBtnText, { color: C.text }]}>{t('WaterTracker.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { store.setStaticTimes(tempTimes.sort()); setStaticTimesModalVisible(false); }} style={[styles.modalBtn, { backgroundColor: C.primary }]}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>{t('WaterTracker.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <DatePicker
        modal
        mode="time"
        open={datePickerVisible}
        date={new Date()}
        onConfirm={(date) => {
          setDatePickerVisible(false);
          const timeString = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
          if (!tempTimes.includes(timeString)) setTempTimes(prev => [...prev, timeString].sort());
        }}
        onCancel={() => setDatePickerVisible(false)}
      />

      {/* Ringtone Selection Modal */}
      <Modal visible={ringtoneModalVisible} transparent animationType="slide" onRequestClose={() => setRingtoneModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} 
            activeOpacity={1} 
            onPress={() => setRingtoneModalVisible(false)} 
          />
          <View style={[styles.sheetCard, { backgroundColor: C.card }]}>
            <View style={[styles.handle, { backgroundColor: C.inputBorder }]} />
            <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.black, marginBottom: hp('2%') }]}>Choose Ringtone</Text>
            
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: hp('40%') }}>
              {RINGTONES.map((rt) => {
                const isSelected = store.ringtone === rt.id;
                return (
                  <TouchableOpacity
                    key={rt.id}
                    onPress={() => {
                      store.setRingtone(rt.id);
                      playSoundPreview(rt.id);
                    }}
                    style={[styles.ringtoneItem, { borderBottomColor: C.border || C.inputBorder }]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('3%') }}>
                      <Music size={wp('4.5%')} color={isSelected ? C.primary : C.subText} />
                      <Text style={[styles.ringtoneText, { color: isSelected ? C.primary : C.text, fontFamily: isSelected ? theme.fonts?.bold : theme.fonts?.medium }]}>
                        {rt.label}
                      </Text>
                    </View>
                    {isSelected && <CheckCircle2 size={wp('5%')} color={C.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            
            <TouchableOpacity onPress={() => setRingtoneModalVisible(false)} style={[styles.sheetCloseBtn, { backgroundColor: C.primary }]}>
              <Text style={[styles.modalBtnText, { color: '#fff' }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Custom Text Modal */}
      <Modal visible={customTextModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: C.card }]}>
            <Text style={[styles.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>Custom Notification</Text>
            <Text style={[styles.modalSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Personalize your hydration message</Text>
            
            <View style={[styles.inputWrap, { backgroundColor: C.inputBackground, borderColor: C.inputBorder, marginBottom: hp('1.5%') }]}>
              <TextInput 
                style={[styles.input, { color: C.text }]} 
                value={tempCustomTitle} 
                onChangeText={setTempCustomTitle} 
                placeholder="Title (e.g. 💧 Hydration Time!)"
                placeholderTextColor={C.subText}
                maxLength={30}
              />
            </View>

            <View style={[styles.inputWrap, { backgroundColor: C.inputBackground, borderColor: C.inputBorder, height: hp('10%'), alignItems: 'flex-start', paddingTop: hp('1%') }]}>
              <TextInput 
                style={[styles.input, { color: C.text, textAlignVertical: 'top' }]} 
                value={tempCustomMessage} 
                onChangeText={setTempCustomMessage} 
                placeholder="Message (e.g. Drink a glass of water now!)"
                placeholderTextColor={C.subText}
                multiline
                maxLength={80}
              />
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setCustomTextModalVisible(false)} style={[styles.modalBtn, { backgroundColor: C.inputBackground }]}>
                <Text style={[styles.modalBtnText, { color: C.text }]}>{t('WaterTracker.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                store.setCustomTitle(tempCustomTitle);
                store.setCustomMessage(tempCustomMessage);
                setCustomTextModalVisible(false);
              }} style={[styles.modalBtn, { backgroundColor: C.primary }]}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>{t('WaterTracker.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AppAlert
        visible={alertVisible}
        onClose={() => setAlertVisible(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        icon={alertConfig.icon}
        variant={alertConfig.variant}
        actions={[{ label: t('WaterTracker.ok', 'OK'), onPress: () => setAlertVisible(false), type: 'primary' }]}
        cancelable={true}
      />

    </View>
  );
};

export default WaterSettingsScreen;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('5%'), paddingBottom: hp('1.5%') },
  backBtn: { width: wp('10%'), height: wp('10%'), borderRadius: wp('5%'), alignItems: 'center', justifyContent: 'center', borderWidth: 1, opacity: 0.9 },
  headerTitle: { fontSize: wp('5%') },
  scroll: { paddingHorizontal: wp('5%'), paddingTop: hp('1%') },
  
  sectionHeader: { fontSize: wp('3.2%'), marginLeft: wp('2%'), marginBottom: hp('1%'), marginTop: hp('2%') },
  card: { borderRadius: wp('4%'), borderWidth: 1, overflow: 'hidden' },
  
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: hp('2%'), paddingHorizontal: wp('4%') },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconWrap: { width: wp('10%'), height: wp('10%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center', marginRight: wp('3%') },
  rowTextWrap: { flex: 1, justifyContent: 'center' },
  rowTitle: { fontSize: wp('4%') },
  rowSubtitle: { fontSize: wp('3%'), marginTop: 2 },
  rowRight: { paddingLeft: wp('2%') },

  segmentContainer: { flexDirection: 'row', borderRadius: wp('2%'), borderWidth: 1, padding: 2 },
  segmentBtn: { paddingVertical: hp('0.6%'), paddingHorizontal: wp('3%'), borderRadius: wp('1.5%') },
  segmentText: { fontSize: wp('3.2%') },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: wp('5%') },
  modalCard: { width: '100%', borderRadius: wp('5%'), padding: wp('6%'), alignItems: 'center' },
  modalTitle: { fontSize: wp('5.5%'), marginBottom: hp('1%') },
  modalSub: { fontSize: wp('3.5%'), marginBottom: hp('3%'), textAlign: 'center' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: wp('3%'), paddingHorizontal: wp('4%'), width: '100%', height: hp('6.5%'), marginBottom: hp('3%') },
  input: { flex: 1, fontSize: wp('4.5%'), height: '100%' },
  modalBtns: { flexDirection: 'row', gap: wp('3%'), width: '100%' },
  modalBtn: { flex: 1, height: hp('6%'), alignItems: 'center', justifyContent: 'center', borderRadius: wp('3%') },
  modalBtnText: { fontSize: wp('4%'), fontWeight: 'bold' },

  sheetCard: { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: wp('6%'), borderTopRightRadius: wp('6%'), paddingHorizontal: wp('5%'), paddingBottom: hp('4%'), paddingTop: hp('1.5%') },
  handle: { width: wp('12%'), height: hp('0.5%'), borderRadius: 3, alignSelf: 'center', marginBottom: hp('2%') },
  ringtoneItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: hp('2%'), borderBottomWidth: 1 },
  ringtoneText: { fontSize: wp('4.2%') },
  sheetCloseBtn: { height: hp('6.5%'), borderRadius: wp('3.5%'), alignItems: 'center', justifyContent: 'center', marginTop: hp('2%') },

  // ── Notification reliability tip card ────────────────────────────────────────
  tipCard: { borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%') },
  tipHeader: { flexDirection: 'row', gap: wp('3%'), marginBottom: hp('1.5%') },
  tipIconWrap: { width: wp('10%'), height: wp('10%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  tipTitle: { fontSize: wp('4%'), marginBottom: 4 },
  tipBody: { fontSize: wp('3.5%'), lineHeight: wp('5.2%') },
  tipSteps: { gap: hp('0.8%'), marginBottom: hp('2%'), paddingLeft: wp('1%') },
  tipStep: { fontSize: wp('3.5%'), lineHeight: wp('5.2%') },
  tipBtns: { flexDirection: 'row', gap: wp('3%') },
  tipBtnGhost: { flex: 1, height: hp('5.5%'), borderRadius: hp('2.75%'), alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  tipBtnGhostText: { fontSize: wp('3.8%') },
  tipBtnPrimary: { flex: 2, height: hp('5.5%'), borderRadius: hp('2.75%'), alignItems: 'center', justifyContent: 'center' },
  tipBtnPrimaryText: { fontSize: wp('4%'), color: '#fff' },
});
