import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Flame, FlameKindling, Trash2, Edit3, X, Save } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { useDailyFoodLogs } from '../hooks/useDailyFoodLogs';
import { database } from '../../../../database';
import FoodLog from '../../../../database/models/FoodLog';
import AppAlert from '../../../../components/AppAlert';
import { Logger } from '../../../../utils/logger';
import { Q } from '@nozbe/watermelondb';
import Food from '../../../../database/models/Food';
import { foodLocalService } from '../../../../features/food/services/foodLocalService';

const MacroCard = ({ value, total, color, label, icon, theme }: any) => {
  const percentage = total > 0 ? Math.min((value / total) * 100, 100) : 0;
  
  return (
    <View style={[styles.premiumMacroCard, { backgroundColor: theme.colors.background, borderColor: theme.colors.inputBorder }]}>
      <View style={styles.macroCardTop}>
        <View style={[styles.macroIconBox, { backgroundColor: color + '15' }]}>
          <Text style={{ fontSize: wp('5%') }}>{icon}</Text>
        </View>
        <View style={styles.macroCardInfo}>
          <Text style={[styles.macroCardLabel, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>{label}</Text>
          <Text style={[styles.macroCardValueText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
            <Text style={{ color: theme.colors.text, fontFamily: theme.fonts?.bold }}>{value}g</Text> / {total}g
          </Text>
        </View>
      </View>
      <View style={[styles.macroProgressBarBg, { backgroundColor: theme.colors.inputBorder }]}>
        <View style={[styles.macroProgressBarFill, { width: `${percentage}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
};

const DailyMacrosDetailScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const selectedDateStr = route.params?.selectedDateStr || new Date().toISOString().split('T')[0];

  const { foods, calories, carbs, protein, fat, targets } = useDailyFoodLogs(selectedDateStr);

  const [itemToDelete, setItemToDelete] = useState<FoodLog | null>(null);
  const [isDeleteAlertVisible, setDeleteAlertVisible] = useState(false);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [logToEdit, setLogToEdit] = useState<FoodLog | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    gramsEaten: '',
    calories: '',
    protein: '',
    carbs: '',
    fat: ''
  });

  const openEditModal = (item: FoodLog) => {
    setLogToEdit(item);
    setEditForm({
      name: item.name,
      gramsEaten: String(item.gramsEaten),
      calories: String(item.calories),
      protein: String(item.protein),
      carbs: String(item.carbs),
      fat: String(item.fat)
    });
    setEditModalVisible(true);
  };

  const saveLogEdit = async () => {
    if (!logToEdit) return;
    try {
      await database.write(async () => {
        await logToEdit.update((record: any) => {
          record.name = editForm.name;
          record.gramsEaten = parseFloat(editForm.gramsEaten) || 0;
          record.calories = parseFloat(editForm.calories) || 0;
          record.protein = parseFloat(editForm.protein) || 0;
          record.carbs = parseFloat(editForm.carbs) || 0;
          record.fat = parseFloat(editForm.fat) || 0;
        });
      });
      Toast.show({ type: 'success', text1: 'Saved', text2: 'Log updated successfully.' });
      setEditModalVisible(false);
    } catch(e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to update log.' });
    }
  };

  const handleFoodPress = async (item: FoodLog) => {
    try {
      // 1) Construct a synthetic FoodItem based exactly on the current FoodLog values.
      const foodObj: FoodItem = {
        id: item.foodId,
        name: item.name,
        emoji: item.emoji || '🍽️',
        category: 'Logged',
        base: { unit: 'g', qty: item.gramsEaten > 0 ? item.gramsEaten : 100 },
        nutrition: {
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
        },
        default_serving: { name: 'serving', grams: item.gramsEaten > 0 ? item.gramsEaten : 100 },
        is_verified: false,
        tags: [],
        searchTerms: [],
        regions: [],
      };

      // 2) If it's an AI dish, we still fetch the original DB entry *only* to carry over
      // the ingredients list and image (stored in searchTerms/tags). We do not overwrite the macros.
      if (item.foodId?.startsWith('ai_dish_')) {
        const foodsCollection = database.collections.get<Food>('foods');
        const results = await foodsCollection.query(Q.where('remote_id', item.foodId)).fetch();
        if (results.length > 0) {
          foodObj.tags = results[0].tags ? JSON.parse(results[0].tags) : [];
          foodObj.searchTerms = results[0].searchTerms ? JSON.parse(results[0].searchTerms) : [];
        }
      }

      navigation.navigate('FoodDetailScreen', { food: foodObj, isHistory: true, loggedGrams: item.gramsEaten, logId: item.id });
    } catch (err) {
      Logger.error('[DailyMacrosDetailScreen] handleFoodPress failed:', err);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Could not load food details.' });
    }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setDeleteAlertVisible(false);
    try {
      await database.write(async () => {
        await itemToDelete.destroyPermanently();
      });
      Toast.show({ type: 'success', text1: 'Deleted', text2: 'Food removed from log.' });
    } catch (e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to delete food.' });
    }
    setItemToDelete(null);
  };

  const renderFoodLog = ({ item }: { item: FoodLog }) => {
    return (
      <TouchableOpacity 
        style={[styles.foodCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}
        activeOpacity={0.7}
        onPress={() => handleFoodPress(item)}
      >
        <View style={[styles.foodEmojiWrapper, { backgroundColor: theme.colors.background }]}>
          <Text style={{ fontSize: wp('6%') }}>{item.emoji}</Text>
        </View>
        <View style={styles.foodInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('1.5%'), flex: 1 }}>
            <Text style={[styles.foodName, { color: theme.colors.text, fontFamily: theme.fonts?.bold, flexShrink: 1 }]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.foodId?.startsWith('ai_dish_') && (
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>✨ AI</Text>
              </View>
            )}
          </View>
          <View style={styles.foodMacrosRow}>
            <Text style={[styles.foodDetail, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {item.gramsEaten}g
            </Text>
            <View style={styles.dotSeparator} />
            <Text style={[styles.foodDetail, { color: '#3b82f6' }]}>{item.carbs}g C</Text>
            <View style={styles.dotSeparator} />
            <Text style={[styles.foodDetail, { color: '#eab308' }]}>{item.protein}g P</Text>
            <View style={styles.dotSeparator} />
            <Text style={[styles.foodDetail, { color: '#ef4444' }]}>{item.fat}g F</Text>
          </View>
        </View>
        
        <View style={styles.rightAction}>
          <Text style={[styles.foodCalories, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            {item.calories}
          </Text>
          <Text style={{ fontSize: wp('2.5%'), color: theme.colors.subText }}>kcal</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => {
              if (item.foodId?.startsWith('ai_dish_') || item.foodId?.startsWith('ai_text_')) {
                handleFoodPress(item);
              } else {
                openEditModal(item);
              }
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.deleteBtn}
          >
            <Edit3 color={theme.colors.subText} size={wp('5%')} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setItemToDelete(item); setDeleteAlertVisible(true); }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.deleteBtn}
          >
            <Trash2 color={theme.colors.error || '#ef4444'} size={wp('5%')} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const calPercentage = targets.calories > 0 ? Math.min((calories / targets.calories) * 100, 100) : 0;
  
  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('8%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          Daily Macros
        </Text>
        <View style={{ width: wp('8%') }} />
      </View>

      <FlatList
        data={foods}
        extraData={calories}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hp('5%') }}
        ListHeaderComponent={
          <>
            {/* Calories Hero Card */}
            <View style={[styles.heroCard, { backgroundColor: theme.colors.card }]}>
              <View style={styles.heroRow}>
                <View style={[styles.iconWrapper, { backgroundColor: '#f9731620' }]}>
                  <Flame color="#f97316" size={wp('8%')} />
                </View>
                <View style={styles.heroTextContent}>
                  <Text style={[styles.heroLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                    Calories Consumed
                  </Text>
                  <Text style={[styles.heroValue, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                    {calories} <Text style={[styles.heroTarget, { color: theme.colors.subText }]}>/ {targets.calories} kcal</Text>
                  </Text>
                </View>
              </View>
              
              <View style={[styles.progressBarBg, { backgroundColor: theme.colors.inputBorder }]}>
                <View style={[styles.progressBarFill, { width: `${calPercentage}%`, backgroundColor: calories > targets.calories ? '#ef4444' : '#84cc16' }]} />
              </View>
            </View>

            {/* Macros Section */}
            <View style={[styles.macrosSection, { backgroundColor: theme.colors.card }]}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold, marginBottom: hp('2%') }]}>
                Macro Breakdown
              </Text>
              
              <View style={styles.macroCardsList}>
                <MacroCard 
                  value={carbs} 
                  total={targets.carbs} 
                  color="#3b82f6" 
                  label="Carbohydrates" 
                  icon="🍞"
                  theme={theme} 
                />
                <MacroCard 
                  value={protein} 
                  total={targets.protein} 
                  color="#eab308" 
                  label="Protein" 
                  icon="🍗"
                  theme={theme} 
                />
                <MacroCard 
                  value={fat} 
                  total={targets.fat} 
                  color="#ef4444" 
                  label="Fat" 
                  icon="🥑"
                  theme={theme} 
                />
              </View>
            </View>

            {/* List Header */}
            <View style={styles.listHeaderRow}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
                Foods Logged Today
              </Text>
              <Text style={[styles.countText, { color: theme.colors.subText }]}>
                {foods.length} items
              </Text>
            </View>
          </>
        }
        renderItem={renderFoodLog}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={{ fontSize: wp('12%'), marginBottom: hp('2%') }}>🍽️</Text>
            <Text style={[styles.emptyText, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>No foods logged</Text>
            <Text style={[styles.emptySubText, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              Log foods from the dashboard to see your macro breakdown here.
            </Text>
          </View>
        }
      />

      <AppAlert
        visible={isDeleteAlertVisible}
        title="Remove Food"
        message="Are you sure you want to remove this food from your log?"
        icon="warning"
        variant="warning"
        cancelable={true}
        onClose={() => { setDeleteAlertVisible(false); setItemToDelete(null); }}
        actionLayout="horizontal"
        actions={[
          { label: 'Cancel', type: 'secondary', onPress: () => { setDeleteAlertVisible(false); setItemToDelete(null); } },
          { label: 'Remove', type: 'danger', onPress: confirmDelete }
        ]}
      />

      <Modal visible={editModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>Edit Log</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <X color={theme.colors.text} size={wp('6%')} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.colors.subText }]}>Food Name</Text>
                <TextInput
                  style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder }]}
                  value={editForm.name}
                  onChangeText={(val) => setEditForm({ ...editForm, name: val })}
                />
              </View>

              <View style={styles.inputRow}>
                <View style={[styles.inputGroup, { flex: 1, marginRight: wp('2%') }]}>
                  <Text style={[styles.inputLabel, { color: theme.colors.subText }]}>Grams (g)</Text>
                  <TextInput
                    style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder }]}
                    keyboardType="numeric"
                    value={editForm.gramsEaten}
                    onChangeText={(val) => setEditForm({ ...editForm, gramsEaten: val })}
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1, marginLeft: wp('2%') }]}>
                  <Text style={[styles.inputLabel, { color: theme.colors.subText }]}>Calories (kcal)</Text>
                  <TextInput
                    style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder }]}
                    keyboardType="numeric"
                    value={editForm.calories}
                    onChangeText={(val) => setEditForm({ ...editForm, calories: val })}
                  />
                </View>
              </View>

              <View style={styles.inputRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={[styles.inputLabel, { color: '#3b82f6' }]}>Carbs (g)</Text>
                  <TextInput
                    style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder }]}
                    keyboardType="numeric"
                    value={editForm.carbs}
                    onChangeText={(val) => setEditForm({ ...editForm, carbs: val })}
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1, marginHorizontal: wp('2%') }]}>
                  <Text style={[styles.inputLabel, { color: '#eab308' }]}>Protein (g)</Text>
                  <TextInput
                    style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder }]}
                    keyboardType="numeric"
                    value={editForm.protein}
                    onChangeText={(val) => setEditForm({ ...editForm, protein: val })}
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={[styles.inputLabel, { color: '#ef4444' }]}>Fat (g)</Text>
                  <TextInput
                    style={[styles.editInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder }]}
                    keyboardType="numeric"
                    value={editForm.fat}
                    onChangeText={(val) => setEditForm({ ...editForm, fat: val })}
                  />
                </View>
              </View>
            </ScrollView>

            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.colors.primary }]} onPress={saveLogEdit}>
              <Save color="#FFF" size={wp('5%')} />
              <Text style={[styles.saveBtnText, { fontFamily: theme.fonts?.bold }]}>Save Changes</Text>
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
  },
  headerTitle: { fontSize: wp('5.5%') },
  
  heroCard: {
    marginHorizontal: wp('5%'),
    marginTop: hp('1%'),
    padding: wp('5%'),
    borderRadius: wp('6%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('2%'),
  },
  iconWrapper: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: wp('5%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('4%'),
  },
  heroTextContent: {
    flex: 1,
  },
  heroLabel: {
    fontSize: wp('3.5%'),
    marginBottom: hp('0.5%'),
  },
  heroValue: {
    fontSize: wp('7%'),
  },
  heroTarget: {
    fontSize: wp('4%'),
  },
  progressBarBg: {
    width: '100%',
    height: hp('1.5%'),
    borderRadius: hp('0.75%'),
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: hp('0.75%'),
  },

  macrosSection: {
    marginHorizontal: wp('5%'),
    marginTop: hp('2%'),
    padding: wp('5%'),
    borderRadius: wp('6%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: wp('4.5%'),
  },
  macroCardsList: {
    gap: hp('1.5%'),
  },
  premiumMacroCard: {
    padding: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  macroCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('1.5%'),
  },
  macroIconBox: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  macroCardInfo: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  macroCardLabel: {
    fontSize: wp('4%'),
  },
  macroCardValueText: {
    fontSize: wp('3.5%'),
  },
  macroProgressBarBg: {
    width: '100%',
    height: hp('1%'),
    borderRadius: hp('0.5%'),
    overflow: 'hidden',
  },
  macroProgressBarFill: {
    height: '100%',
    borderRadius: hp('0.5%'),
  },

  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: wp('5%'),
    marginTop: hp('3%'),
    marginBottom: hp('1.5%'),
  },
  countText: {
    fontSize: wp('3.5%'),
  },
  
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp('3.5%'),
    marginHorizontal: wp('5%'),
    marginBottom: hp('1.5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  foodEmojiWrapper: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  foodInfo: {
    flex: 1,
    justifyContent: 'center',
    marginRight: wp('2%'),
  },
  foodName: {
    fontSize: wp('4%'),
    marginBottom: hp('0.8%'),
  },
  foodMacrosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  foodDetail: {
    fontSize: wp('3%'),
    fontFamily: 'Inter-Medium', // Or standard bold
    flexShrink: 1,
  },
  dotSeparator: {
    width: wp('1%'),
    height: wp('1%'),
    borderRadius: wp('0.5%'),
    backgroundColor: '#cbd5e1',
    marginHorizontal: wp('1.5%'),
    marginVertical: hp('0.5%'),
  },
  rightAction: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginRight: wp('1%'),
  },
  foodCalories: {
    fontSize: wp('4.5%'),
  },
  
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: hp('4%'),
    paddingHorizontal: wp('10%'),
  },
  emptyText: {
    fontSize: wp('4.5%'),
    marginBottom: hp('1%'),
  },
  emptySubText: {
    fontSize: wp('3.5%'),
    textAlign: 'center',
    lineHeight: wp('5%'),
  },
  deleteBtn: {
    padding: wp('2%'),
    marginLeft: wp('2%'),
  },
  aiBadge: {
    backgroundColor: '#8b5cf620',
    paddingHorizontal: wp('2%'),
    paddingVertical: 2,
    borderRadius: 20,
  },
  aiBadgeText: {
    fontSize: wp('2.8%'),
    color: '#8b5cf6',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    padding: wp('5%'),
    maxHeight: hp('80%'),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp('3%'),
  },
  modalTitle: {
    fontSize: wp('5.5%'),
  },
  modalScroll: {
    paddingBottom: hp('2%'),
  },
  inputGroup: {
    marginBottom: hp('2%'),
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inputLabel: {
    fontSize: wp('3.5%'),
    marginBottom: hp('0.5%'),
    fontWeight: '600',
  },
  editInput: {
    borderWidth: 1,
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.5%'),
    fontSize: wp('4%'),
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    marginTop: hp('1%'),
    marginBottom: hp('4%'),
    gap: wp('2%'),
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: wp('4.5%'),
  },
});

export default DailyMacrosDetailScreen;
