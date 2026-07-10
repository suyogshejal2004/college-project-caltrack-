import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Camera, Plus, ArrowRightLeft } from 'lucide-react-native';
import ImagePicker from 'react-native-image-crop-picker';
import RNFS from 'react-native-fs';

import { useAppTheme } from '../../../theme/ThemeContext';
import { database } from '../../../database';
import ProgressPhoto from '../../../database/models/ProgressPhoto';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';

const ProgressGalleryScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;

  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);

  useEffect(() => {
    loadPhotos();
  }, []);

  const loadPhotos = async () => {
    const uid = auth().currentUser?.uid;
    if (!uid) return;

    const collection = database.collections.get<ProgressPhoto>('progress_photos');
    const records = await collection.query(
      Q.where('user_id', uid),
      Q.sortBy('date', Q.desc)
    ).fetch();
    setPhotos(records);
  };

  const handleCapture = async () => {
    try {
      const image = await ImagePicker.openPicker({
        cropping: true,
        mediaType: 'photo',
      });
      if (image.path) {
        const uid = auth().currentUser?.uid;
        if (!uid) return;

        const dateStr = new Date().toISOString().split('T')[0];
        
        // Copy to persistent storage
        const fileName = `progress_${dateStr}_${Date.now()}.jpg`;
        const destPath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
        await RNFS.copyFile(image.path, destPath);
        const persistentUri = `file://${destPath}`;

        await database.write(async () => {
          const collection = database.collections.get<ProgressPhoto>('progress_photos');
          // Check if today already has a record
          const existing = await collection.query(Q.where('user_id', uid), Q.where('date', dateStr)).fetch();
          
          if (existing.length > 0) {
            // Update existing (just set front for now as a demo)
            await existing[0].update((p) => {
              p.front_image_uri = persistentUri;
            });
          } else {
            // Create new
            await collection.create((p) => {
              p.user_id = uid;
              p.date = dateStr;
              p.front_image_uri = persistentUri;
            });
          }
        });
        loadPhotos();
      }
    } catch (e: any) {
      if (e.message !== 'User cancelled image selection') {
        Alert.alert('Error', e.message);
      }
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ChevronLeft color={C.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Physique Gallery</Text>
        <TouchableOpacity onPress={() => navigation.navigate('ProgressCompareScreen')}>
          <ArrowRightLeft color={C.primary} size={wp('6%')} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.btnRow}>
          <TouchableOpacity style={[styles.mainBtn, { backgroundColor: C.primary }]} onPress={handleCapture}>
            <Camera color="#FFF" size={wp('5%')} style={{ marginRight: wp('2%') }} />
            <Text style={[styles.mainBtnText, { fontFamily: theme.fonts?.bold }]}>Log Today's Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.mainBtn, { backgroundColor: C.background, borderWidth: 1, borderColor: C.primary, marginLeft: wp('2%') }]} 
            onPress={() => navigation.navigate('ProgressCompareScreen')}
          >
            <ArrowRightLeft color={C.primary} size={wp('5%')} style={{ marginRight: wp('2%') }} />
            <Text style={[styles.mainBtnText, { fontFamily: theme.fonts?.bold, color: C.primary }]}>Compare</Text>
          </TouchableOpacity>
        </View>

        {photos.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            <Camera color={C.subText} size={wp('10%')} style={{ marginBottom: hp('1%') }} />
            <Text style={[styles.emptyText, { color: C.text, fontFamily: theme.fonts?.bold }]}>No photos yet</Text>
            <Text style={[styles.emptySub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Start tracking your progress by adding your first photo.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {photos.map((p) => (
              <View key={p.id} style={[styles.photoCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
                {p.front_image_uri ? (
                  <Image source={{ uri: p.front_image_uri }} style={styles.img} />
                ) : (
                  <View style={[styles.img, { backgroundColor: C.background, alignItems: 'center', justifyContent: 'center' }]}>
                    <Camera color={C.subText} size={wp('8%')} />
                  </View>
                )}
                <View style={styles.photoInfo}>
                  <Text style={[styles.dateText, { color: C.text, fontFamily: theme.fonts?.bold }]}>
                    {new Date(p.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                  {p.weight_at_time && (
                    <Text style={[styles.weightText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{p.weight_at_time} kg</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('5%'), paddingBottom: hp('2%') },
  backBtn: { padding: wp('2%'), marginLeft: -wp('2%') },
  headerTitle: { fontSize: wp('5%') },
  scroll: { padding: wp('5%'), paddingBottom: hp('10%') },
  
  btnRow: { flexDirection: 'row', marginBottom: hp('3%') },
  mainBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: hp('1.8%'), borderRadius: 12 },
  mainBtnText: { color: '#FFF', fontSize: wp('4%') },

  emptyCard: { borderRadius: 16, borderWidth: 1, padding: wp('8%'), alignItems: 'center', justifyContent: 'center', marginTop: hp('5%') },
  emptyText: { fontSize: wp('4%'), marginBottom: hp('0.5%') },
  emptySub: { fontSize: wp('3.5%'), textAlign: 'center' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  photoCard: { width: wp('42%'), borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginBottom: hp('2%') },
  img: { width: '100%', height: hp('25%') },
  photoInfo: { padding: wp('3%') },
  dateText: { fontSize: wp('3.8%') },
  weightText: { fontSize: wp('3.2%'), marginTop: 2 },
});

export default ProgressGalleryScreen;
