import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, KeyboardAvoidingView,
  Platform, Image, Modal, FlatList, Dimensions,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  ChevronLeft, Edit2, Camera, Check, ChevronDown,
  User, Ruler, Scale, Calendar,
} from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import ImageCropPicker from 'react-native-image-crop-picker';
import storage from '@react-native-firebase/storage';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DatePicker from 'react-native-date-picker';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { Logger } from '../../../../utils/logger';
import { UnitHelper } from '../../../../utils/UnitHelper';
import AppAlert from '../../../../components/AppAlert';
import {
  getPersonalInfo,
  updatePersonalInfo,
} from '../services/personalInfoService';

const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'];
const HEIGHT_UNITS = ['cm', 'ft'];
const WEIGHT_UNITS = ['kg', 'lbs'];

// ── Bottom-sheet picker ───────────────────────────────────────────────────────
const PickerModal = ({
  visible, title, options, selected, onSelect, onClose, theme,
}: any) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
    <View style={[styles.sheet, { backgroundColor: theme.colors.card }]}>
      <View style={[styles.sheetHandle, { backgroundColor: theme.colors.inputBorder }]} />
      <Text style={[styles.sheetTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
        {title}
      </Text>
      <FlatList
        data={options}
        keyExtractor={(o) => o}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => { onSelect(item); onClose(); }}
            style={[styles.sheetOption, { borderBottomColor: theme.colors.inputBorder }]}
            activeOpacity={0.7}
          >
            <Text style={[styles.sheetOptionText, { color: theme.colors.text, fontFamily: theme.fonts?.medium }]}>
              {item}
            </Text>
            {selected === item && <Check color={theme.colors.primary} size={wp('5%')} />}
          </TouchableOpacity>
        )}
      />
    </View>
  </Modal>
);

