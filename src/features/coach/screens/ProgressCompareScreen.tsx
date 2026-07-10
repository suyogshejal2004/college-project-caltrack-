import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Sparkles, Image as ImageIcon } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';

import { useAppTheme } from '../../../theme/ThemeContext';
import { database } from '../../../database';
import ProgressPhoto from '../../../database/models/ProgressPhoto';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';
import { compareProgressPhotos } from '../../activity/services/AiActivityService';
import RNFS from 'react-native-fs'; // Assuming we need to convert to base64 if not already

const ProgressCompareScreen = () => {
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;

  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [photo1, setPhoto1] = useState<ProgressPhoto | null>(null);
  const [photo2, setPhoto2] = useState<ProgressPhoto | null>(null);
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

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
    if (records.length >= 2) {
      setPhoto1(records[1]); // Older
      setPhoto2(records[0]); // Newer
    } else if (records.length === 1) {
      setPhoto1(records[0]);
    }
  };

  const getBase64 = async (uri: string) => {
    // Basic file reading. In a real app, you might need to handle remote URLs vs local paths
    try {
      if (uri.startsWith('file://') || uri.startsWith('/')) {
        const cleanUri = uri.replace('file://', '');
        return await RNFS.readFile(cleanUri, 'base64');
      }
      return uri; // Assume already base64 or remote URL handled by AI (though Gemini needs base64)
    } catch (e) {
      console.error('Failed to read file', e);
      return '';
    }
  };

  const handleCompare = async () => {
    if (!photo1?.front_image_uri || !photo2?.front_image_uri) {
      Alert.alert('Missing Photos', 'Please select two dates that both have a front photo.');
      return;
    }

    setIsAnalyzing(true);
    setAiResult(null);

    try {
      const b64_1 = await getBase64(photo1.front_image_uri);
      const b64_2 = await getBase64(photo2.front_image_uri);

      const result = await compareProgressPhotos(b64_1, b64_2);
      
      if (result.notPhysique) {
        Alert.alert('Analysis Failed', result.reason || 'Could not detect physique photos.');
      } else {
        setAiResult(result);
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const renderPhotoSelector = (selected: ProgressPhoto | null, onSelect: (p: ProgressPhoto) => void, label: string) => {
    return (
      <View style={{ flex: 1, marginHorizontal: wp('1%') }}>
        <Text style={[styles.dateLabel, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{label}</Text>
        <TouchableOpacity style={[styles.selectorBtn, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <Text style={{ color: C.text, fontFamily: theme.fonts?.medium, fontSize: wp('3.5%') }}>
            {selected ? new Date(selected.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Select Date'}
          </Text>
        </TouchableOpacity>
        
        <View style={[styles.imgBox, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          {selected?.front_image_uri ? (
            <Image source={{ uri: selected.front_image_uri }} style={styles.img} resizeMode="cover" />
          ) : (
            <ImageIcon color={C.subText} size={wp('8%')} />
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, hp('2%')) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ChevronLeft color={C.text} size={wp('7%')} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Compare Progress</Text>
        <View style={{ width: wp('7%') }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        
        {/* SIDE BY SIDE VIEWER */}
        <View style={styles.compareArea}>
          {renderPhotoSelector(photo1, setPhoto1, 'Before')}
          {renderPhotoSelector(photo2, setPhoto2, 'After')}
        </View>

        {/* AI ACTION BUTTON */}
        <TouchableOpacity activeOpacity={0.8} onPress={handleCompare} disabled={isAnalyzing}>
          <LinearGradient colors={['#F59E0B', '#D97706']} style={styles.gradientCard}>
            {isAnalyzing ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Sparkles color="#FFF" size={wp('5%')} style={{ marginRight: wp('2%') }} />
                <Text style={[styles.gradientTitle, { fontFamily: theme.fonts?.bold }]}>Get Pro Bro Comparison</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* AI RESULTS */}
        {aiResult && (
          <View style={[styles.resultCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
            <View style={styles.resultHeader}>
              <Sparkles color="#F59E0B" size={wp('5%')} />
              <Text style={[styles.resultTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>AI Analysis</Text>
            </View>
            
            <Text style={[styles.comparisonText, { color: C.text, fontFamily: theme.fonts?.medium }]}>
              {aiResult.comparison}
            </Text>
            
            <View style={styles.tipsBox}>
              <Text style={[styles.tipsTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Pro Tips For You:</Text>
              {aiResult.tips.map((tip: string, idx: number) => (
                <View key={idx} style={styles.tipRow}>
                  <View style={[styles.tipDot, { backgroundColor: C.primary }]} />
                  <Text style={[styles.tipText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{tip}</Text>
                </View>
              ))}
            </View>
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

  compareArea: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: hp('4%') },
  dateLabel: { textAlign: 'center', marginBottom: hp('1%') },
  selectorBtn: { padding: hp('1.5%'), borderRadius: 8, borderWidth: 1, alignItems: 'center', marginBottom: hp('1.5%') },
  imgBox: { width: '100%', height: hp('40%'), borderRadius: 12, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: '100%' },

  gradientCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 16, padding: hp('2%'), shadowColor: '#F59E0B', shadowOpacity: 0.3, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8, elevation: 8, marginBottom: hp('3%') },
  gradientTitle: { color: '#FFF', fontSize: wp('4.5%') },

  resultCard: { borderRadius: 16, borderWidth: 1, padding: wp('5%') },
  resultHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: hp('2%') },
  resultTitle: { fontSize: wp('4.5%'), marginLeft: wp('2%') },
  comparisonText: { fontSize: wp('4%'), lineHeight: wp('6%'), marginBottom: hp('3%') },
  tipsBox: { backgroundColor: '#0000000A', padding: wp('4%'), borderRadius: 12 },
  tipsTitle: { fontSize: wp('4%'), marginBottom: hp('1.5%') },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: hp('1%') },
  tipDot: { width: 6, height: 6, borderRadius: 3, marginTop: wp('2%'), marginRight: wp('3%') },
  tipText: { flex: 1, fontSize: wp('3.5%'), lineHeight: wp('5%') },
});

export default ProgressCompareScreen;
