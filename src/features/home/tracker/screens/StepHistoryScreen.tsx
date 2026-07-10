import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  FlatList, ActivityIndicator, ScrollView, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { ChevronLeft, Footprints, Flame, TrendingUp, Timer, Calendar, BarChart2, List, Trophy, Zap, Target } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../../theme/ThemeContext';
import { getStepHistory, StepHistoryEntry } from '../services/trackerService';
import { HealthConnectService, calculateFromSteps } from '../../../../services/HealthConnectService';
import { Logger } from '../../../../utils/logger';

const STEPS_COLOR = '#fd9820';
const GOAL = 10000;
const { width: SCREEN_W } = Dimensions.get('window');

// ── Date helpers ─────────────────────────────────────────────────────────────
const toYMD = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const todayYMD = () => toYMD(new Date());
const yesterdayYMD = () => { const d = new Date(); d.setDate(d.getDate()-1); return toYMD(d); };
const weekStartYMD = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return toYMD(d); };
const monthStartYMD = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`; };

const formatDay = (s: string) => {
  const [y,m,d] = s.split('-').map(Number);
  const date = new Date(y,m-1,d);
  const t = todayYMD(), yt = yesterdayYMD();
  if (s===t) return 'Today';
  if (s===yt) return 'Yesterday';
  return date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
};
const shortDay = (s: string) => {
  const [y,m,d] = s.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('en-US',{weekday:'short'}).slice(0,2);
};

// ── Resolve entry with estimation ────────────────────────────────────────────
const resolveEntry = (e: StepHistoryEntry) => {
  const needsCalc = e.steps > 0 && (e.activeCalories===0 || e.distanceMeters===0);
  if (!needsCalc) return { ...e, isEstimated: false };
  const calc = calculateFromSteps(e.steps);
  return {
    ...e,
    activeCalories: e.activeCalories || calc.activeCalories,
    totalCalories: e.totalCalories || calc.totalCalories,
    distanceMeters: e.distanceMeters || calc.distanceMeters,
    activeTimeMinutes: e.activeTimeMinutes || calc.activeTimeMinutes,
    isEstimated: true,
  };
};

// ── Filter types ─────────────────────────────────────────────────────────────
type Filter = 'all'|'today'|'yesterday'|'week'|'month'|'7d'|'14d'|'30d';

const applyFilter = (data: StepHistoryEntry[], f: Filter): StepHistoryEntry[] => {
  const t=todayYMD(), yt=yesterdayYMD(), ws=weekStartYMD(), ms=monthStartYMD();
  switch(f){
    case 'today':     return data.filter(e=>e.date===t);
    case 'yesterday': return data.filter(e=>e.date===yt);
    case 'week':      return data.filter(e=>e.date>=ws && e.date<=t);
    case 'month':     return data.filter(e=>e.date>=ms && e.date<=t);
    case '7d': { const d=new Date(); d.setDate(d.getDate()-7); return data.filter(e=>e.date>=toYMD(d)); }
    case '14d':{ const d=new Date(); d.setDate(d.getDate()-14); return data.filter(e=>e.date>=toYMD(d)); }
    case '30d':{ const d=new Date(); d.setDate(d.getDate()-30); return data.filter(e=>e.date>=toYMD(d)); }
    default: return data;
  }
};

// ── Bar Chart ─────────────────────────────────────────────────────────────────
const BarChart = ({ data, C, theme }: { data: StepHistoryEntry[]; C: any; theme: any }) => {
  const [selected, setSelected] = useState<number|null>(null);
  const items = useMemo(()=>[...data].reverse().slice(-14), [data]);
  const maxV = Math.max(...items.map(i=>i.steps), 1);
  const barW = Math.min((SCREEN_W - wp('10%') - (items.length-1)*4) / items.length, wp('8%'));

  return (
    <View>
      {selected!==null && items[selected] && (
        <View style={[chartS.tooltip, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <Text style={[chartS.ttDate, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {formatDay(items[selected].date)}
          </Text>
          <Text style={[chartS.ttSteps, { color: STEPS_COLOR, fontFamily: theme.fonts?.black }]}>
            {items[selected].steps.toLocaleString()} steps
          </Text>
          <Text style={[chartS.ttPct, { color: C.subText, fontFamily: theme.fonts?.medium }]}>
            {Math.round(items[selected].steps/GOAL*100)}% of goal
          </Text>
        </View>
      )}
      <View style={chartS.chartArea}>
        {items.map((item, i) => {
          const pct = item.steps / maxV;
          const hit = item.steps >= GOAL;
          const isSel = selected === i;
          return (
            <TouchableOpacity key={item.date} style={[chartS.barCol, { width: barW }]} onPress={()=>setSelected(isSel?null:i)} activeOpacity={0.8}>
              <View style={[chartS.barTrack, { backgroundColor: C.inputBorder }]}>
                <View style={[chartS.barFill, {
                  height: `${Math.max(pct*100,3)}%`,
                  backgroundColor: isSel ? '#fff' : hit ? STEPS_COLOR : STEPS_COLOR+'70',
                  borderRadius: 4,
                }]} />
              </View>
              <Text style={[chartS.barLabel, { color: isSel ? STEPS_COLOR : C.subText, fontFamily: theme.fonts?.medium }]}>
                {shortDay(item.date)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={[chartS.goalLine, { borderColor: STEPS_COLOR+'50' }]}>
        <Text style={[chartS.goalLineLabel, { color: STEPS_COLOR, fontFamily: theme.fonts?.medium }]}>
          Goal: {GOAL.toLocaleString()}
        </Text>
      </View>
    </View>
  );
};

const chartS = StyleSheet.create({
  tooltip: {
    alignSelf: 'center', borderRadius: wp('3%'), borderWidth:1,
    padding: wp('3%'), marginBottom: hp('1%'), alignItems:'center',
    shadowColor:'#000', shadowOpacity:0.1, shadowRadius:8, elevation:4,
  },
  ttDate: { fontSize: wp('3%') },
  ttSteps: { fontSize: wp('5.5%') },
  ttPct: { fontSize: wp('3%') },
  chartArea: { flexDirection:'row', alignItems:'flex-end', gap:4, height: hp('14%') },
  barCol: { alignItems:'center', gap: hp('0.5%') },
  barTrack: { flex:1, width:'100%', borderRadius:4, overflow:'hidden', justifyContent:'flex-end' },
  barFill: { width:'100%' },
  barLabel: { fontSize: wp('2.4%') },
  goalLine: { borderTopWidth:1, borderStyle:'dashed', marginTop: hp('0.5%'), alignItems:'flex-end', paddingTop:2 },
  goalLineLabel: { fontSize: wp('2.8%') },
});

// ── Insights ──────────────────────────────────────────────────────────────────
const Insights = ({ data, C, theme }: { data: StepHistoryEntry[]; C: any; theme: any }) => {
  const resolved = useMemo(() => data.map(resolveEntry), [data]);
  if (resolved.length === 0) return null;

  const withSteps = resolved.filter(e=>e.steps>0);
  const avg = withSteps.length ? Math.round(withSteps.reduce((s,e)=>s+e.steps,0)/withSteps.length) : 0;
  const best = withSteps.reduce((b,e)=>e.steps>b.steps?e:b, withSteps[0]||resolved[0]);
  const goalsHit = resolved.filter(e=>e.steps>=GOAL).length;
  const goalRate = resolved.length ? Math.round(goalsHit/resolved.length*100) : 0;
  const totalDist = resolved.reduce((s,e)=>s+e.distanceMeters,0);
  const totalCal = resolved.reduce((s,e)=>s+e.activeCalories,0);

  // Streak calc
  let streak = 0;
  const sorted = [...resolved].sort((a,b)=>b.date.localeCompare(a.date));
  for (const e of sorted) { if (e.steps>0) streak++; else break; }

  const cards = [
    { icon:<Zap size={wp('4.5%')} color="#F59E0B"/>, label:'Current Streak', value:`${streak} day${streak!==1?'s':''}`, color:'#F59E0B' },
    { icon:<Trophy size={wp('4.5%')} color="#A855F7"/>, label:'Best Day', value:best?`${best.steps.toLocaleString()} steps`:'—', color:'#A855F7' },
    { icon:<Target size={wp('4.5%')} color="#4ADE80"/>, label:'Goal Rate', value:`${goalRate}%`, color:'#4ADE80' },
    { icon:<Footprints size={wp('4.5%')} color={STEPS_COLOR}/>, label:'Avg/Day', value:avg.toLocaleString(), color:STEPS_COLOR },
    { icon:<Flame size={wp('4.5%')} color="#EF4444"/>, label:'Total Cal', value:totalCal>0?`${totalCal.toLocaleString()} kcal`:'—', color:'#EF4444' },
    { icon:<TrendingUp size={wp('4.5%')} color="#60A5FA"/>, label:'Total Dist', value:totalDist>0?HealthConnectService.formatDistance(totalDist):'—', color:'#60A5FA' },
  ];

  return (
    <View style={insS.grid}>
      {cards.map((c,i)=>(
        <View key={i} style={[insS.card, { backgroundColor: C.card, borderColor: C.inputBorder }]}>
          <View style={[insS.icon, { backgroundColor: c.color+'20' }]}>{c.icon}</View>
          <Text style={[insS.val, { color: C.text, fontFamily: theme.fonts?.black }]}>{c.value}</Text>
          <Text style={[insS.lbl, { color: C.subText, fontFamily: theme.fonts?.medium }]}>{c.label}</Text>
        </View>
      ))}
    </View>
  );
};

const insS = StyleSheet.create({
  grid: { flexDirection:'row', flexWrap:'wrap', gap: wp('2.5%'), paddingHorizontal: wp('5%'), marginBottom: hp('2%') },
  card: {
    width:(SCREEN_W - wp('5%')*2 - wp('2.5%')*2)/3 - 1,
    borderRadius: wp('4%'), borderWidth:1, padding: wp('3%'),
    alignItems:'center', gap: hp('0.5%'),
    shadowColor:'#000', shadowOpacity:0.04, shadowRadius:6, elevation:2,
  },
  icon: { width:wp('9%'), height:wp('9%'), borderRadius:wp('2.5%'), alignItems:'center', justifyContent:'center' },
  val: { fontSize: wp('4%'), textAlign:'center' },
  lbl: { fontSize: wp('2.8%'), textAlign:'center' },
});

// ── History Row ───────────────────────────────────────────────────────────────
const HistoryRow = React.memo(({ entry, C, theme }: { entry:StepHistoryEntry; C:any; theme:any }) => {
  const r = useMemo(()=>resolveEntry(entry),[entry]);
  const pct = Math.min(r.steps/r.goal,1);
  const hit = r.steps>=r.goal;
  return (
    <View style={[rowS.card, { backgroundColor:C.card, borderColor:C.inputBorder }]}>
      <View style={rowS.top}>
        <View style={rowS.left}>
          <Calendar size={wp('3.5%')} color={C.subText}/>
          <Text style={[rowS.date, { color:C.subText, fontFamily:theme.fonts?.medium }]}>{formatDay(r.date)}</Text>
          {r.isEstimated && <View style={[rowS.est, { backgroundColor:'#F59E0B20' }]}><Text style={{ color:'#F59E0B', fontSize:wp('2.5%'), fontFamily:theme.fonts?.bold }}>~est</Text></View>}
        </View>
        {hit && <View style={[rowS.badge, { backgroundColor:STEPS_COLOR+'20' }]}><Text style={{ color:STEPS_COLOR, fontSize:wp('3%'), fontFamily:theme.fonts?.bold }}>🏆</Text></View>}
      </View>
      <View style={rowS.stepsRow}>
        <Text style={[rowS.steps, { color:C.text, fontFamily:theme.fonts?.black }]}>{r.steps.toLocaleString()}</Text>
        <Text style={[rowS.goal, { color:C.subText, fontFamily:theme.fonts?.medium }]}> / {r.goal.toLocaleString()} steps</Text>
        <Text style={[rowS.pct, { color:STEPS_COLOR, fontFamily:theme.fonts?.bold }]}>{Math.round(pct*100)}%</Text>
      </View>
      <View style={[rowS.bar, { backgroundColor:C.inputBorder }]}>
        <View style={[rowS.fill, { width:`${Math.round(pct*100)}%`, backgroundColor:hit?STEPS_COLOR:STEPS_COLOR+'80' }]}/>
      </View>
      {(r.activeCalories>0||r.distanceMeters>0||r.activeTimeMinutes>0) && (
        <View style={rowS.chips}>
          {r.activeCalories>0 && <View style={[rowS.chip, { backgroundColor:STEPS_COLOR+'18' }]}><Flame size={wp('3%')} color={STEPS_COLOR}/><Text style={{ color:STEPS_COLOR, fontSize:wp('3%'), fontFamily:theme.fonts?.bold }}>{r.isEstimated?'~':''}{r.activeCalories} kcal</Text></View>}
          {r.distanceMeters>0 && <View style={[rowS.chip, { backgroundColor:'#4ADE8018' }]}><TrendingUp size={wp('3%')} color="#4ADE80"/><Text style={{ color:'#4ADE80', fontSize:wp('3%'), fontFamily:theme.fonts?.bold }}>{r.isEstimated?'~':''}{HealthConnectService.formatDistance(r.distanceMeters)}</Text></View>}
          {r.activeTimeMinutes>0 && <View style={[rowS.chip, { backgroundColor:'#60A5FA18' }]}><Timer size={wp('3%')} color="#60A5FA"/><Text style={{ color:'#60A5FA', fontSize:wp('3%'), fontFamily:theme.fonts?.bold }}>{r.isEstimated?'~':''}{HealthConnectService.formatActiveTime(r.activeTimeMinutes)}</Text></View>}
        </View>
      )}
    </View>
  );
});

const rowS = StyleSheet.create({
  card: { borderRadius:wp('4%'), borderWidth:1, padding:wp('4%'), marginHorizontal:wp('5%'), marginBottom:hp('1.5%'), shadowColor:'#000', shadowOpacity:0.04, shadowRadius:6, elevation:2 },
  top: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:hp('1%') },
  left: { flexDirection:'row', alignItems:'center', gap:wp('1.5%') },
  date: { fontSize:wp('3.5%') },
  est: { paddingHorizontal:wp('1.5%'), paddingVertical:1, borderRadius:wp('1.5%') },
  badge: { paddingHorizontal:wp('2%'), paddingVertical:2, borderRadius:wp('2%') },
  stepsRow: { flexDirection:'row', alignItems:'baseline', marginBottom:hp('0.8%') },
  steps: { fontSize:wp('6.5%') },
  goal: { fontSize:wp('3.5%') },
  pct: { marginLeft:'auto', fontSize:wp('4%') },
  bar: { height:hp('0.8%'), borderRadius:4, overflow:'hidden', marginBottom:hp('1%') },
  fill: { height:'100%', borderRadius:4 },
  chips: { flexDirection:'row', flexWrap:'wrap', gap:wp('2%') },
  chip: { flexDirection:'row', alignItems:'center', gap:wp('1%'), paddingHorizontal:wp('2.5%'), paddingVertical:hp('0.4%'), borderRadius:wp('2%') },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
type Tab = 'history'|'insights';

const FILTERS: { key:Filter; label:string }[] = [
  { key:'all',       label:'All'       },
  { key:'today',     label:'Today'     },
  { key:'yesterday', label:'Yesterday' },
  { key:'week',      label:'This Week' },
  { key:'month',     label:'Month'     },
  { key:'7d',        label:'7 Days'    },
  { key:'30d',       label:'30 Days'   },
];

const StepHistoryScreen = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const C = theme.colors;
  const isDark = C.background === '#030712';

  const [allData, setAllData] = useState<StepHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('7d');
  const [tab, setTab] = useState<Tab>('history');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getStepHistory(90);
      setAllData(data);
      Logger.log(`[StepHistory] Loaded ${data.length} entries`);
    } catch(e){ Logger.error('[StepHistory] load:', e); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(()=>{ load(); },[load]));

  const filtered = useMemo(()=>applyFilter(allData, filter), [allData, filter]);

  const ListHeader = useMemo(()=>(
    <View>
      {/* Bar chart */}
      {allData.length>0 && (
        <View style={[s.card, { backgroundColor:C.card, borderColor:C.inputBorder, marginHorizontal:wp('5%'), marginBottom:hp('2%') }]}>
          <View style={s.cardHeader}>
            <BarChart2 size={wp('4.5%')} color={STEPS_COLOR}/>
            <Text style={[s.cardTitle, { color:C.text, fontFamily:theme.fonts?.black }]}>Step Activity</Text>
          </View>
          <BarChart data={allData} C={C} theme={theme}/>
        </View>
      )}

      {/* Tab switcher */}
      <View style={[s.tabs, { backgroundColor:C.card, borderColor:C.inputBorder }]}>
        {([['history','History',<List size={wp('4%')} color={tab==='history'?'#fff':C.subText}/>],
           ['insights','Insights',<Zap size={wp('4%')} color={tab==='insights'?'#fff':C.subText}/>]] as any[]).map(([k,l,ic])=>(
          <TouchableOpacity key={k} style={[s.tab, tab===k && { backgroundColor:STEPS_COLOR }]} onPress={()=>setTab(k as Tab)}>
            {ic}
            <Text style={[s.tabText, { color:tab===k?'#fff':C.subText, fontFamily:theme.fonts?.bold }]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Insights */}
      {tab==='insights' && <Insights data={allData} C={C} theme={theme}/>}

      {/* Filter chips — only in history tab */}
      {tab==='history' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
          {FILTERS.map(f=>(
            <TouchableOpacity
              key={f.key}
              onPress={()=>setFilter(f.key)}
              style={[s.chip, { backgroundColor:filter===f.key?STEPS_COLOR:C.card, borderColor:filter===f.key?STEPS_COLOR:C.inputBorder }]}
            >
              <Text style={[s.chipText, { color:filter===f.key?'#fff':C.subText, fontFamily:theme.fonts?.bold }]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {tab==='history' && (
        <Text style={[s.countLabel, { color:C.subText, fontFamily:theme.fonts?.medium }]}>
          {filtered.length} day{filtered.length!==1?'s':''} logged
        </Text>
      )}
    </View>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ),[allData, filtered, filter, tab, C, theme]);

  return (
    <View style={[s.container, { backgroundColor:C.background, paddingTop:Math.max(insets.top, hp('4%')) }]}>
      <StatusBar barStyle={isDark?'light-content':'dark-content'} backgroundColor="transparent" translucent/>

      <LinearGradient colors={[STEPS_COLOR+'22','transparent']} style={{ paddingBottom:hp('1%') }}>
        <View style={s.header}>
          <TouchableOpacity onPress={()=>navigation.goBack()} style={s.hBtn}>
            <ChevronLeft size={wp('6%')} color={C.text}/>
          </TouchableOpacity>
          <View style={{ flex:1, alignItems:'center' }}>
            <Text style={[s.hTitle, { color:C.text, fontFamily:theme.fonts?.black }]}>Step History</Text>
            <Text style={[s.hSub, { color:C.subText, fontFamily:theme.fonts?.medium }]}>Health Connect</Text>
          </View>
          <View style={[s.hBtn, { backgroundColor:STEPS_COLOR+'20', borderRadius:wp('5%') }]}>
            <Footprints size={wp('5%')} color={STEPS_COLOR}/>
          </View>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={STEPS_COLOR}/>
          <Text style={[{ color:C.subText, fontFamily:theme.fonts?.medium, marginTop:hp('1.5%'), fontSize:wp('4%') }]}>Loading...</Text>
        </View>
      ) : tab==='insights' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom:hp('8%') }}>
          {ListHeader}
        </ScrollView>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i=>i.date}
          renderItem={({item})=><HistoryRow entry={item} C={C} theme={theme}/>}
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={
            <View style={s.center}>
              <Footprints size={wp('16%')} color={STEPS_COLOR+'40'}/>
              <Text style={[s.emptyTitle, { color:C.text, fontFamily:theme.fonts?.black }]}>No data for this period</Text>
              <Text style={[s.emptySub, { color:C.subText, fontFamily:theme.fonts?.medium }]}>Open the Step Counter to sync your steps</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom:hp('8%') }}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews initialNumToRender={8} maxToRenderPerBatch={8} windowSize={5}
        />
      )}
    </View>
  );
};

const s = StyleSheet.create({
  container: { flex:1 },
  header: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:wp('5%'), paddingBottom:hp('1.5%') },
  hBtn: { width:wp('10%'), height:wp('10%'), alignItems:'center', justifyContent:'center' },
  hTitle: { fontSize:wp('5%') },
  hSub: { fontSize:wp('3%'), marginTop:1 },
  center: { flex:1, alignItems:'center', justifyContent:'center', gap:hp('1.5%'), padding:wp('8%') },
  emptyTitle: { fontSize:wp('5%'), textAlign:'center' },
  emptySub: { fontSize:wp('4%'), textAlign:'center', lineHeight:wp('6%') },
  card: { borderRadius:wp('4%'), borderWidth:1, padding:wp('4%'), shadowColor:'#000', shadowOpacity:0.04, shadowRadius:6, elevation:2 },
  cardHeader: { flexDirection:'row', alignItems:'center', gap:wp('2%'), marginBottom:hp('1.5%') },
  cardTitle: { fontSize:wp('4.5%') },
  tabs: { flexDirection:'row', marginHorizontal:wp('5%'), borderRadius:wp('3%'), borderWidth:1, padding:3, marginBottom:hp('2%') },
  tab: { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:wp('1.5%'), paddingVertical:hp('1%'), borderRadius:wp('2.5%') },
  tabText: { fontSize:wp('3.8%') },
  filterRow: { paddingHorizontal:wp('5%'), gap:wp('2%'), paddingBottom:hp('1%') },
  chip: { paddingHorizontal:wp('4%'), paddingVertical:hp('0.8%'), borderRadius:wp('3%'), borderWidth:1 },
  chipText: { fontSize:wp('3.5%') },
  countLabel: { fontSize:wp('3.5%'), paddingHorizontal:wp('5%'), marginBottom:hp('1%') },
});

export default StepHistoryScreen;
