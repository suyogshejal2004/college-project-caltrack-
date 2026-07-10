import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Info } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { getBMI } from '../services/trackerService';

const BMICalculatorScreen = () => {
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const [bmiData, setBmiData] = useState<{ bmi: number; category: string; heightCm: number; weightKg: number } | null>(null);

  useEffect(() => {
    getBMI().then(data => {
      if (data) setBmiData(data);
    });
  }, []);

  const getBmiColor = (category: string) => {
    switch (category) {
      case 'Underweight': return '#3B82F6'; // Blue
      case 'Normal': return '#10B981'; // Green
      case 'Overweight': return '#F59E0B'; // Amber
      case 'Obese': return '#EF4444'; // Red
      default: return C.primary;
    }
  };

  const getBmiPosition = (bmiValue: number) => {
    // Normal range: 18.5 - 24.9
    // Min mapped: 10, Max mapped: 40
    let clamped = Math.max(10, Math.min(40, bmiValue));
    return ((clamped - 10) / (40 - 10)) * 100;
  };

  const currentBmiColor = bmiData ? getBmiColor(bmiData.category) : C.primary;
  const currentBmiPos = bmiData ? getBmiPosition(bmiData.bmi) : 50;

  return (
    <View style={[styles.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={wp('6.5%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('BMIScreen.title', 'BMI Calculator')}
        </Text>
        <View style={{ width: wp('10%') }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* BMI Dial Card */}
        <LinearGradient
          colors={[C.card, C.card]}
          style={[styles.dialCard, { borderColor: C.inputBorder, borderWidth: 1 }]}
        >
          {bmiData ? (
            <>
              <View style={styles.scoreContainer}>
                <Text style={[styles.scoreValue, { color: currentBmiColor, fontFamily: theme.fonts?.black }]}>
                  {bmiData.bmi.toFixed(1)}
                </Text>
                <Text style={[styles.scoreLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                  {bmiData.category}
                </Text>
              </View>

              {/* Custom Gauge */}
              <View style={styles.gaugeContainer}>
                <View style={styles.gaugeTrackRow}>
                  <View style={[styles.gaugeSegment, { backgroundColor: '#3B82F6', borderTopLeftRadius: hp('1%'), borderBottomLeftRadius: hp('1%') }]} />
                  <View style={[styles.gaugeSegment, { backgroundColor: '#10B981' }]} />
                  <View style={[styles.gaugeSegment, { backgroundColor: '#F59E0B' }]} />
                  <View style={[styles.gaugeSegment, { backgroundColor: '#EF4444', borderTopRightRadius: hp('1%'), borderBottomRightRadius: hp('1%') }]} />
                </View>

                {/* Marker */}
                <View style={[styles.markerContainer, { left: `${currentBmiPos}%` }]}>
                  <View style={styles.markerArrow} />
                  <View style={[styles.markerThumb, { backgroundColor: currentBmiColor, borderColor: C.card }]} />
                </View>

                <View style={styles.gaugeLabels}>
                  <Text style={[styles.gaugeLabelText, { color: C.subText }]}>18.5</Text>
                  <Text style={[styles.gaugeLabelText, { color: C.subText }]}>25.0</Text>
                  <Text style={[styles.gaugeLabelText, { color: C.subText }]}>30.0</Text>
                </View>
              </View>

              {/* User Stats Summary */}
              <View style={[styles.statsRow, { backgroundColor: C.inputBackground }]}>
                <View style={styles.statBox}>
                  <Text style={[styles.statTitle, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Weight</Text>
                  <Text style={[styles.statValue, { color: C.text, fontFamily: theme.fonts?.bold }]}>{parseFloat(bmiData.weightKg.toFixed(1))} kg</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: C.inputBorder }]} />
                <View style={styles.statBox}>
                  <Text style={[styles.statTitle, { color: C.subText, fontFamily: theme.fonts?.medium }]}>Height</Text>
                  <Text style={[styles.statValue, { color: C.text, fontFamily: theme.fonts?.bold }]}>{parseFloat(bmiData.heightCm.toFixed(1))} cm</Text>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.loadingContainer}>
              <Text style={[styles.loadingText, { color: C.subText }]}>Loading BMI Data...</Text>
            </View>
          )}
        </LinearGradient>

        {/* Information Cards */}
        <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>
          {t('BMIScreen.whatIsBmi', 'What is BMI?')}
        </Text>
        <View style={[styles.infoCard, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <View style={styles.infoHeader}>
            <Info color={C.primary} size={wp('5%')} />
            <Text style={[styles.infoCardTitle, { color: C.text, fontFamily: theme.fonts?.bold }]}>Body Mass Index</Text>
          </View>
          <Text style={[styles.infoCardText, { color: C.subText, fontFamily: theme.fonts?.regular }]}>
            BMI is a simple calculation using a person's height and weight. The formula is BMI = kg/m². It is used as a screening tool to identify possible weight problems for adults.
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: C.text, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>
          {t('BMIScreen.categories', 'Categories')}
        </Text>
        
        <View style={[styles.categoryList, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <View style={styles.catRow}>
            <View style={styles.catLeft}>
              <View style={[styles.catDot, { backgroundColor: '#3B82F6' }]} />
              <Text style={[styles.catName, { color: C.text, fontFamily: theme.fonts?.medium }]}>Underweight</Text>
            </View>
            <Text style={[styles.catRange, { color: C.subText }]}>&lt; 18.5</Text>
          </View>
          <View style={[styles.catDivider, { backgroundColor: C.inputBorder }]} />
          
          <View style={styles.catRow}>
            <View style={styles.catLeft}>
              <View style={[styles.catDot, { backgroundColor: '#10B981' }]} />
              <Text style={[styles.catName, { color: C.text, fontFamily: theme.fonts?.medium }]}>Normal</Text>
            </View>
            <Text style={[styles.catRange, { color: C.subText }]}>18.5 - 24.9</Text>
          </View>
          <View style={[styles.catDivider, { backgroundColor: C.inputBorder }]} />
          
          <View style={styles.catRow}>
            <View style={styles.catLeft}>
              <View style={[styles.catDot, { backgroundColor: '#F59E0B' }]} />
              <Text style={[styles.catName, { color: C.text, fontFamily: theme.fonts?.medium }]}>Overweight</Text>
            </View>
            <Text style={[styles.catRange, { color: C.subText }]}>25.0 - 29.9</Text>
          </View>
          <View style={[styles.catDivider, { backgroundColor: C.inputBorder }]} />

          <View style={styles.catRow}>
            <View style={styles.catLeft}>
              <View style={[styles.catDot, { backgroundColor: '#EF4444' }]} />
              <Text style={[styles.catName, { color: C.text, fontFamily: theme.fonts?.medium }]}>Obese</Text>
            </View>
            <Text style={[styles.catRange, { color: C.subText }]}>&ge; 30.0</Text>
          </View>
        </View>

      </ScrollView>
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
  scroll: { paddingHorizontal: wp('5%'), paddingBottom: hp('6%'), paddingTop: hp('1%') },

  // Dial Card
  dialCard: {
    borderRadius: wp('5%'),
    padding: wp('6%'),
    marginBottom: hp('3%'),
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  scoreContainer: { alignItems: 'center', marginBottom: hp('4%') },
  scoreValue: { fontSize: wp('15%'), letterSpacing: -2 },
  scoreLabel: { fontSize: wp('4.5%'), marginTop: -hp('1%'), textTransform: 'uppercase', letterSpacing: 1 },
  loadingContainer: { paddingVertical: hp('5%'), alignItems: 'center' },
  loadingText: { fontSize: wp('4%') },

  // Gauge
  gaugeContainer: { position: 'relative', marginBottom: hp('4%') },
  gaugeTrackRow: { flexDirection: 'row', height: hp('1.5%'), width: '100%' },
  gaugeSegment: { flex: 1, marginHorizontal: 1 },
  
  markerContainer: {
    position: 'absolute',
    top: -hp('1.5%'),
    marginLeft: -wp('2.5%'), // center over the line
    alignItems: 'center',
  },
  markerThumb: { width: wp('5%'), height: wp('5%'), borderRadius: wp('2.5%'), borderWidth: 3 },
  markerArrow: { width: 0, height: 0, borderLeftWidth: wp('1.5%'), borderRightWidth: wp('1.5%'), borderTopWidth: wp('2%'), borderStyle: 'solid', backgroundColor: 'transparent', borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: 'transparent' }, // Placeholder for actual arrow styling if desired

  gaugeLabels: { flexDirection: 'row', justifyContent: 'space-around', marginTop: hp('1%'), paddingHorizontal: wp('5%') },
  gaugeLabelText: { fontSize: wp('3%') },

  // Stats Row
  statsRow: { flexDirection: 'row', borderRadius: wp('3%'), paddingVertical: hp('1.5%'), marginTop: hp('1%') },
  statBox: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: '80%', alignSelf: 'center' },
  statTitle: { fontSize: wp('3.5%'), marginBottom: hp('0.5%') },
  statValue: { fontSize: wp('4.2%') },

  // Info Sections
  sectionTitle: { fontSize: wp('4.5%'), marginBottom: hp('1.5%'), marginLeft: wp('1%') },
  infoCard: { padding: wp('5%'), borderRadius: wp('4%'), borderWidth: 1 },
  infoHeader: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), marginBottom: hp('1%') },
  infoCardTitle: { fontSize: wp('4%') },
  infoCardText: { fontSize: wp('3.8%'), lineHeight: hp('2.8%') },

  // Categories
  categoryList: { paddingHorizontal: wp('5%'), paddingVertical: hp('1%'), borderRadius: wp('4%'), borderWidth: 1 },
  catRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: hp('2%') },
  catLeft: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  catDot: { width: wp('3%'), height: wp('3%'), borderRadius: wp('1.5%') },
  catName: { fontSize: wp('4%') },
  catRange: { fontSize: wp('4%'), fontFamily: 'Courier' }, // monospace for numbers
  catDivider: { height: StyleSheet.hairlineWidth, width: '100%' },
});

export default BMICalculatorScreen;
