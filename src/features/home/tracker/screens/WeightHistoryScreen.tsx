import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  FlatList, ActivityIndicator, ScrollView, Dimensions, TextInput
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import {
  ChevronLeft, Scale, ArrowDown, ArrowUp, TrendingDown,
  TrendingUp, BarChart2, Calendar, Minus, Pencil, Trash2
, Maximize
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useTranslation } from 'react-i18next';

import { useAppTheme } from '../../../../theme/ThemeContext';
import { getWeightHistoryAll } from '../services/trackerService';
import { database } from '../../../../database';
import User from '../../../../database/models/User';
import { UnitHelper } from '../../../../utils/UnitHelper';
import { Q } from '@nozbe/watermelondb';
 import auth from '@react-native-firebase/auth';
import AppAlert from '../../../../components/AppAlert';
import DatePicker from 'react-native-date-picker';
import { logWeight, deleteWeight } from '../services/trackerService';

const WEIGHT_COLOR = '#fb5726';
const { width: SCREEN_W } = Dimensions.get('window');

// ── Date helpers ─────────────────────────────────────────────────────────────
const toYMD = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayYMD = () => toYMD(new Date());
const yesterdayYMD = () => { const d = new Date(); d.setDate(d.getDate() - 1); return toYMD(d); };
const weekStartYMD = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return toYMD(d); };
const monthStartYMD = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };

const formatDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const t = todayYMD(), yt = yesterdayYMD();
  if (s === t) return 'Today';
  if (s === yt) return 'Yesterday';
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

const shortDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }).slice(0, 6);
};

// ── Types ────────────────────────────────────────────────────────────────────
type WeightEntry = { weightKg: number; date: string };
type Filter = 'all' | 'week' | 'month' | '7d' | '30d' | '90d';

const applyFilter = (data: WeightEntry[], f: Filter): WeightEntry[] => {
  const t = todayYMD(), ws = weekStartYMD(), ms = monthStartYMD();
  switch (f) {
    case 'week': return data.filter(e => e.date >= ws && e.date <= t);
    case 'month': return data.filter(e => e.date >= ms && e.date <= t);
    case '7d': { const d = new Date(); d.setDate(d.getDate() - 7); return data.filter(e => e.date >= toYMD(d)); }
    case '30d': { const d = new Date(); d.setDate(d.getDate() - 30); return data.filter(e => e.date >= toYMD(d)); }
    case '90d': { const d = new Date(); d.setDate(d.getDate() - 90); return data.filter(e => e.date >= toYMD(d)); }
    default: return data;
  }
};

