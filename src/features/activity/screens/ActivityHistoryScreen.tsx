import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Alert, Modal, TextInput
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Trash2, Edit2, X, Flame } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/ThemeContext';
import { database } from '../../../database';
import DailyLog from '../../../database/models/DailyLog';
import ActivityLog from '../../../database/models/ActivityLog';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';
import { activityLocalService } from '../services/activityLocalService';
import { getLocalDateString } from '../../../utils/dateUtils';

const ActivityHistoryScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  
  const selectedDateStr = route.params?.selectedDateStr || getLocalDateString();

  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isEditModalVisible, setEditModalVisible] = useState(false);
  const [logToEdit, setLogToEdit] = useState<ActivityLog | null>(null);
  
  const [editDuration, setEditDuration] = useState('');
  const [editCalories, setEditCalories] = useState('');

  useEffect(() => {
    const uid = auth().currentUser?.uid;
    if (!uid) return;

    let isMounted = true;
    const fetchLogs = async () => {
      // Find DailyLog first
      const dailyLogsCollection = database.collections.get<DailyLog>('daily_logs');
      const dailyLogs = await dailyLogsCollection.query(
        Q.where('user_id', uid),
        Q.where('date', selectedDateStr)
      ).fetch();

      if (dailyLogs.length === 0) {
        if (isMounted) setLogs([]);
        return;
      }

      // We can use an observer to make it reactive to edits/deletes
      const activityLogsCollection = database.collections.get<ActivityLog>('activity_logs');
      const subscription = activityLogsCollection.query(
        Q.where('daily_log_id', dailyLogs[0].id)
      ).observeWithColumns(['calories_burned', 'duration_minutes', 'name']).subscribe(activities => {
        if (isMounted) {
          // Sort by creation time descending (newest first)
          const sorted = activities.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          setLogs(sorted);
        }
      });

      return () => subscription.unsubscribe();
    };

    const cleanup = fetchLogs();
    return () => {
      isMounted = false;
      cleanup.then(unsub => unsub && unsub());
    };
  }, [selectedDateStr]);

  const handleDelete = (logId: string) => {
    Alert.alert(
      t('ActivityHistory.deleteTitle', 'Delete Activity'),
      t('ActivityHistory.deleteMessage', 'Are you sure you want to delete this activity log?'),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        { 
          text: t('common.delete', 'Delete'), 
          style: 'destructive',
          onPress: async () => {
            await activityLocalService.deleteActivityLog(logId);
          }
        }
      ]
    );
  };

  const openEditModal = (log: ActivityLog) => {
    setLogToEdit(log);
    setEditDuration(log.durationMinutes.toString());
    setEditCalories(log.caloriesBurned.toString());
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!logToEdit) return;
    
    const duration = parseInt(editDuration) || 0;
    const calories = parseInt(editCalories) || 0;
    
    if (duration > 0 && calories > 0) {
      await activityLocalService.updateActivityLog(logToEdit.id, duration, calories);
    }
    
    setEditModalVisible(false);
  };

  const renderItem = ({ item }: { item: ActivityLog }) => (
    <View style={[
      styles.logCard, 
      { backgroundColor: theme.colors.card, shadowColor: theme.colors.text }
    ]}>
      <View style={styles.logLeft}>
        <View style={[styles.emojiCircle, { backgroundColor: theme.colors.primary + '15' }]}>
          <Text style={styles.emojiText}>{item.emoji || '🏃'}</Text>
        </View>
        <View style={styles.logInfo}>
          <Text style={[styles.logName, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {item.name}
          </Text>
          <View style={styles.metaRow}>
            <Text style={[styles.metaText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {item.durationMinutes} {t('common.min', 'min')}
            </Text>
            <View style={styles.dot} />
            <Text style={[styles.metaText, { color: theme.colors.primary, fontFamily: theme.fonts?.black }]}>
              {item.caloriesBurned} kcal
            </Text>
          </View>
        </View>
      </View>
      
      <View style={styles.logActions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => openEditModal(item)} activeOpacity={0.7}>
          <Edit2 color={theme.colors.subText} size={wp('4.5%')} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(item.id)} activeOpacity={0.7}>
          <Trash2 color="#ef4444" size={wp('4.5%')} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')), borderBottomColor: theme.colors.inputBorder }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7} hitSlop={{top:10, bottom:10, left:10, right:10}}>
          <ChevronLeft color={theme.colors.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {t('ActivityHistory.title', 'Activity History')}
        </Text>
        <View style={{ width: wp('7%') }} />
      </View>

      {logs.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={[styles.emptyIconCircle, { backgroundColor: theme.colors.primary + '10' }]}>
            <Flame color={theme.colors.primary} size={wp('12%')} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
            {t('ActivityHistory.noLogs', 'No activities logged')}
          </Text>
          <Text style={[styles.emptySubtitle, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            {t('ActivityHistory.noLogsDesc', 'Your logged exercises for this day will appear here.')}
          </Text>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + hp('5%') }]}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* EDIT MODAL */}
      <Modal visible={isEditModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                {t('ActivityHistory.editActivity', 'Edit Activity')}
              </Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} hitSlop={{top:10, bottom:10, left:10, right:10}}>
                <X color={theme.colors.subText} size={wp('6%')} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
                {t('common.duration', 'Duration')} ({t('common.min', 'min')})
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: theme.colors.background, color: theme.colors.text, fontFamily: theme.fonts?.bold, borderColor: theme.colors.inputBorder }]}
                keyboardType="numeric"
                value={editDuration}
                onChangeText={setEditDuration}
                maxLength={4}
                selectionColor={theme.colors.primary}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.bold }]}>
                {t('common.calories', 'Calories')} (kcal)
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: theme.colors.background, color: theme.colors.text, fontFamily: theme.fonts?.bold, borderColor: theme.colors.inputBorder }]}
                keyboardType="numeric"
                value={editCalories}
                onChangeText={setEditCalories}
                maxLength={4}
                selectionColor={theme.colors.primary}
              />
            </View>

            <TouchableOpacity 
              style={[styles.saveBtn, { backgroundColor: theme.colors.primary }]}
              onPress={handleSaveEdit}
              activeOpacity={0.8}
            >
              <Text style={[styles.saveBtnText, { fontFamily: theme.fonts?.black }]}>
                {t('common.save', 'Save Changes')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    borderBottomWidth: 1,
  },
  backBtn: { padding: wp('2%'), marginLeft: -wp('2%') },
  headerTitle: { fontSize: wp('5.5%') },
  listContent: { padding: wp('5%') },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp('4%'),
    borderRadius: wp('5%'),
    marginBottom: hp('2%'),
    elevation: 5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  logLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  emojiCircle: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: wp('7%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  emojiText: { fontSize: wp('7%') },
  logInfo: { flex: 1 },
  logName: { fontSize: wp('4.2%'), marginBottom: hp('0.5%') },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  metaText: { fontSize: wp('3.5%') },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#9CA3AF', marginHorizontal: wp('2.5%') },
  logActions: { flexDirection: 'row', alignItems: 'center' },
  actionBtn: { padding: wp('2.5%'), marginLeft: wp('1%'), backgroundColor: 'rgba(0,0,0,0.03)', borderRadius: wp('5%') },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: wp('10%') },
  emptyIconCircle: { width: wp('24%'), height: wp('24%'), borderRadius: wp('12%'), alignItems: 'center', justifyContent: 'center', marginBottom: hp('3%') },
  emptyTitle: { fontSize: wp('5%'), marginBottom: hp('1%') },
  emptySubtitle: { fontSize: wp('3.8%'), textAlign: 'center', lineHeight: hp('2.5%'), opacity: 0.8 },
  
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: wp('5%'),
  },
  modalContent: {
    width: '100%',
    padding: wp('6%'),
    borderRadius: wp('6%'),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('4%'),
  },
  modalTitle: { fontSize: wp('5.5%') },
  inputGroup: { marginBottom: hp('2.5%') },
  inputLabel: { fontSize: wp('3.8%'), marginBottom: hp('1%'), opacity: 0.8 },
  input: {
    borderWidth: 1,
    borderRadius: wp('4%'),
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.8%'),
    fontSize: wp('4.5%'),
  },
  saveBtn: {
    marginTop: hp('2%'),
    borderRadius: wp('4%'),
    paddingVertical: hp('2%'),
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFF', fontSize: wp('4.2%') },
});

export default ActivityHistoryScreen;
