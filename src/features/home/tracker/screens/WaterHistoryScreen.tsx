import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  ScrollView, FlatList, Modal, TextInput, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, SlidersHorizontal, X, Calendar, Droplets, Pencil, Trash2, MoreVertical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../../theme/ThemeContext';
import { getAllWaterLogs, deleteWaterLog, editWaterLog } from '../services/trackerService';
import AppAlert from '../../../../components/AppAlert';
import { useWaterSettingsStore } from '../store/useWaterSettingsStore';
import { formatWaterUnit, getUnitLabel, convertWaterFromMl, convertWaterToMl } from '../../../../utils/waterUnitConverter';
import {
  Skeleton,
  SkeletonGroup,
} from 'react-native-shimmer-skeleton';// ── helpers ──────────────────────────────────────────────────────────────────
const toLocalYMD = (d: Date) => {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getDateNDaysAgo = (n: number) => {
  const d = new Date(); d.setDate(d.getDate() - n); d.setHours(0, 0, 0, 0);
  return toLocalYMD(d);
};

const formatHeaderDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-');
  const date = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  const fmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  if (date.toDateString() === today.toDateString()) return `Today · ${fmt.format(date)}`;
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday · ${fmt.format(date)}`;
  return fmt.format(date);
};

const formatDisplayDate = (dateStr: string) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return new Date(parseInt(y), parseInt(m) - 1, parseInt(d))
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const CHIPS_IDS = ['all','today','yesterday','week','month','custom'] as const;
type FilterChip = typeof CHIPS_IDS[number];

const PAGE_SIZE = 7;
const WATER_BLUE = '#3B82F6';

// ── skeleton placeholder ──────────────────────────────────────────────────────
const HistorySkeleton = ({ isDark }: { isDark: boolean }) => {
  const baseColor = isDark ? '#1e2535' : '#E2E8F0';
  const highlightColor = isDark ? '#2a3347' : '#F8FAFC';
  const common = { baseColor, highlightColor, animation: 'shimmer' as const };

  return (
    <SkeletonGroup loading stagger={60}>
      {/* Summary bar skeleton */}
      <View style={sk.summaryBar}>
        {[1, 2, 3, 4].map(i => (
          <View key={i} style={sk.summaryItem}>
            <Skeleton {...common} width={wp('10%')} height={wp('5%')} borderRadius={6} />
            <Skeleton {...common} variant="text" width={wp('8%')} style={{ marginTop: 4 }} />
          </View>
        ))}
      </View>

      {/* Group skeletons */}
      {[1, 2, 3].map(g => (
        <View key={g} style={sk.group}>
          {/* Date header */}
          <View style={sk.groupHeader}>
           <Skeleton {...common} variant="text" width={wp('40%')} />
<Skeleton {...common} width={wp('14%')} height={wp('5%')} borderRadius={12} />
          </View>
          {/* Log rows */}
          <View style={sk.card}>
            {[1, 2, 3].map(r => (
              <View key={r} style={[sk.row, r < 3 && sk.rowBorder]}>
                <Skeleton {...common} variant="circle" width={wp('11%')} height={wp('11%')} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Skeleton {...common} variant="text" width={wp('28%')} />
                  <Skeleton {...common} variant="text" width={wp('40%')} />
                </View>
                <Skeleton {...common} width={wp('14%')} height={wp('5%')} borderRadius={8} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
};

// ── main screen ────────────────────────────────────────────────────────────────
const WaterHistoryScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';
  const { cupUnit } = useWaterSettingsStore();

  const CHIPS: { id: FilterChip; label: string }[] = [
    { id: 'all',       label: t('WaterTracker.history.filterAll') },
    { id: 'today',     label: t('WaterTracker.history.filterToday') },
    { id: 'yesterday', label: t('WaterTracker.history.filterYesterday') },
    { id: 'week',      label: t('WaterTracker.history.filterWeek') },
    { id: 'month',     label: t('WaterTracker.history.filterMonth') },
    { id: 'custom',    label: `📅 ${t('WaterTracker.history.filterRange')}` },
  ];

  const [allLogs, setAllLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterChip>('all');

  // Custom range state
  const [showRangeModal, setShowRangeModal] = useState(false);
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');

  // Edit / Delete state
  const [actionLog, setActionLog] = useState<any | null>(null);
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editMl, setEditMl] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setPage(1); // reset to first page on reload
    const data = await getAllWaterLogs();
    setAllLogs(data);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // reset page when filter changes
  const resetPage = useCallback(() => setPage(1), []);

  // ── filter logic ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const todayStr = toLocalYMD(new Date());
    const yStr = getDateNDaysAgo(1);
    const startOfWeek = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return toLocalYMD(d); })();
    const startOfMonth = (() => { const d = new Date(); d.setDate(1); return toLocalYMD(d); })();

    return allLogs.filter(log => {
      switch (activeFilter) {
        case 'today':     return log.dateStr === todayStr;
        case 'yesterday': return log.dateStr === yStr;
        case 'week':      return log.dateStr >= startOfWeek && log.dateStr <= todayStr;
        case 'month':     return log.dateStr >= startOfMonth && log.dateStr <= todayStr;
        case 'custom':
          if (!appliedFrom && !appliedTo) return true;
          if (appliedFrom && appliedTo) return log.dateStr >= appliedFrom && log.dateStr <= appliedTo;
          if (appliedFrom) return log.dateStr >= appliedFrom;
          return log.dateStr <= appliedTo;
        default: return true;
      }
    });
  }, [allLogs, activeFilter, appliedFrom, appliedTo]);

  const groupedLogs = useMemo(() => {
    const groups: { [k: string]: any[] } = {};
    filtered.forEach(log => {
      if (!groups[log.dateStr]) groups[log.dateStr] = [];
      groups[log.dateStr].push(log);
    });
    return Object.keys(groups).sort((a, b) => b.localeCompare(a)).map(dateStr => ({
      dateStr, label: formatHeaderDate(dateStr),
      logs: groups[dateStr],
      totalMl: groups[dateStr].reduce((s: number, l: any) => s + l.ml, 0),
    }));
  }, [filtered]);

  // ── pagination ───────────────────────────────────────────────────────────
  const visibleGroups = useMemo(() => groupedLogs.slice(0, page * PAGE_SIZE), [groupedLogs, page]);
  const hasMore = visibleGroups.length < groupedLogs.length;

  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    // small delay for smooth UX feel
    setTimeout(() => {
      setPage(p => p + 1);
      setLoadingMore(false);
    }, 350);
  }, [loadingMore, hasMore]);

  const totalMl = filtered.reduce((s, l) => s + l.ml, 0);
  const avgMl = groupedLogs.length > 0 ? Math.round(totalMl / groupedLogs.length) : 0;

  const applyRange = () => {
    setAppliedFrom(rangeFrom); setAppliedTo(rangeTo);
    setShowRangeModal(false); setActiveFilter('custom'); resetPage();
  };

  const clearRange = () => {
    setRangeFrom(''); setRangeTo(''); setAppliedFrom(''); setAppliedTo('');
    resetPage();
  };

  const handleChipPress = (id: FilterChip) => {
    if (id === 'custom') { setShowRangeModal(true); return; }
    setActiveFilter(id); clearRange();
  };

  // ── edit / delete handlers ──────────────────────────────────────────────
  const openActionSheet = (log: any) => {
    setActionLog(log);
    setShowActionSheet(true);
  };

  const handleDelete = () => {
    setShowActionSheet(false);
    // Small delay so action sheet fully closes before alert opens
    setTimeout(() => setShowDeleteAlert(true), 200);
  };

  const confirmDelete = async () => {
    setShowDeleteAlert(false);
    await deleteWaterLog(actionLog.id);
    setAllLogs(prev => prev.filter(l => l.id !== actionLog.id));
  };

  const handleEditOpen = () => {
    setShowActionSheet(false);
    const converted = convertWaterFromMl(actionLog?.ml ?? 0, cupUnit);
    const displayValue = cupUnit === 'liter' ? converted.toFixed(2) : Math.round(converted).toString();
    setEditMl(displayValue);
    setShowEditModal(true);
  };

  const handleEditSave = async () => {
    const editVal = parseFloat(editMl);
    if (isNaN(editVal) || editVal <= 0) return;
    const newMl = Math.round(convertWaterToMl(editVal, cupUnit));
    setEditSaving(true);
    await editWaterLog(
      actionLog.id, newMl,
      actionLog.drinkName, actionLog.drinkEmoji,
      actionLog.hydrationPct, actionLog.timeStr,
    );
    setAllLogs(prev => prev.map(l =>
      l.id === actionLog.id ? { ...l, ml: newMl } : l
    ));
    setEditSaving(false);
    setShowEditModal(false);
  };

  return (
    <View style={[s.container, { backgroundColor: C.background, paddingTop: Math.max(insets.top, hp('3%')) }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ChevronLeft size={wp('6%')} color={C.text} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.history.title')}</Text>
        <TouchableOpacity style={s.iconBtn} onPress={() => setShowRangeModal(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <SlidersHorizontal size={wp('5%')} color={activeFilter === 'custom' ? WATER_BLUE : C.text} />
        </TouchableOpacity>
      </View>

      {/* Filter chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chipRow}>
        {CHIPS.map(chip => {
          const isActive = activeFilter === chip.id;
          return (
            <TouchableOpacity
              key={chip.id}
              onPress={() => handleChipPress(chip.id)}
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              style={[s.chip, { backgroundColor: isActive ? WATER_BLUE : C.card, borderColor: isActive ? WATER_BLUE : C.inputBorder }]}
            >
              <Text style={[s.chipText, { color: isActive ? '#fff' : C.text, fontFamily: isActive ? theme.fonts?.bold : theme.fonts?.medium }]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Custom range banner */}
      {activeFilter === 'custom' && (appliedFrom || appliedTo) && (
        <View style={[s.rangeBanner, { backgroundColor: WATER_BLUE + '12', borderColor: WATER_BLUE + '30' }]}>
          <Calendar size={wp('3.5%')} color={WATER_BLUE} />
          <Text style={[s.rangeBannerText, { color: WATER_BLUE, fontFamily: theme.fonts?.medium }]}>
            {appliedFrom ? formatDisplayDate(appliedFrom) : t('WaterTracker.history.rangeStart')} → {appliedTo ? formatDisplayDate(appliedTo) : t('WaterTracker.history.rangeEnd')}
          </Text>
          <TouchableOpacity onPress={() => { clearRange(); setActiveFilter('all'); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <X size={wp('3.5%')} color={WATER_BLUE} />
          </TouchableOpacity>
        </View>
      )}

      {/* Log groups — FlatList with pagination */}
      <FlatList
        data={loading ? [] : visibleGroups}
        keyExtractor={item => item.dateStr}
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        ListHeaderComponent={
          <>
            {/* Initial skeleton */}
            {loading && <HistorySkeleton isDark={isDark} />}

            {/* Summary bar */}
            {!loading && filtered.length > 0 && (
              <View style={[s.summaryBar, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
                {[
                  { value: formatWaterUnit(totalMl, cupUnit), label: t('WaterTracker.history.totalLabel'), color: WATER_BLUE },
                  { value: `${groupedLogs.length}`, label: t('WaterTracker.history.daysLabel'), color: C.text },
                  { value: formatWaterUnit(avgMl, cupUnit), label: t('WaterTracker.history.avgLabel'), color: C.text },
                  { value: `${filtered.length}`, label: t('WaterTracker.history.drinksLabel'), color: C.text },
                ].map((item, i, arr) => (
                  <React.Fragment key={i}>
                    <View style={s.summaryItem}>
                      <Text style={[s.summaryValue, { color: item.color, fontFamily: theme.fonts?.black }]}>{item.value}</Text>
                      <Text style={[s.summaryLabel, { color: C.subText }]}>{item.label}</Text>
                    </View>
                    {i < arr.length - 1 && <View style={[s.summaryDivider, { backgroundColor: C.inputBorder }]} />}
                  </React.Fragment>
                ))}
              </View>
            )}
          </>
        }
        renderItem={({ item: group }) => (
          <View style={s.groupContainer}>
            <View style={s.groupHeader}>
              <Text style={[s.groupLabel, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{group.label}</Text>
              <View style={[s.dayTotalBadge, { backgroundColor: WATER_BLUE + '15' }]}>
                <Droplets size={wp('3%')} color={WATER_BLUE} />
                <Text style={[s.dayTotal, { color: WATER_BLUE, fontFamily: theme.fonts?.bold }]}>
                  {formatWaterUnit(group.totalMl, cupUnit)}
                </Text>
              </View>
            </View>
            <View style={[s.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
              {group.logs.map((l: any, i: number) => {
                const waterEquiv = Math.round(l.ml * l.hydrationPct / 100);
                return (
                  <TouchableOpacity
                    key={i}
                    activeOpacity={0.85}
                    onLongPress={() => openActionSheet(l)}
                    delayLongPress={400}
                    style={[s.logRow, i !== group.logs.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.inputBorder }]}
                  >
                    <View style={[s.logIcon, { backgroundColor: WATER_BLUE + '18' }]}>
                      <Text style={{ fontSize: wp('5.5%') }}>{l.drinkEmoji}</Text>
                    </View>
                    <View style={s.logInfo}>
                      <Text style={[s.logName, { color: C.text, fontFamily: theme.fonts?.bold }]}>{l.drinkName}</Text>
                      <Text style={[s.logTime, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                        {l.timeStr}{l.hydrationPct < 100 ? `  ·  💧 ${formatWaterUnit(waterEquiv, cupUnit)} water` : ''}
                      </Text>
                    </View>
                    <Text style={[s.logMl, { color: C.text, fontFamily: theme.fonts?.black }]}>
                      {cupUnit === 'liter' ? convertWaterFromMl(l.ml, cupUnit).toFixed(2) : Math.round(convertWaterFromMl(l.ml, cupUnit))}
                      <Text style={[s.logUnit, { color: C.subText }]}> {getUnitLabel(cupUnit)}</Text>
                    </Text>
                    <TouchableOpacity
                      onPress={() => openActionSheet(l)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={s.moreBtn}
                    >
                      <MoreVertical size={wp('4.5%')} color={C.subText} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
        ListFooterComponent={
          <>
            {/* Load-more skeleton */}
            {loadingMore && (
              <View style={s.loadMoreWrap}>
                {[1, 2].map(i => (
                  <View key={i} style={s.loadMoreRow}>
                    <Skeleton variant="circle" width={wp('11%')} height={wp('11%')} baseColor={isDark ? '#1e2535' : '#E2E8F0'} highlightColor={isDark ? '#2a3347' : '#F8FAFC'} />
                    <View style={{ flex: 1, gap: 6 }}>
                      <Skeleton variant="text" width={wp('28%')} baseColor={isDark ? '#1e2535' : '#E2E8F0'} highlightColor={isDark ? '#2a3347' : '#F8FAFC'} />
                      <Skeleton variant="text" width={wp('40%')} baseColor={isDark ? '#1e2535' : '#E2E8F0'} highlightColor={isDark ? '#2a3347' : '#F8FAFC'} />
                    </View>
                    <Skeleton width={wp('14%')} height={wp('5%')} borderRadius={8} baseColor={isDark ? '#1e2535' : '#E2E8F0'} highlightColor={isDark ? '#2a3347' : '#F8FAFC'} />
                  </View>
                ))}
              </View>
            )}

            {/* End of list indicator */}
            {!loading && !loadingMore && groupedLogs.length > 0 && !hasMore && (
              <View style={s.endWrap}>
                <View style={[s.endLine, { backgroundColor: C.inputBorder }]} />
                <Text style={[s.endText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WaterTracker.history.allDaysShown', { count: groupedLogs.length })}</Text>
                <View style={[s.endLine, { backgroundColor: C.inputBorder }]} />
              </View>
            )}

            {!loading && groupedLogs.length === 0 && (
              <View style={s.emptyWrap}>
                <Text style={{ fontSize: wp('12%') }}>💧</Text>
                <Text style={[s.emptyTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>{t('WaterTracker.history.noLogsTitle')}</Text>
                <Text style={[s.emptyText, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                  {activeFilter === 'all' ? t('WaterTracker.history.noLogsAll') : t('WaterTracker.history.noLogsFilter')}
                </Text>
              </View>
            )}
            <View style={{ height: hp('12%') }} />
          </>
        }
      />

      {/* Custom Date Range Modal */}
      <Modal visible={showRangeModal} transparent animationType="slide" onRequestClose={() => setShowRangeModal(false)}>
        <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowRangeModal(false)} />
        <View style={[s.modalCard, { backgroundColor: C.card }]}>
          <View style={[s.modalHandle, { backgroundColor: C.inputBorder }]} />
          <Text style={[s.modalTitle, { color: C.text, fontFamily: theme.fonts?.black }]}>📅 {t('WaterTracker.history.filterRange')}</Text>
          <Text style={[s.modalSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WaterTracker.history.dateFormat')}</Text>

          <Text style={[s.inputLabel, { color: C.subText, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.history.fromDate')}</Text>
          <View style={[s.inputWrap, { backgroundColor: C.background, borderColor: C.inputBorder }]}>
            <Calendar size={wp('4.5%')} color={WATER_BLUE} />
            <TextInput style={[s.textInput, { color: C.text }]} placeholder="2025-01-01" placeholderTextColor={C.subText} value={rangeFrom} onChangeText={setRangeFrom} maxLength={10} />
          </View>

          <Text style={[s.inputLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>{t('WaterTracker.history.toDate')}</Text>
          <View style={[s.inputWrap, { backgroundColor: C.background, borderColor: C.inputBorder }]}>
            <Calendar size={wp('4.5%')} color={WATER_BLUE} />
            <TextInput style={[s.textInput, { color: C.text }]} placeholder={toLocalYMD(new Date())} placeholderTextColor={C.subText} value={rangeTo} onChangeText={setRangeTo} maxLength={10} />
          </View>

          {/* Quick presets */}
          <Text style={[s.inputLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>{t('WaterTracker.history.quickPresets')}</Text>
          <View style={s.presetRow}>
            {
              [
                { label: t('WaterTracker.history.last7'),  from: getDateNDaysAgo(6),  to: toLocalYMD(new Date()) },
                { label: t('WaterTracker.history.last14'), from: getDateNDaysAgo(13), to: toLocalYMD(new Date()) },
                { label: t('WaterTracker.history.last30'), from: getDateNDaysAgo(29), to: toLocalYMD(new Date()) },
              ].map(p => (
              <TouchableOpacity key={p.label} onPress={() => { setRangeFrom(p.from); setRangeTo(p.to); }}
                style={[s.preset, { backgroundColor: WATER_BLUE + '15', borderColor: WATER_BLUE + '40' }]}>
                <Text style={[s.presetText, { color: WATER_BLUE, fontFamily: theme.fonts?.bold }]}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.modalBtns}>
            <TouchableOpacity onPress={() => { clearRange(); setShowRangeModal(false); setActiveFilter('all'); }} style={[s.modalBtn, { backgroundColor: C.inputBorder }]}>
              <Text style={[s.modalBtnText, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.history.clearBtn')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={applyRange} style={[s.modalBtn, { backgroundColor: WATER_BLUE }]}>
              <Text style={[s.modalBtnText, { color: '#fff', fontFamily: theme.fonts?.black }]}>{t('WaterTracker.history.applyBtn')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Action Sheet (Edit / Delete) ──────────────────────────── */}
      <Modal visible={showActionSheet} transparent animationType="slide" onRequestClose={() => setShowActionSheet(false)}>
        <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowActionSheet(false)} />
        <View style={[s.actionSheet, { backgroundColor: C.card }]}>
          <View style={[s.modalHandle, { backgroundColor: C.inputBorder }]} />

          {/* Entry preview */}
          {actionLog && (
            <View style={[s.actionPreview, { backgroundColor: WATER_BLUE + '12', borderColor: WATER_BLUE + '30' }]}>
              <Text style={{ fontSize: wp('7%') }}>{actionLog.drinkEmoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.actionPreviewName, { color: C.text, fontFamily: theme.fonts?.bold }]}>{actionLog.drinkName}</Text>
                <Text style={[s.actionPreviewSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
                  {formatWaterUnit(actionLog.ml, cupUnit)}  ·  {actionLog.timeStr}
                </Text>
              </View>
            </View>
          )}

          {/* Edit button */}
          <TouchableOpacity onPress={handleEditOpen} style={[s.actionBtn, { borderColor: C.inputBorder }]}>
            <View style={[s.actionIconWrap, { backgroundColor: WATER_BLUE + '15' }]}>
              <Pencil size={wp('5%')} color={WATER_BLUE} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.actionBtnLabel, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.history.editEntry')}</Text>
              <Text style={[s.actionBtnSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WaterTracker.history.changeMl')}</Text>
            </View>
          </TouchableOpacity>

          {/* Delete button */}
          <TouchableOpacity onPress={handleDelete} style={[s.actionBtn, { borderColor: C.inputBorder }]}>
            <View style={[s.actionIconWrap, { backgroundColor: '#EF444415' }]}>
              <Trash2 size={wp('5%')} color="#EF4444" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.actionBtnLabel, { color: '#EF4444', fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.history.deleteEntry')}</Text>
              <Text style={[s.actionBtnSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{t('WaterTracker.history.removeLog')}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setShowActionSheet(false)} style={[s.cancelBtn, { backgroundColor: C.inputBorder }]}>
            <Text style={[s.cancelBtnText, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.history.cancelBtn')}</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* ── Edit Modal ────────────────────────────────────────────── */}
      <Modal visible={showEditModal} transparent animationType="fade" onRequestClose={() => setShowEditModal(false)}>
        <TouchableOpacity style={s.editOverlay} activeOpacity={1} onPress={() => setShowEditModal(false)} />
        <View style={[s.editCard, { backgroundColor: C.card }]}>
          <Text style={[s.modalTitle, { color: C.text, fontFamily: theme.fonts?.black, marginBottom: hp('0.5%') }]}>
            {actionLog?.drinkEmoji}  Edit Entry
          </Text>
          <Text style={[s.modalSub, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {actionLog?.drinkName}  ·  {actionLog?.timeStr}
          </Text>

          <Text style={[s.inputLabel, { color: C.subText, fontFamily: theme.fonts?.bold, marginTop: hp('2%') }]}>{t('WaterTracker.history.amountLabel')}</Text>
          <View style={[s.inputWrap, { backgroundColor: C.background, borderColor: WATER_BLUE }]}>
            <TextInput
              style={[s.textInput, { color: C.text, fontFamily: theme.fonts?.black, fontSize: wp('5%') }]}
              value={editMl}
              onChangeText={setEditMl}
              keyboardType="numeric"
              maxLength={6}
              autoFocus
            />
            <Text style={[{ color: C.subText, fontFamily: theme.fonts?.medium, fontSize: wp('4%') }]}>{getUnitLabel(cupUnit)}</Text>
          </View>

          <View style={s.modalBtns}>
            <TouchableOpacity onPress={() => setShowEditModal(false)} style={[s.modalBtn, { backgroundColor: C.inputBorder }]}>
              <Text style={[s.modalBtnText, { color: C.text, fontFamily: theme.fonts?.bold }]}>{t('WaterTracker.history.cancelBtn')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleEditSave} disabled={editSaving} style={[s.modalBtn, { backgroundColor: WATER_BLUE, opacity: editSaving ? 0.6 : 1 }]}>
              <Text style={[s.modalBtnText, { color: '#fff', fontFamily: theme.fonts?.black }]}>
                {editSaving ? t('WaterTracker.history.saving') : t('WaterTracker.history.saveBtn')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Delete Confirmation (AppAlert) ────────────────────────── */}
      <AppAlert
        visible={showDeleteAlert}
        onClose={() => setShowDeleteAlert(false)}
        title={t('WaterTracker.history.deleteConfirmTitle')}
        message={
          actionLog
            ? t('WaterTracker.history.deleteConfirmMsg', { emoji: actionLog.drinkEmoji, name: actionLog.drinkName, ml: formatWaterUnit(actionLog.ml, cupUnit) })
            : ''
        }
        icon="error"
        variant="error"
        cancelable
        actionLayout="horizontal"
        actions={[
          {
            label: t('WaterTracker.history.cancelBtn'),
            type: 'secondary',
            onPress: () => setShowDeleteAlert(false),
          },
          {
            label: t('WaterTracker.history.deleteEntry'),
            type: 'danger',
            onPress: confirmDelete,
          },
        ]}
      />
    </View>
  );
};

export default WaterHistoryScreen;

// ── skeleton helper styles ────────────────────────────────────────────────────
const sk = StyleSheet.create({
  summaryBar: { flexDirection: 'row', marginBottom: hp('2%'), paddingVertical: hp('1.5%'), borderRadius: wp('4%') },
  summaryItem: { flex: 1, alignItems: 'center', gap: 4 },
  group: { marginBottom: hp('3%') },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('1.2%') },
  card: { borderRadius: wp('4%'), overflow: 'hidden', backgroundColor: 'transparent' },
  row: { flexDirection: 'row', alignItems: 'center', padding: wp('4%'), gap: wp('3%') },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#E5E7EB20' },
});

// ── main styles ───────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: wp('3%'), paddingBottom: hp('1.5%') },
  iconBtn: { padding: wp('2%'), borderRadius: wp('3%') },
  headerTitle: { fontSize: wp('5.5%') },

  chipScroll: { maxHeight: hp('6.5%') },
  chipRow: { paddingHorizontal: wp('4%'), gap: wp('2.5%'), paddingVertical: hp('0.8%') },
  chip: { borderRadius: wp('6%'), borderWidth: 1.5, paddingHorizontal: wp('4%'), paddingVertical: hp('0.9%') },
  chipText: { fontSize: wp('3.5%') },

  rangeBanner: {
    flexDirection: 'row', alignItems: 'center', gap: wp('2%'),
    marginHorizontal: wp('4%'), marginTop: hp('1%'), borderRadius: wp('3%'),
    borderWidth: 1, paddingHorizontal: wp('3.5%'), paddingVertical: hp('0.8%'),
  },
  rangeBannerText: { flex: 1, fontSize: wp('3.2%') },

  scroll: { paddingHorizontal: wp('4%'), paddingTop: hp('2%') },

  summaryBar: { flexDirection: 'row', borderRadius: wp('4%'), borderWidth: 1, paddingVertical: hp('1.5%'), marginBottom: hp('2%') },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: wp('4.5%') },
  summaryLabel: { fontSize: wp('2.8%'), marginTop: 2 },
  summaryDivider: { width: 1, marginVertical: hp('0.5%') },

  groupContainer: { marginBottom: hp('3%') },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: hp('1.2%'), paddingHorizontal: wp('1%') },
  groupLabel: { fontSize: wp('3.5%') },
  dayTotalBadge: { flexDirection: 'row', alignItems: 'center', gap: wp('1%'), borderRadius: wp('3%'), paddingHorizontal: wp('2.5%'), paddingVertical: hp('0.4%') },
  dayTotal: { fontSize: wp('3.2%') },

  card: { borderRadius: wp('4%'), borderWidth: 1, overflow: 'hidden' },
  logRow: { flexDirection: 'row', alignItems: 'center', padding: wp('4%'), gap: wp('3%') },
  logIcon: { width: wp('11%'), height: wp('11%'), borderRadius: wp('2.5%'), alignItems: 'center', justifyContent: 'center' },
  logInfo: { flex: 1 },
  logName: { fontSize: wp('4%'), marginBottom: hp('0.3%') },
  logTime: { fontSize: wp('3%') },
  logMl: { fontSize: wp('4.5%') },
  logUnit: { fontSize: wp('3%') },

  emptyWrap: { alignItems: 'center', marginTop: hp('8%'), gap: hp('1%') },
  emptyTitle: { fontSize: wp('5%'), marginTop: hp('1%') },
  emptyText: { fontSize: wp('3.8%'), textAlign: 'center', paddingHorizontal: wp('8%') },

  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalCard: { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: wp('7%'), borderTopRightRadius: wp('7%'), paddingHorizontal: wp('5%'), paddingBottom: hp('4%'), paddingTop: hp('1.5%') },
  modalHandle: { width: wp('10%'), height: hp('0.5%'), borderRadius: 3, alignSelf: 'center', marginBottom: hp('2%') },
  modalTitle: { fontSize: wp('5.5%'), marginBottom: hp('0.5%') },
  modalSub: { fontSize: wp('3.5%'), marginBottom: hp('2.5%') },
  inputLabel: { fontSize: wp('2.8%'), letterSpacing: 1, marginBottom: hp('0.8%') },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: wp('3%'), borderWidth: 1, borderRadius: wp('3.5%'), paddingHorizontal: wp('4%'), height: hp('6.5%') },
  textInput: { flex: 1, fontSize: wp('4%') },
  modalBtns: { flexDirection: 'row', gap: wp('3%'), marginTop: hp('3%') },
  modalBtn: { flex: 1, height: hp('6.5%'), borderRadius: wp('3.5%'), alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: wp('4%') },
  presetRow: { flexDirection: 'row', gap: wp('2.5%'), marginTop: hp('1%') },
  preset: { flex: 1, borderRadius: wp('3%'), borderWidth: 1, paddingVertical: hp('1%'), alignItems: 'center' },
  presetText: { fontSize: wp('3.2%') },

  loadMoreWrap: { paddingHorizontal: wp('4%'), paddingTop: hp('1%'), gap: hp('1.5%') },
  loadMoreRow: { flexDirection: 'row', alignItems: 'center', gap: wp('3%'), paddingVertical: hp('0.5%') },

  endWrap: { flexDirection: 'row', alignItems: 'center', gap: wp('3%'), paddingHorizontal: wp('6%'), marginTop: hp('1%'), marginBottom: hp('1%') },
  endLine: { flex: 1, height: 1 },
  endText: { fontSize: wp('3.2%') },

  moreBtn: { padding: wp('1.5%') },

  actionSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: wp('7%'), borderTopRightRadius: wp('7%'),
    paddingHorizontal: wp('5%'), paddingBottom: hp('4%'), paddingTop: hp('1.5%'),
  },
  actionPreview: {
    flexDirection: 'row', alignItems: 'center', gap: wp('3%'),
    borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%'), marginBottom: hp('2%'),
  },
  actionPreviewName: { fontSize: wp('4.2%'), marginBottom: 2 },
  actionPreviewSub: { fontSize: wp('3.2%') },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: wp('4%'),
    borderRadius: wp('4%'), borderWidth: 1, padding: wp('4%'), marginBottom: hp('1.2%'),
  },
  actionIconWrap: { width: wp('11%'), height: wp('11%'), borderRadius: wp('3%'), alignItems: 'center', justifyContent: 'center' },
  actionBtnLabel: { fontSize: wp('4.2%'), marginBottom: 2 },
  actionBtnSub: { fontSize: wp('3.2%') },
  cancelBtn: { borderRadius: wp('4%'), height: hp('6.5%'), alignItems: 'center', justifyContent: 'center', marginTop: hp('0.5%') },
  cancelBtnText: { fontSize: wp('4%') },

  editOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  editCard: {
    position: 'absolute', left: wp('5%'), right: wp('5%'),
    borderRadius: wp('5%'), padding: wp('6%'),
    elevation: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 20,
  },
});