// ── Info tile (label inside card) ─────────────────────────────────────────────
const InfoTile = ({
  label, value, icon, isEditing,
  onPress, onChangeText, keyboardType = 'default', placeholder,
  theme, suffix, suffixActive, onSuffixPress, flex = 1,
}: any) => {
  const hasValue = value !== '' && value !== undefined && String(value) !== '0';
  return (
    <View style={[
      styles.tile,
      { backgroundColor: theme.colors.card, borderColor: theme.colors.inputBorder, flex },
    ]}>
      <View style={styles.tileHeader}>
        <View style={[styles.tileIcon, { backgroundColor: theme.colors.primary + '15' }]}>
          {icon}
        </View>
        <Text style={[styles.tileLabel, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
          {label}
        </Text>
      </View>

      {isEditing ? (
        onPress ? (
          <TouchableOpacity onPress={onPress} style={styles.pickRow} activeOpacity={0.7}>
            <Text style={[styles.tileValue, {
              color: hasValue ? theme.colors.text : theme.colors.subText,
              fontFamily: theme.fonts?.black,
            }]}>
              {value || placeholder || 'Select…'}
            </Text>
            <ChevronDown color={theme.colors.subText} size={wp('4.5%')} />
          </TouchableOpacity>
        ) : (
          <View>
            <TextInput
              style={[styles.tileInput, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}
              value={value}
              onChangeText={onChangeText}
              placeholder={placeholder}
              placeholderTextColor={theme.colors.subText}
              keyboardType={keyboardType}
              returnKeyType="done"
            />
            {suffix && (
              <View style={styles.unitRow}>
                {suffix.map((u: string) => (
                  <TouchableOpacity
                    key={u}
                    onPress={() => onSuffixPress(u)}
                    style={[
                      styles.unitChip,
                      {
                        backgroundColor: suffixActive === u ? theme.colors.primary : 'transparent',
                        borderColor: suffixActive === u ? theme.colors.primary : theme.colors.inputBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.unitChipText, {
                      color: suffixActive === u ? '#fff' : theme.colors.subText,
                      fontFamily: theme.fonts?.bold,
                    }]}>
                      {u}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )
      ) : (
        <Text style={[styles.tileValue, {
          color: hasValue ? theme.colors.text : theme.colors.subText,
          fontFamily: theme.fonts?.black,
        }]}>
          {hasValue
            ? suffix ? `${value} ${suffixActive}` : value
            : '—'}
        </Text>
      )}
    </View>
  );
};

// ── Main Screen ───────────────────────────────────────────────────────────────
const PersonalInfoScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isPremium, setIsPremium] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ title: '', message: '' });
  const [genderModal, setGenderModal] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  // Fields — display values (already converted by UnitHelper)
  const [firstName, setFirstName] = useState('');
  const [gender, setGender] = useState('');
  const [birthday, setBirthday] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [displayHeight, setDisplayHeight] = useState('');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [displayWeight, setDisplayWeight] = useState('');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Check premium status
      const premium = await AsyncStorage.getItem('@is_premium');
      setIsPremium(premium === 'true');

      const info = await getPersonalInfo();
      if (info) {
        setFirstName(info.firstName);
        setGender(info.gender);
        setBirthday(info.birthday);

        // Allow both https:// and file:// URIs to render
        if (info.profilePicture) {
          setProfilePicture(info.profilePicture);
        }

        const hUnit = (info.heightUnit || 'cm') as 'cm' | 'ft';
        const wUnit = (info.weightUnit || 'kg') as 'kg' | 'lbs';
        setHeightUnit(hUnit);
        setWeightUnit(wUnit);

        // Convert from base units (cm/kg) → display units
        if (info.heightCm > 0) {
          const dh = UnitHelper.height.toDisplay(info.heightCm, hUnit);
          setDisplayHeight(parseFloat(dh.toFixed(1)).toString());
        }
        if (info.weightKg > 0) {
          const dw = UnitHelper.weight.toDisplay(info.weightKg, wUnit);
          setDisplayWeight(parseFloat(dw.toFixed(1)).toString());
        }
      }
    } catch (e) {
      Logger.error(e);
      Toast.show({ type: 'error', text1: 'Error', text2: 'Could not load profile.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // When unit changes, re-convert the current display value
  const handleHeightUnitChange = (unit: 'cm' | 'ft') => {
    if (displayHeight) {
      const currentDisplay = parseFloat(displayHeight) || 0;
      // Convert current display → base (cm) → new display unit
      const inCm = UnitHelper.height.toCm(currentDisplay, heightUnit);
      const newDisplay = UnitHelper.height.toDisplay(inCm, unit);
      setDisplayHeight(parseFloat(newDisplay.toFixed(1)).toString());
    }
    setHeightUnit(unit);
  };

  const handleWeightUnitChange = (unit: 'kg' | 'lbs') => {
    if (displayWeight) {
      const currentDisplay = parseFloat(displayWeight) || 0;
      const inKg = UnitHelper.weight.toKg(currentDisplay, weightUnit);
      const newDisplay = UnitHelper.weight.toDisplay(inKg, unit);
      setDisplayWeight(parseFloat(newDisplay.toFixed(1)).toString());
    }
    setWeightUnit(unit);
  };

  // Confirmed URI after crop (used for display + save)
  const [localImageUri, setLocalImageUri] = useState<string | null>(null);

  const handlePickImage = async () => {
    if (!isEditing) return;
    try {
      const image = await ImageCropPicker.openPicker({
        width: 800,
        height: 800,
        cropping: true,
        cropperCircleOverlay: true,
        mediaType: 'photo',
        compressImageQuality: 0.8,
      });
      if (image && image.path) {
        setLocalImageUri(image.path);
      }
    } catch (e: any) {
      if (e?.code !== 'E_PICKER_CANCELLED') {
        Logger.error('Image pick:', e);
      }
    }
  };

  const handleSave = async () => {
    if (!firstName.trim()) {
      setAlertConfig({ title: 'Missing Field', message: 'Please enter your first name.' });
      setAlertVisible(true);
      return;
    }
    setSaving(true);
    try {
      // Resolve photo URL:
      // - Premium: upload local URI to Firebase Storage → https:// URL (synced to Firestore)
      // - Free: store the local URI in WatermelonDB only (never touches Firebase Storage)
      let resolvedPicture = profilePicture; // default: already-set https:// URL or ''

      if (localImageUri) {
        if (isPremium) {
          // Silently upload to Firebase Storage
          setUploadingImg(true);
          try {
            const uid = auth().currentUser?.uid!;
            const path = `profile_pictures/${uid}_${Date.now()}.jpg`;
            const ref = storage().ref(path);
            await ref.putFile(localImageUri);
            resolvedPicture = await ref.getDownloadURL(); // permanent https:// URL
          } catch (uploadErr) {
            Logger.error('Premium upload failed, falling back to local:', uploadErr);
            resolvedPicture = localImageUri; // graceful fallback
          } finally {
            setUploadingImg(false);
          }
        } else {
          // Free user: use local URI — stored in WatermelonDB, never sent to Firebase Storage
          resolvedPicture = localImageUri;
        }
        setLocalImageUri(null); // clear pending local URI
        setProfilePicture(resolvedPicture);
      }

      const ok = await updatePersonalInfo({
        firstName: firstName.trim(),
        gender,
        birthday,
        // Only push profile_picture to Firestore if it's a real https:// URL (premium)
        profilePicture: resolvedPicture,
        displayHeight: parseFloat(displayHeight) || 0,
        heightUnit,
        displayWeight: parseFloat(displayWeight) || 0,
        weightUnit,
      });

      if (ok) {
        Toast.show({ type: 'success', text1: 'Saved ✓', text2: 'Profile updated.' });
        setIsEditing(false);
      } else {
        setAlertConfig({ title: 'Error', message: 'Could not save. Please try again.' });
        setAlertVisible(true);
      }
    } catch (e) {
      Logger.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => { loadData(); setIsEditing(false); };

  const initial = firstName ? firstName.charAt(0).toUpperCase() : '?';
  // Show local URI immediately after picking; fall back to saved profilePicture (which can be local or https://)
  const avatarUri = localImageUri || (profilePicture && profilePicture.length > 0 ? profilePicture : null);
  const avatarSrc = avatarUri ? { uri: avatarUri } : null;

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + hp('1%'), hp('5%')) }]}>
        <TouchableOpacity
          onPress={isEditing ? handleCancelEdit : () => navigation.goBack()}
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft color={theme.colors.text} size={wp('6.5%')} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: theme.fonts?.black }]}>
          {isEditing ? 'Edit Profile' : 'Personal Info'}
        </Text>

        {isEditing ? (
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveChip, { backgroundColor: theme.colors.primary }]}
          >
            {saving
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={[styles.saveChipText, { fontFamily: theme.fonts?.bold }]}>Save</Text>
            }
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => setIsEditing(true)}
            style={[styles.editChip, {
              backgroundColor: theme.colors.primary + '15',
              borderColor: theme.colors.primary + '30',
            }]}
          >
            <Edit2 color={theme.colors.primary} size={wp('4%')} />
            <Text style={[styles.editChipText, { color: theme.colors.primary, fontFamily: theme.fonts?.bold }]}>Edit</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + hp('4%') }]}
      >
        {/* ── AVATAR + META ──────────────────────────────────────────────── */}
        <View style={styles.avatarSection}>
          <TouchableOpacity
            onPress={handlePickImage}
            disabled={!isEditing || uploadingImg}
            activeOpacity={isEditing ? 0.7 : 1}
            style={styles.avatarWrap}
          >
            {avatarSrc ? (
              <Image source={avatarSrc} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: theme.colors.primary }]}>
                <Text style={[styles.avatarInitial, { fontFamily: theme.fonts?.black }]}>{initial}</Text>
              </View>
            )}

            {isEditing && (
              <View style={[styles.cameraBadge, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
                {uploadingImg
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Camera color="#fff" size={wp('3.5%')} />
                }
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.avatarMeta}>
            <Text style={[styles.avatarName, { color: theme.colors.text, fontFamily: theme.fonts?.black }]} numberOfLines={1}>
              {firstName || 'Your Name'}
            </Text>
            <Text style={[styles.avatarSub, { color: theme.colors.subText, fontFamily: theme.fonts?.medium }]}>
              {gender || 'Not specified'}
            </Text>
            {isEditing && (
              <Text style={[styles.tapHint, { color: theme.colors.primary, fontFamily: theme.fonts?.medium }]}>
                Tap avatar to change photo
              </Text>
            )}
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.colors.inputBorder }]} />

        {/* ── FIELD GRID ────────────────────────────────────────────────── */}
        <View style={styles.grid}>

          <InfoTile
            label="First Name"
            value={firstName}
            icon={<User color={theme.colors.primary} size={wp('4.5%')} />}
            isEditing={isEditing}
            onChangeText={setFirstName}
            placeholder="Your name"
            theme={theme}
          />

          <InfoTile
            label="Birthday"
            value={birthday}
            icon={<Calendar color="#f97316" size={wp('4.5%')} />}
            isEditing={isEditing}
            onPress={() => setDatePickerOpen(true)}
            placeholder="Select date"
            theme={theme}
          />

          <InfoTile
            label="Gender"
            value={gender}
            icon={<User color="#8b5cf6" size={wp('4.5%')} />}
            isEditing={isEditing}
            onPress={() => setGenderModal(true)}
            placeholder="Select gender"
            theme={theme}
          />

          <View style={styles.rowPair}>
            <InfoTile
              label="Height"
              value={displayHeight}
              icon={<Ruler color="#22c55e" size={wp('4.5%')} />}
              isEditing={isEditing}
              onChangeText={setDisplayHeight}
              placeholder="e.g. 175"
              keyboardType="decimal-pad"
              theme={theme}
              suffix={HEIGHT_UNITS}
              suffixActive={heightUnit}
              onSuffixPress={handleHeightUnitChange}
            />
            <InfoTile
              label="Weight"
              value={displayWeight}
              icon={<Scale color="#ef4444" size={wp('4.5%')} />}
              isEditing={isEditing}
              onChangeText={setDisplayWeight}
              placeholder="e.g. 72"
              keyboardType="decimal-pad"
              theme={theme}
              suffix={WEIGHT_UNITS}
              suffixActive={weightUnit}
              onSuffixPress={handleWeightUnitChange}
            />
          </View>

        </View>
      </ScrollView>

      <PickerModal
        visible={genderModal}
        title="Select Gender"
        options={GENDER_OPTIONS}
        selected={gender}
        onSelect={setGender}
        onClose={() => setGenderModal(false)}
        theme={theme}
      />

      {/* CROP MODAL REMOVED (using native cropper instead) */}

      <AppAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        actions={[{ label: 'OK', onPress: () => setAlertVisible(false) }]}
        onClose={() => setAlertVisible(false)}
      />

      <DatePicker
        modal
        open={datePickerOpen}
        date={birthday ? new Date(birthday) : new Date(2000, 0, 1)}
        mode="date"
        maximumDate={new Date()}
        onConfirm={(date) => {
          setDatePickerOpen(false);
          // Format as YYYY-MM-DD
          const yyyy = date.getFullYear();
          const mm = String(date.getMonth() + 1).padStart(2, '0');
          const dd = String(date.getDate()).padStart(2, '0');
          setBirthday(`${yyyy}-${mm}-${dd}`);
        }}
        onCancel={() => {
          setDatePickerOpen(false);
        }}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingBottom: hp('2%'),
  },
  headerBtn: { padding: wp('1%') },
  headerTitle: { fontSize: wp('5%') },
  saveChip: {
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('0.9%'),
    borderRadius: wp('3%'),
    minWidth: wp('18%'),
    alignItems: 'center',
  },
  saveChipText: { color: '#fff', fontSize: wp('4%') },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('1.5%'),
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('0.9%'),
    borderRadius: wp('3%'),
    borderWidth: 1,
  },
  editChipText: { fontSize: wp('3.8%') },

  scroll: { paddingHorizontal: wp('5%'), paddingTop: hp('1%') },

  // Avatar
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp('5%'),
    marginBottom: hp('3%'),
    paddingTop: hp('1%'),
  },
  avatarWrap: { position: 'relative', width: wp('22%'), height: wp('22%') },
  avatarImg: { width: '100%', height: '100%', borderRadius: wp('11%') },
  avatarFallback: {
    width: '100%', height: '100%',
    borderRadius: wp('11%'),
    alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { fontSize: wp('9%'), color: '#fff' },
  cameraBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: wp('7%'), height: wp('7%'),
    borderRadius: wp('3.5%'),
    borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  premiumLock: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: wp('11%'),
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarMeta: { flex: 1 },
  avatarName: { fontSize: wp('5.5%'), marginBottom: hp('0.5%') },
  avatarSub: { fontSize: wp('3.8%') },
  premiumHintRow: { flexDirection: 'row', alignItems: 'center', gap: wp('1.5%'), marginTop: hp('1%') },
  tapHint: { fontSize: wp('3.2%') },

  divider: { height: 1, marginBottom: hp('3%') },

  grid: { gap: hp('2%') },
  rowPair: { flexDirection: 'row', gap: wp('3.5%') },

  // Tile
  tile: {
    borderRadius: wp('4%'),
    borderWidth: 1,
    padding: wp('4%'),
    gap: hp('1.2%'),
  },
  tileHeader: { flexDirection: 'row', alignItems: 'center', gap: wp('2%') },
  tileIcon: {
    width: wp('7.5%'), height: wp('7.5%'),
    borderRadius: wp('2.5%'),
    alignItems: 'center', justifyContent: 'center',
  },
  tileLabel: { fontSize: wp('3.2%'), textTransform: 'uppercase', letterSpacing: 0.5 },
  tileValue: { fontSize: wp('4.8%') },
  tileInput: { fontSize: wp('4.8%'), padding: 0 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unitRow: { flexDirection: 'row', gap: wp('2%'), marginTop: hp('0.8%') },
  unitChip: {
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    borderRadius: wp('2%'),
    borderWidth: 1,
  },
  unitChipText: { fontSize: wp('3.2%') },

  // Bottom sheet
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: wp('6%'),
    borderTopRightRadius: wp('6%'),
    paddingTop: hp('1%'),
    paddingBottom: hp('3%'),
    maxHeight: hp('55%'),
  },
  sheetHandle: {
    width: wp('10%'), height: 4, borderRadius: 2,
    alignSelf: 'center', marginBottom: hp('2%'),
  },
  sheetTitle: {
    fontSize: wp('4.8%'),
    paddingHorizontal: wp('5%'),
    marginBottom: hp('1%'),
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingVertical: hp('2%'),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetOptionText: { fontSize: wp('4.2%') },
  cropOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: wp('5%'),
  },
  cropContainer: {
    width: '100%',
    borderRadius: wp('5%'),
    padding: wp('6%'),
    alignItems: 'center',
    gap: hp('2%'),
  },
  cropTitle: { fontSize: wp('5%') },
  cropSubtitle: { fontSize: wp('3.5%'), textAlign: 'center' },
  cropPreviewWrap: {
    width: wp('60%'),
    height: wp('60%'),
    borderRadius: wp('30%'),
    overflow: 'hidden',
    marginVertical: hp('2%'),
  },
  cropPreviewImg: { width: '100%', height: '100%' },
  cropCircleRing: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: wp('30%'),
    borderWidth: 3,
  },
  cropBtnRow: {
    flexDirection: 'row',
    gap: wp('4%'),
    width: '100%',
  },
  cropBtn: {
    flex: 1,
    paddingVertical: hp('1.8%'),
    borderRadius: wp('3%'),
    alignItems: 'center',
  },
  cropBtnCancel: { borderWidth: 1 },
  cropBtnConfirm: {},
  cropBtnText: { fontSize: wp('4%') },
});

export default PersonalInfoScreen;