// ── Bar Chart ────────────────────────────────────────────────────────────────
const WeightBarChart = ({ data, C, theme, weightUnit, width, height }: { data: WeightEntry[]; C: any; theme: any; weightUnit: 'kg' | 'lbs'; width?: number; height?: number; }) => {
  const [selected, setSelected] = useState<number | null>(null);
  // Show last 14 entries, chronological order (oldest first)
  const items = useMemo(() => [...data].reverse().slice(-14), [data]);
  if (items.length === 0) return null;

  const maxV = Math.max(...items.map(i => i.weightKg));
  const minV = Math.min(...items.map(i => i.weightKg));
  const range = maxV - minV || 1;
  const actualW = width || SCREEN_W;
  const actualH = height || hp('14%');
  const barW = Math.min((actualW - wp('16%') - (items.length - 1) * 3) / items.length, wp('8%'));
  const wLabel = weightUnit === 'lbs' ? 'lbs' : 'kg';

  return (
    <View>
      {selected !== null && items[selected] && (
        <View style={[chartStyles.tooltip, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <Text style={[chartStyles.ttDate, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {formatDay(items[selected].date)}
          </Text>
          <Text style={[chartStyles.ttWeight, { color: WEIGHT_COLOR, fontFamily: theme.fonts?.black }]}>
            {Math.round(UnitHelper.weight.toDisplay(items[selected].weightKg, weightUnit) * 10) / 10} {wLabel}
          </Text>
        </View>
      )}
      <View style={[chartStyles.chartArea, { height: actualH }]}>
        {items.map((item, i) => {
          const pct = (item.weightKg - minV) / range;
          const isSel = selected === i;
          const isLatest = i === items.length - 1;
          return (
            <TouchableOpacity
              key={item.date}
              style={[chartStyles.barCol, { width: barW }]}
              onPress={() => setSelected(isSel ? null : i)}
              activeOpacity={0.8}
            >
              <View style={[chartStyles.barTrack, { backgroundColor: C.inputBorder }]}>
                <View style={[chartStyles.barFill, {
                  height: `${Math.max(pct * 100, 5)}%`,
                  backgroundColor: isSel ? '#fff' : isLatest ? WEIGHT_COLOR : WEIGHT_COLOR + '60',
                  borderRadius: 4,
                }]} />
              </View>
              <Text style={[chartStyles.barLabel, {
                color: isSel ? WEIGHT_COLOR : C.subText,
                fontFamily: theme.fonts?.medium,
              }]}>
                {shortDay(item.date)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const chartStyles = StyleSheet.create({
  tooltip: {
    alignSelf: 'center', borderRadius: wp('3%'), borderWidth: 1,
    padding: wp('3%'), marginBottom: hp('1%'), alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, elevation: 4,
  },
  ttDate: { fontSize: wp('3%') },
  ttWeight: { fontSize: wp('5.5%') },
  chartArea: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: hp('14%') },
  barCol: { alignItems: 'center', gap: hp('0.5%') },
  barTrack: { flex: 1, width: '100%', borderRadius: 4, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { width: '100%' },
  barLabel: { fontSize: wp('2.2%') },
});

// ── Stats Summary ────────────────────────────────────────────────────────────
const StatsSummary = ({ data, C, theme, t, weightUnit }: { data: WeightEntry[]; C: any; theme: any; t: any; weightUnit: 'kg' | 'lbs' }) => {
  if (data.length === 0) return null;

  const weights = data.map(e => UnitHelper.weight.toDisplay(e.weightKg, weightUnit));
  const highest = Math.round(Math.max(...weights) * 10) / 10;
  const lowest = Math.round(Math.min(...weights) * 10) / 10;
  const average = Math.round((weights.reduce((s, w) => s + w, 0) / weights.length) * 10) / 10;

  // Total change = newest - oldest
  const sorted = [...data].sort((a, b) => a.date.localeCompare(b.date));
  let totalChange = 0;
  if (sorted.length >= 2) {
    totalChange = UnitHelper.weight.toDisplay(sorted[sorted.length - 1].weightKg, weightUnit) - UnitHelper.weight.toDisplay(sorted[0].weightKg, weightUnit);
  }
  const changeStr = totalChange === 0 ? '0.0' : (totalChange > 0 ? '+' : '') + totalChange.toFixed(1);
  const wLabel = weightUnit === 'lbs' ? t('WeightSettings.lbs', 'lbs') : t('WeightTracker.kg', 'kg');

  const cards = [
    { label: t('WeightTracker.stats.highest', 'Highest'), value: `${highest} ${wLabel}`, color: '#EF4444', icon: <ArrowUp size={wp('4%')} color="#EF4444" /> },
    { label: t('WeightTracker.stats.lowest', 'Lowest'), value: `${lowest} ${wLabel}`, color: '#10B981', icon: <ArrowDown size={wp('4%')} color="#10B981" /> },
    { label: t('WeightTracker.stats.average', 'Average'), value: `${average} ${wLabel}`, color: '#3B82F6', icon: <Minus size={wp('4%')} color="#3B82F6" /> },
    { label: t('WeightTracker.stats.totalChange', 'Total Change'), value: `${changeStr} ${wLabel}`, color: totalChange <= 0 ? '#10B981' : '#EF4444', icon: totalChange <= 0 ? <TrendingDown size={wp('4%')} color="#10B981" /> : <TrendingUp size={wp('4%')} color="#EF4444" /> },
  ];

  return (
    <View style={statsStyles.grid}>
      {cards.map((c, i) => (
        <View key={i} style={[statsStyles.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <View style={[statsStyles.iconCircle, { backgroundColor: c.color + '18' }]}>{c.icon}</View>
          <Text style={[statsStyles.value, { color: C.text, fontFamily: theme.fonts?.black }]}>{c.value}</Text>
          <Text style={[statsStyles.label, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{c.label}</Text>
        </View>
      ))}
    </View>
  );
};

const statsStyles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: wp('2.5%'), paddingHorizontal: wp('5%'), marginBottom: hp('2%') },
  card: {
    width: (SCREEN_W - wp('5%') * 2 - wp('2.5%')) / 2 - 1,
    borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%'),
    alignItems: 'center', gap: hp('0.4%'),
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  iconCircle: { width: wp('9%'), height: wp('9%'), borderRadius: wp('4.5%'), alignItems: 'center', justifyContent: 'center', marginBottom: hp('0.3%') },
  value: { fontSize: wp('4.5%'), textAlign: 'center' },
  label: { fontSize: wp('3%'), textAlign: 'center' },
});

// ── History Row ──────────────────────────────────────────────────────────────
const HistoryRow = React.memo(({ entry, prevEntry, C, theme, weightUnit, t, onEdit, onDelete }: { entry: WeightEntry; prevEntry?: WeightEntry; C: any; theme: any; weightUnit: 'kg' | 'lbs'; t: any; onEdit: (entry: WeightEntry) => void; onDelete: (entry: WeightEntry) => void }) => {
  let diff = 0;
  if (prevEntry) {
    diff = UnitHelper.weight.toDisplay(entry.weightKg, weightUnit) - UnitHelper.weight.toDisplay(prevEntry.weightKg, weightUnit);
  }
  const isDown = diff < 0;
  const isUp = diff > 0;
  const diffStr = diff === 0 ? '0.0' : diff.toFixed(1);
  const currentVal = Math.round(UnitHelper.weight.toDisplay(entry.weightKg, weightUnit) * 10) / 10;
  const wLabel = weightUnit === 'lbs' ? t('WeightSettings.lbs', 'lbs') : t('WeightTracker.kg', 'kg');

  return (
    <View style={[rowStyles.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
      <View style={rowStyles.left}>
        <View style={[rowStyles.iconCircle, { backgroundColor: WEIGHT_COLOR + '18' }]}>
          <Scale size={wp('4.5%')} color={WEIGHT_COLOR} />
        </View>
        <View style={rowStyles.info}>
          <Text style={[rowStyles.weight, { color: C.text, fontFamily: theme.fonts?.bold }]}>{currentVal} {wLabel}</Text>
          <Text style={[rowStyles.date, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{formatDay(entry.date)}</Text>
        </View>
      </View>
      {prevEntry && (
        <View style={[rowStyles.badge, { backgroundColor: isDown ? '#10B98118' : isUp ? '#EF444418' : C.inputBorder + '40' }]}>
          {isDown ? <ArrowDown size={wp('3.5%')} color="#10B981" /> : isUp ? <ArrowUp size={wp('3.5%')} color="#EF4444" /> : <Minus size={wp('3.5%')} color={C.subText} />}
          <Text style={[rowStyles.diffText, {
            color: isDown ? '#10B981' : isUp ? '#EF4444' : C.subText,
            fontFamily: theme.fonts?.bold,
          }]}>
            {isUp ? '+' : ''}{diffStr} {wLabel}
          </Text>
        </View>
      )}
      <View style={rowStyles.actions}>
        <TouchableOpacity style={rowStyles.actionBtn} onPress={() => onEdit(entry)} hitSlop={{top:10,bottom:10,left:10,right:10}}>
          <Pencil size={wp('4%')} color={C.subText} />
        </TouchableOpacity>
        <TouchableOpacity style={rowStyles.actionBtn} onPress={() => onDelete(entry)} hitSlop={{top:10,bottom:10,left:10,right:10}}>
          <Trash2 size={wp('4%')} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </View>
  );
});

const rowStyles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%'),
    marginHorizontal: wp('5%'), marginBottom: hp('1.2%'),
    shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 6, elevation: 1,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: wp('3%') },
  iconCircle: { width: wp('10%'), height: wp('10%'), borderRadius: wp('5%'), alignItems: 'center', justifyContent: 'center' },
  info: { gap: hp('0.3%') },
  weight: { fontSize: wp('4.5%') },
  date: { fontSize: wp('3.2%') },
  badge: { flexDirection: 'row', alignItems: 'center', gap: wp('1%'), paddingHorizontal: wp('2.5%'), paddingVertical: hp('0.5%'), borderRadius: wp('3%') },
  diffText: { fontSize: wp('3.2%') },
  actions: { flexDirection: 'row', gap: wp('2%') },
  actionBtn: { padding: wp('1.5%') }
});

// ── Filters ──────────────────────────────────────────────────────────────────
const FILTERS: { key: Filter; labelKey: string; fallback: string }[] = [
  { key: 'all',   labelKey: 'WeightTracker.filters.all',   fallback: 'All' },
  { key: 'week',  labelKey: 'WeightTracker.filters.week',  fallback: 'This Week' },
  { key: 'month', labelKey: 'WeightTracker.filters.month', fallback: 'This Month' },
  { key: '7d',    labelKey: 'WeightTracker.filters.d7',    fallback: '7 Days' },
  { key: '30d',   labelKey: 'WeightTracker.filters.d30',   fallback: '30 Days' },
  { key: '90d',   labelKey: 'WeightTracker.filters.d90',   fallback: '90 Days' },
];

// ── Main Screen ──────────────────────────────────────────────────────────────
const WeightHistoryScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const [allData, setAllData] = useState<WeightEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [deleteEntry, setDeleteEntry] = useState<WeightEntry | null>(null);
  const [editEntry, setEditEntry] = useState<WeightEntry | null>(null);
  const [editWeight, setEditWeight] = useState('');
  
  // AppAlert State
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean; title: string; message: string; variant: 'info' | 'error' | 'success'; icon: 'info' | 'error' | 'success';
  }>({ visible: false, title: '', message: '', variant: 'info', icon: 'info' });

  const showAlert = (title: string, message: string, variant: 'info' | 'error' | 'success' = 'info') => {
    setAlertConfig({ visible: true, title, message, variant, icon: variant });
  };
  const closeAlert = () => setAlertConfig(prev => ({ ...prev, visible: false }));

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getWeightHistoryAll();
      setAllData(data);
      const uid = auth().currentUser?.uid;
      if (uid) {
        const users = await database.get<User>('users')
          .query(Q.where('firebase_uid', uid))
          .fetch();
        if (users.length > 0) {
          setWeightUnit((users[0].weightUnit as 'kg' | 'lbs') || 'kg');
        }
      }
    } catch (e) { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => applyFilter(allData, filter), [allData, filter]);

  const ListHeader = useMemo(() => (
    <View>
      {/* Bar Chart */}
      {allData.length > 0 && (
        <View style={[s.chartCard, { backgroundColor: C.card, borderColor: C.inputBorder, marginHorizontal: wp('5%'), marginBottom: hp('2%') }]}>
          <View style={[s.chartHeader, { justifyContent: 'space-between' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: wp('2%') }}>
              <BarChart2 size={wp('4.5%')} color={WEIGHT_COLOR} />
              <Text style={[s.chartTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WeightTracker.history', 'History')}</Text>
            </View>
            <TouchableOpacity onPress={() => setIsFullscreen(true)} style={{ padding: wp('1%') }}>
              <Maximize size={wp('4.5%')} color={C.subText} />
            </TouchableOpacity>
          </View>
          <WeightBarChart data={allData} C={C} theme={theme} weightUnit={weightUnit} />
        </View>
      )}

      {/* Stats */}
      <StatsSummary data={filtered} C={C} theme={theme} t={t} weightUnit={weightUnit} />

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[s.chip, {
              backgroundColor: filter === f.key ? WEIGHT_COLOR : C.card,
              borderColor: filter === f.key ? WEIGHT_COLOR : C.inputBorder,
            }]}
          >
            <Text style={[s.chipText, {
              color: filter === f.key ? '#fff' : C.subText,
              fontFamily: theme.fonts?.bold,
            }]}>{t(f.labelKey, f.fallback)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      
      <FullscreenChartModal
        visible={isFullscreen}
        onClose={() => setIsFullscreen(false)}
        title={t('WeightTracker.history', 'History')}
        theme={theme}
      >
        <WeightBarChart data={allData} C={C} theme={theme} weightUnit={weightUnit} width={hp('80%')} height={wp('90%')} />
      </FullscreenChartModal>

      {/* Count */}
      <Text style={[s.countLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
        {filtered.length} {filtered.length === 1 ? t('WeightTracker.entryLogged', 'entry logged') : t('WeightTracker.entriesLogged', 'entries logged')}
      </Text>
    </View>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [allData, filtered, filter, C, theme, t, weightUnit]);

  return (
    <View style={[s.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('2%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <LinearGradient colors={[WEIGHT_COLOR + '18', 'transparent']} style={{ paddingBottom: hp('1%') }}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.hBtn}>
            <ChevronLeft size={wp('6%')} color={C.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[s.hTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WeightTracker.weightHistory', 'Weight History')}</Text>
          </View>
          <View style={[s.hBtn, { backgroundColor: WEIGHT_COLOR + '20', borderRadius: wp('5%') }]}>
            <Scale size={wp('5%')} color={WEIGHT_COLOR} />
          </View>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={WEIGHT_COLOR} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, i) => item.date + i}
          renderItem={({ item, index }) => {
            // prevEntry = older entry = next in the array (sorted newest first)
            const prevEntry = filtered[index + 1];
            return <HistoryRow 
              entry={item} 
              prevEntry={prevEntry} 
              C={C} 
              theme={theme} 
              weightUnit={weightUnit} 
              t={t} 
              onEdit={e => {
                setEditEntry(e);
                setEditWeight(UnitHelper.weight.toDisplay(e.weightKg, weightUnit).toString());
              }}
              onDelete={e => setDeleteEntry(e)}
            />;
          }}
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={
            <View style={s.center}>
              <Scale size={wp('16%')} color={WEIGHT_COLOR + '40'} />
              <Text style={[s.emptyTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>
                {t('WeightTracker.noHistory', 'No weight entries yet')}
              </Text>
              <Text style={[s.emptySub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                {t('WeightTracker.noHistoryDesc', 'Start tracking your weight to see your progress here.')}
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: hp('8%') }}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
        />
      )}

      {/* Delete Confirmation Alert */}
      <AppAlert
        visible={!!deleteEntry}
        title={t('WeightTracker.deleteConfirmTitle', 'Delete Weight')}
        message={t('WeightTracker.deleteConfirmMsg', 'Are you sure you want to delete this weight entry?')}
        variant="warning"
        icon="warning"
        onClose={() => setDeleteEntry(null)}
        actions={[
          { label: t('common.cancel', 'Cancel'), onPress: () => setDeleteEntry(null), type: 'secondary' },
          { 
            label: t('common.delete', 'Delete'), 
            onPress: async () => {
              if (deleteEntry) {
                await deleteWeight(deleteEntry.date);
                setDeleteEntry(null);
                load();
              }
            }, 
            type: 'danger' 
          }
        ]}
      />

      {/* Edit Modal (using AppAlert with custom body or just native UI) */}
      <AppAlert
        visible={!!editEntry}
        title={t('WeightTracker.editWeight', 'Edit Weight')}
        message={t('WeightTracker.editWeightMsg', 'Update your weight for ') + (editEntry ? formatDay(editEntry.date) : '')}
        variant="info"
        icon="info"
        onClose={() => setEditEntry(null)}
        actions={[
          { label: t('common.cancel', 'Cancel'), onPress: () => setEditEntry(null), type: 'secondary' },
          { 
            label: t('common.save', 'Save'), 
            onPress: async () => {
              if (editEntry) {
                const inputValue = parseFloat(editWeight);
                const kg = UnitHelper.weight.toKg(inputValue, weightUnit);
                if (isNaN(kg) || kg < 20 || kg > 300) {
                  setEditEntry(null);
                  setTimeout(() => showAlert(t('WeightTracker.invalidWeight', 'Invalid Weight'), t('WeightTracker.invalidWeightMsg', 'Please enter a valid weight.'), 'error'), 500);
                  return;
                }
                await logWeight(kg, editEntry.date);
                setEditEntry(null);
                load();
              }
            }, 
            type: 'primary' 
          }
        ]}
        customBody={
          <View style={{ marginTop: 15 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.inputBorder, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10 }}>
              <TextInput
                style={{ flex: 1, fontSize: 18, color: C.text, fontFamily: theme.fonts?.bold }}
                value={editWeight}
                onChangeText={setEditWeight}
                keyboardType="decimal-pad"
                autoFocus
              />
              <Text style={{ fontSize: 16, color: C.subText, fontFamily: theme.fonts?.medium }}>{weightUnit === 'lbs' ? 'lbs' : 'kg'}</Text>
            </View>
          </View>
        }
      />
      
      {/* Validation Alert */}
      <AppAlert
        visible={alertConfig.visible}
        onClose={closeAlert}
        title={alertConfig.title}
        message={alertConfig.message}
        variant={alertConfig.variant}
        icon={alertConfig.icon}
        actions={[{ label: t('common.ok', 'OK'), onPress: closeAlert, type: 'primary' }]}
      />

    </View>
  );
};

const s = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: wp('5%'), paddingBottom: hp('1.5%'),
  },
  hBtn: { width: wp('10%'), height: wp('10%'), alignItems: 'center', justifyContent: 'center' },
  hTitle: { fontSize: wp('5%') },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: hp('1.5%'), padding: wp('8%') },
  emptyTitle: { fontSize: wp('5%'), textAlign: 'center' },
  emptySub: { fontSize: wp('4%'), textAlign: 'center', lineHeight: wp('6%') },
  chartCard: {
    borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%'),
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  chartHeader: { flexDirection: 'row', alignItems: 'center', gap: wp('2%'), marginBottom: hp('1.5%') },
  chartTitle: { fontSize: wp('4.5%') },
  filterRow: { paddingHorizontal: wp('5%'), gap: wp('2%'), paddingBottom: hp('1%') },
  chip: { paddingHorizontal: wp('4%'), paddingVertical: hp('0.8%'), borderRadius: wp('3%'), borderWidth: 1 },
  chipText: { fontSize: wp('3.5%') },
  countLabel: { fontSize: wp('3.5%'), paddingHorizontal: wp('5%'), marginBottom: hp('1%') },
});

export default WeightHistoryScreen;
