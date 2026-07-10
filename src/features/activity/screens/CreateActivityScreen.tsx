import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  FlatList,
  Pressable,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { ChevronLeft, Save, Search, X, Plus } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useAppTheme } from '../../../theme/ThemeContext';
import { activityLocalService } from '../services/activityLocalService';
import { useActivityStore } from '../store/activityStore';
import { Logger } from '../../../utils/logger';

const EMOJI_OPTIONS = [
  { emoji: '🏃', label: 'Running' },
  { emoji: '🚴', label: 'Cycling' },
  { emoji: '🏊', label: 'Swimming' },
  { emoji: '🏋️', label: 'Weightlifting' },
  { emoji: '🧘', label: 'Yoga' },
  { emoji: '🤸', label: 'Gymnastics' },
  { emoji: '⚽', label: 'Football' },
  { emoji: '🎾', label: 'Tennis' },
  { emoji: '🥊', label: 'Boxing' },
  { emoji: '🧗', label: 'Climbing' },
  { emoji: '🚶', label: 'Walking' },
  { emoji: '🧹', label: 'Cleaning' },
  { emoji: '🏓', label: 'Ping Pong' },
  { emoji: '🏸', label: 'Badminton' },
  { emoji: '🏀', label: 'Basketball' },
  { emoji: '🏈', label: 'American Football' },
  { emoji: '⚾', label: 'Baseball' },
  { emoji: '🏐', label: 'Volleyball' },
  { emoji: '🎱', label: 'Billiards' },
  { emoji: '🎳', label: 'Bowling' },
  { emoji: '🏒', label: 'Ice Hockey' },
  { emoji: '⛳', label: 'Golf' },
  { emoji: '🤿', label: 'Diving' },
  { emoji: '🎿', label: 'Skiing' },
  { emoji: '🏂', label: 'Snowboarding' },
  { emoji: '🛷', label: 'Sledding' },
  { emoji: '🏄', label: 'Surfing' },
  { emoji: '🚣', label: 'Rowing' },
  { emoji: '🤺', label: 'Fencing' },
  { emoji: '🤼', label: 'Wrestling' },
  { emoji: '🚵', label: 'Mountain Biking' },
  { emoji: '⛹️', label: 'Basketball Dribble' },
  { emoji: '🤾', label: 'Handball' },
  { emoji: '🩰', label: 'Ballet' },
  { emoji: '🛹', label: 'Skateboarding' },
  { emoji: '🛼', label: 'Rollerblading' },
  { emoji: '🥋', label: 'Martial Arts' },
  { emoji: '🏇', label: 'Horse Riding' },
  { emoji: '🧜', label: 'Aquatics' },
  { emoji: '🪂', label: 'Skydiving' },
  { emoji: '🏹', label: 'Archery' },
  { emoji: '🎣', label: 'Fishing' },
  { emoji: '🧗', label: 'Rock Climbing' },
  { emoji: '🔥', label: 'HIIT' },
  { emoji: '💪', label: 'Workout' },
  { emoji: '🏃‍♀️', label: 'Jogging' },
  { emoji: '🤸‍♂️', label: 'Stretching' },
  { emoji: '🏊‍♂️', label: 'Lap Swimming' },
];

const CreateActivityScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const { addRecentActivity } = useActivityStore();

  const [name, setName] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🏃');
  const [calories, setCalories] = useState('');
  const [duration, setDuration] = useState('30');
  const [category, setCategory] = useState('cardio');

  // Emoji modal state
  const [isEmojiModalVisible, setEmojiModalVisible] = useState(false);
  const [emojiSearch, setEmojiSearch] = useState('');

  const filteredEmojis = useMemo(() => {
    if (!emojiSearch.trim()) return EMOJI_OPTIONS;
    return EMOJI_OPTIONS.filter((e) =>
      e.label.toLowerCase().includes(emojiSearch.toLowerCase())
    );
  }, [emojiSearch]);

  const handleSave = async () => {
    if (!name.trim() || !calories || !duration) {
      Toast.show({ type: 'error', text1: 'Missing Info', text2: 'Please enter all details.' });
      return;
    }

    const cals = parseInt(calories);
    const mins = parseInt(duration);

    if (isNaN(cals) || isNaN(mins) || mins <= 0 || cals < 0) {
      Toast.show({ type: 'error', text1: 'Invalid Input', text2: 'Please enter valid numbers.' });
      return;
    }

    // Reverse-calculate MET using 70kg standard
    let calculatedMet = cals / (70 * (mins / 60));
    calculatedMet = Math.round(calculatedMet * 10) / 10;

    try {
      const newActivity = {
        id: `custom_activity_${Date.now()}`,
        name: name.trim(),
        emoji: selectedEmoji,
        met: calculatedMet,
        category: category,
        is_verified: false,
        tags: ['custom_activity'],
      };

      await activityLocalService.saveActivityToLocalDB(newActivity);
      addRecentActivity(newActivity);

      Toast.show({ type: 'success', text1: 'Success', text2: 'Activity created and saved to Personal!' });
      navigation.goBack();
    } catch (e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to create activity.' });
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <ChevronLeft color={theme.colors.text} size={wp('8%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          Create Activity
        </Text>
        <View style={{ width: wp('8%') }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: hp('10%') }}>
        {/* ACTIVITY DETAILS */}
        <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>

          {/* EMOJI BUTTON */}
          <View style={styles.emojiRow}>
            <TouchableOpacity
              onPress={() => setEmojiModalVisible(true)}
              style={[styles.emojiPickerBtn, { backgroundColor: theme.colors.background, borderColor: theme.colors.inputBorder }]}
            >
              <Text style={{ fontSize: wp('9%') }}>{selectedEmoji}</Text>
              <View style={[styles.plusBadge, { backgroundColor: theme.colors.primary }]}>
                <Plus color="#fff" size={wp('3%')} />
              </View>
            </TouchableOpacity>
            <Text style={[styles.emojiHint, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              Tap to change icon
            </Text>
          </View>

          {/* ACTIVITY NAME */}
          <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
            Activity Name
          </Text>
          <TextInput
            style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.inputBorder, fontFamily: theme.fonts?.medium }]}
            placeholder="e.g. Morning Jog"
            placeholderTextColor={theme.colors.subText}
            value={name}
            onChangeText={setName}
          />

          {/* CATEGORY */}
          <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
            Category
          </Text>
          <View style={styles.categoryRow}>
            {['cardio', 'strength', 'flexibility', 'sports'].map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.catBtn,
                  {
                    backgroundColor: category === cat ? theme.colors.primary : theme.colors.background,
                    borderColor: category === cat ? theme.colors.primary : theme.colors.inputBorder,
                  },
                ]}
              >
                <Text style={{ color: category === cat ? '#fff' : theme.colors.text, fontSize: wp('3.5%') }}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* CALORIES & DURATION */}
        <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
          <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold }]}>
            Calories Burned
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, styles.flexInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder, fontFamily: theme.fonts?.black }]}
              placeholder="e.g. 200"
              placeholderTextColor={theme.colors.subText}
              value={calories}
              onChangeText={setCalories}
              keyboardType="numeric"
            />
            <Text style={[styles.unitLabel, { color: theme.colors.subText }]}>kcal</Text>
          </View>

          <Text style={[styles.label, { color: theme.colors.text, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
            In Duration
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, styles.flexInput, { color: theme.colors.text, borderColor: theme.colors.inputBorder, fontFamily: theme.fonts?.black }]}
              placeholder="e.g. 30"
              placeholderTextColor={theme.colors.subText}
              value={duration}
              onChangeText={setDuration}
              keyboardType="numeric"
            />
            <Text style={[styles.unitLabel, { color: theme.colors.subText }]}>min</Text>
          </View>
        </View>
      </ScrollView>

      {/* SAVE BUTTON */}
      <View style={[styles.bottomBar, { backgroundColor: theme.colors.card, borderTopColor: theme.colors.inputBorder, paddingBottom: Math.max(insets.bottom, hp('2%')) }]}>
        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.colors.primary }]} onPress={handleSave}>
          <Save color="#fff" size={wp('5%')} />
          <Text style={[styles.saveBtnText, { fontFamily: theme.fonts?.bold }]}>Save Activity</Text>
        </TouchableOpacity>
      </View>

      {/* EMOJI PICKER MODAL */}
      <Modal
        visible={isEmojiModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEmojiModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEmojiModalVisible(false)} />
          <View style={[styles.modalSheet, { backgroundColor: theme.colors.background }]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
                Choose an Icon
              </Text>
              <TouchableOpacity
                onPress={() => setEmojiModalVisible(false)}
                style={[styles.modalCloseBtn, { backgroundColor: theme.colors.card }]}
              >
                <X color={theme.colors.text} size={wp('5%')} />
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={[styles.searchBar, { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder }]}>
              <Search color={theme.colors.subText} size={wp('4.5%')} />
              <TextInput
                style={[styles.searchInput, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}
                placeholder="Search emojis..."
                placeholderTextColor={theme.colors.subText}
                value={emojiSearch}
                onChangeText={setEmojiSearch}
                autoFocus
              />
              {emojiSearch.length > 0 && (
                <TouchableOpacity onPress={() => setEmojiSearch('')}>
                  <X color={theme.colors.subText} size={wp('4%')} />
                </TouchableOpacity>
              )}
            </View>

            {/* Emoji Grid */}
            <FlatList
              data={filteredEmojis}
              keyExtractor={(item) => item.emoji + item.label}
              numColumns={5}
              contentContainerStyle={{ paddingBottom: hp('5%') }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedEmoji(item.emoji);
                    setEmojiSearch('');
                    setEmojiModalVisible(false);
                  }}
                  style={[
                    styles.modalEmojiBtn,
                    {
                      backgroundColor:
                        selectedEmoji === item.emoji
                          ? theme.colors.primary + '25'
                          : 'transparent',
                      borderColor:
                        selectedEmoji === item.emoji
                          ? theme.colors.primary
                          : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: wp('8%') }}>{item.emoji}</Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.emojiLabel, { color: theme.colors.subText }]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.emptySearch}>
                  <Text style={{ fontSize: wp('10%') }}>🔍</Text>
                  <Text style={[{ color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
                    No emojis found
                  </Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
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

  card: {
    marginHorizontal: wp('5%'),
    marginBottom: hp('2%'),
    padding: wp('5%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },
  label: { fontSize: wp('4%'), marginBottom: hp('1%') },

  // Emoji button row
  emojiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('4%'),
  },
  emojiPickerBtn: {
    width: wp('18%'),
    height: wp('18%'),
    borderRadius: wp('4%'),
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusBadge: {
    position: 'absolute',
    bottom: -wp('1.5%'),
    right: -wp('1.5%'),
    width: wp('5.5%'),
    height: wp('5.5%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiHint: {
    fontSize: wp('3.5%'),
    flex: 1,
  },

  input: {
    borderWidth: 1,
    borderRadius: wp('3%'),
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1.5%'),
    fontSize: wp('4%'),
  },

  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: wp('2%'),
  },
  catBtn: {
    paddingVertical: hp('1%'),
    paddingHorizontal: wp('4%'),
    borderRadius: wp('4%'),
    borderWidth: 1,
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('2%'),
  },
  flexInput: { flex: 1 },
  unitLabel: {
    fontSize: wp('4%'),
    fontFamily: 'Inter-Medium',
  },

  bottomBar: {
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    borderTopWidth: 1,
  },
  saveBtn: {
    flexDirection: 'row',
    paddingVertical: hp('2%'),
    borderRadius: wp('4%'),
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp('2%'),
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: wp('4.5%'),
  },

  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalSheet: {
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    maxHeight: hp('75%'),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('1.5%'),
  },
  modalTitle: { fontSize: wp('5%') },
  modalCloseBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('4.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    height: hp('6%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
    marginBottom: hp('2%'),
    gap: wp('2%'),
  },
  searchInput: {
    flex: 1,
    fontSize: wp('4%'),
  },
  modalEmojiBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp('1.5%'),
    margin: wp('1%'),
    borderRadius: wp('3%'),
    borderWidth: 1.5,
  },
  emojiLabel: {
    fontSize: wp('2.5%'),
    marginTop: hp('0.5%'),
    textAlign: 'center',
  },
  emptySearch: {
    alignItems: 'center',
    paddingTop: hp('5%'),
    gap: hp('1%'),
  },
});

export default CreateActivityScreen;
