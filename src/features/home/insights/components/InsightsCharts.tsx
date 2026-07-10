import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Rect, Line, Circle, Path, Defs, LinearGradient, Stop, G, Text as SvgText } from 'react-native-svg';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { DayData } from '../hooks/useInsightsData';
import { UnitHelper } from '../../../../utils/UnitHelper';
import { AnimatedBar } from './AnimatedBar';

interface BarChartProps {
  days: DayData[];
  targetCalories: number;
  accentColor: string;
  subText: string;
  cardBg: string;
  textColor: string;
  borderColor: string;
}

export const CalorieBarChart: React.FC<BarChartProps> = ({
  days, targetCalories, accentColor, subText, cardBg, textColor, borderColor
}) => {
  const WIDTH = wp('82%');
  const HEIGHT = hp('24%');
  const PADDING_LEFT = wp('10%');
  const PADDING_RIGHT = wp('4%');
  const PADDING_TOP = hp('2%');
  const PADDING_BOTTOM = hp('5%');
  const chartW = WIDTH - PADDING_LEFT - PADDING_RIGHT;
  const chartH = HEIGHT - PADDING_TOP - PADDING_BOTTOM;

  const maxVal = useMemo(() => {
    const m = Math.max(...days.map((d) => d.calories), targetCalories, 100);
    return Math.ceil(m / 500) * 500;
  }, [days, targetCalories]);

  const barW = Math.max(4, chartW / days.length - wp('1%'));

  const yLabels = [0, maxVal * 0.25, maxVal * 0.5, maxVal * 0.75, maxVal];

  return (
    <Svg width={WIDTH} height={HEIGHT}>
      <Defs>
        <LinearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={accentColor} stopOpacity={1} />
          <Stop offset="100%" stopColor={accentColor} stopOpacity={0.3} />
        </LinearGradient>
      </Defs>

      {/* Y-axis grid lines + labels */}
      {yLabels.map((yv, i) => {
        const y = PADDING_TOP + chartH - (yv / maxVal) * chartH;
        return (
          <G key={i}>
            <Line
              x1={PADDING_LEFT} y1={y} x2={PADDING_LEFT + chartW} y2={y}
              stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4"
            />
            <SvgText
              x={PADDING_LEFT - wp('1%')} y={y + 4}
              fontSize={wp('2.5%')} fill={subText} textAnchor="end"
            >
              {yv > 0 ? `${Math.round(yv / 100) / 10}k` : '0'}
            </SvgText>
          </G>
        );
      })}

      {/* Target calorie dashed line */}
      {(() => {
        const ty = PADDING_TOP + chartH - (targetCalories / maxVal) * chartH;
        return (
          <Line
            x1={PADDING_LEFT} y1={ty} x2={PADDING_LEFT + chartW} y2={ty}
            stroke={accentColor} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.6}
          />
        );
      })()}

      {/* Bars */}
      {days.map((d, i) => {
        const x = PADDING_LEFT + (i / days.length) * chartW + (chartW / days.length - barW) / 2;
        const barH = Math.max(2, (d.calories / maxVal) * chartH);
        const y = PADDING_TOP + chartH - barH;
        const isActive = d.calories > 0;
        const labelStr = days.length <= 12 ? d.label : i % 4 === 0 ? d.label : '';
        return (
          <AnimatedBar
            key={i}
            x={x}
            y={y}
            width={barW}
            height={barH}
            chartHeight={chartH}
            paddingTop={PADDING_TOP}
            isActive={isActive}
            color={accentColor}
            label={labelStr}
            subText={subText}
            fontSize={wp('2.5%')}
            textY={HEIGHT - hp('0.5%')}
            delay={i * 50}
            gradientId={`calBar-${i}`}
            inactiveColor={borderColor}
          />
        );
      })}
    </Svg>
  );
};

interface LineChartProps {
  days: DayData[];
  targetCalories: number;
  accentColor: string;
  subText: string;
  borderColor: string;
}

export const CalorieLineChart: React.FC<LineChartProps> = ({
  days, targetCalories, accentColor, subText, borderColor
}) => {
  const WIDTH = wp('82%');
  const HEIGHT = hp('24%');
  const PL = wp('10%');
  const PR = wp('4%');
  const PT = hp('2%');
  const PB = hp('5%');
  const chartW = WIDTH - PL - PR;
  const chartH = HEIGHT - PT - PB;

  const maxVal = useMemo(() => {
    const m = Math.max(...days.map((d) => d.calories), targetCalories, 100);
    return Math.ceil(m / 500) * 500;
  }, [days, targetCalories]);

  const points = useMemo(() =>
    days.map((d, i) => ({
      x: PL + (i / Math.max(days.length - 1, 1)) * chartW,
      y: PT + chartH - (d.calories / maxVal) * chartH,
      active: d.calories > 0,
    })), [days, maxVal, PL, PT, chartW, chartH]);

  const pathD = useMemo(() => {
    const active = points.filter((p) => p.active);
    if (active.length < 2) return '';
    return active.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  }, [points]);

  const fillD = useMemo(() => {
    const active = points.filter((p) => p.active);
    if (active.length < 2) return '';
    const base = PT + chartH;
    return `M${active[0].x},${base} ` +
      active.map((p) => `L${p.x},${p.y}`).join(' ') +
      ` L${active[active.length - 1].x},${base} Z`;
  }, [points, PT, chartH]);

  const ty = PT + chartH - (targetCalories / maxVal) * chartH;

  return (
    <Svg width={WIDTH} height={HEIGHT}>
      <Defs>
        <LinearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={accentColor} stopOpacity={0.35} />
          <Stop offset="100%" stopColor={accentColor} stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => {
        const yv = maxVal * frac;
        const y = PT + chartH - frac * chartH;
        return (
          <G key={i}>
            <Line x1={PL} y1={y} x2={PL + chartW} y2={y}
              stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
            <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.5%')} fill={subText} textAnchor="end">
              {yv > 0 ? `${Math.round(yv / 100) / 10}k` : '0'}
            </SvgText>
          </G>
        );
      })}

      <Line x1={PL} y1={ty} x2={PL + chartW} y2={ty}
        stroke={accentColor} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.6} />

      {fillD ? <Path d={fillD} fill="url(#lineAreaGrad)" /> : null}
      {pathD ? <Path d={pathD} stroke={accentColor} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}

      {points.map((p, i) => (
        p.active ? (
          <G key={i}>
            <Circle cx={p.x} cy={p.y} r={wp('1.5%')} fill={accentColor} />
            <Circle cx={p.x} cy={p.y} r={wp('0.8%')} fill="#fff" />
            <SvgText x={p.x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={subText} textAnchor="middle">
              {days.length <= 12 ? days[i].label : i % 4 === 0 ? days[i].label : ''}
            </SvgText>
          </G>
        ) : (
          <SvgText key={i} x={p.x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={subText} textAnchor="middle">
            {days.length <= 12 ? days[i].label : i % 4 === 0 ? days[i].label : ''}
          </SvgText>
        )
      ))}
    </Svg>
  );
};

interface NutritionBarProps {
  days: DayData[];
  subText: string;
}

export const NutritionStackedChart: React.FC<NutritionBarProps> = ({ days, subText }) => {
  const WIDTH = wp('82%');
  const HEIGHT = hp('22%');
  const PL = wp('10%');
  const PR = wp('4%');
  const PT = hp('1.5%');
  const PB = hp('5%');
  const chartW = WIDTH - PL - PR;
  const chartH = HEIGHT - PT - PB;

  const COLORS = { carbs: '#3b82f6', protein: '#f59e0b', fat: '#ef4444' };
  const barW = Math.max(4, chartW / days.length - wp('1.5%'));

  return (
    <Svg width={WIDTH} height={HEIGHT}>
      {[0, 25, 50, 75, 100].map((pct, i) => {
        const y = PT + chartH - (pct / 100) * chartH;
        return (
          <G key={i}>
            <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke="#e5e7eb" strokeWidth={0.5} strokeDasharray="4,4" />
            <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.5%')} fill={subText} textAnchor="end">{pct}</SvgText>
          </G>
        );
      })}

      {days.map((d, i) => {
        const total = d.carbs + d.protein + d.fat;
        if (total === 0) return null;
        const carbPct = d.carbs / total;
        const protPct = d.protein / total;
        const fatPct = d.fat / total;
        const x = PL + (i / days.length) * chartW + (chartW / days.length - barW) / 2;

        const fatH = fatPct * chartH;
        const protH = protPct * chartH;
        const carbH = carbPct * chartH;

        const fatY = PT + chartH - fatH;
        const protY = fatY - protH;
        const carbY = protY - carbH;

        return (
          <G key={i}>
            <Rect x={x} y={fatY} width={barW} height={fatH} rx={0} fill={COLORS.fat} />
            <Rect x={x} y={protY} width={barW} height={protH} fill={COLORS.protein} />
            <Rect x={x} y={carbY} width={barW} height={carbH} rx={0} fill={COLORS.carbs} />
            <SvgText x={x + barW / 2} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={subText} textAnchor="middle">
              {days.length <= 12 ? d.label : i % 4 === 0 ? d.label : ''}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
};

// ─── WATER CHARTS ─────────────────────────────────────────────────────────────
const W_BLUE = '#3B82F6';

interface WaterChartProps {
  days: DayData[];
  goalMl: number;
  subText: string;
  borderColor: string;
  textColor: string;
}

const TooltipBlock = ({ day, goalMl, textColor, subText }: { day: DayData; goalMl: number; textColor: string; subText: string }) => (
  <View style={[wS.tooltip, { backgroundColor: W_BLUE + '15', borderColor: W_BLUE + '45' }]}>
    <Text style={[wS.tDate, { color: W_BLUE }]}>📅 {day.label}  ·  {day.date}</Text>
    <View style={wS.tRow}>
      <Text style={[wS.tMain, { color: textColor }]}>💧 {(day.waterMl || 0).toLocaleString()} mL</Text>
      <Text style={[wS.tSub, { color: subText }]}>
        {goalMl > 0 ? `${Math.round(((day.waterMl || 0) / goalMl) * 100)}% of goal` : ''}
      </Text>
    </View>
  </View>
);

export const WaterBarChart: React.FC<WaterChartProps> = ({ days, goalMl, subText, borderColor, textColor }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const WIDTH = wp('82%'), HEIGHT = hp('24%');
  const PL = wp('10%'), PR = wp('4%'), PT = hp('2%'), PB = hp('5%');
  const chartW = WIDTH - PL - PR, chartH = HEIGHT - PT - PB;
  const maxVal = useMemo(() => Math.ceil(Math.max(...days.map(d => d.waterMl || 0), goalMl, 500) / 500) * 500, [days, goalMl]);
  const barW = Math.max(4, chartW / days.length - wp('1%'));
  const goalY = PT + chartH - (goalMl / maxVal) * chartH;

  return (
    <View>
      <Svg width={WIDTH} height={HEIGHT}>
        <Defs>
          <LinearGradient id="wBarGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={W_BLUE} stopOpacity={1} />
            <Stop offset="100%" stopColor={W_BLUE} stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        {[0, 0.5, 1].map((frac, i) => {
          const yv = maxVal * frac;
          const y = PT + chartH - frac * chartH;
          return (
            <G key={i}>
              <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.2%')} fill={subText} textAnchor="end">
                {yv >= 1000 ? `${yv / 1000}L` : yv > 0 ? `${Math.round(yv)}` : '0'}
              </SvgText>
            </G>
          );
        })}
        <Line x1={PL} y1={goalY} x2={PL + chartW} y2={goalY} stroke={W_BLUE} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.5} />
        {days.map((d, i) => {
          const ml = d.waterMl || 0;
          const barH = Math.max(2, (ml / maxVal) * chartH);
          const x = PL + (i / days.length) * chartW + (chartW / days.length - barW) / 2;
          const y = PT + chartH - barH;
          const isSel = selected === i;
          const labelStr = days.length <= 12 ? d.label : i % 4 === 0 ? d.label : '';
          return (
            <AnimatedBar
              key={i}
              x={x}
              y={y}
              width={barW}
              height={barH}
              chartHeight={chartH}
              paddingTop={PT}
              isActive={ml > 0}
              color={isSel ? W_BLUE : W_BLUE}
              label={labelStr}
              subText={isSel ? W_BLUE : subText}
              fontSize={wp('2.5%')}
              textY={HEIGHT - hp('0.5%')}
              delay={i * 50}
              gradientId={`waterBar-${i}`}
              inactiveColor={borderColor}
              onPress={() => setSelected(isSel ? null : i)}
              opacity={isSel ? 1 : 0.85}
            />
          );
        })}
      </Svg>
      {selected !== null && <TooltipBlock day={days[selected]} goalMl={goalMl} textColor={textColor} subText={subText} />}
    </View>
  );
};

export const WaterLineChart: React.FC<WaterChartProps> = ({ days, goalMl, subText, borderColor, textColor }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const WIDTH = wp('82%'), HEIGHT = hp('24%');
  const PL = wp('10%'), PR = wp('4%'), PT = hp('2%'), PB = hp('5%');
  const chartW = WIDTH - PL - PR, chartH = HEIGHT - PT - PB;
  const maxVal = useMemo(() => Math.ceil(Math.max(...days.map(d => d.waterMl || 0), goalMl, 500) / 500) * 500, [days, goalMl]);
  const goalY = PT + chartH - (goalMl / maxVal) * chartH;

  const pts = useMemo(() => days.map((d, i) => ({
    x: PL + (i / Math.max(days.length - 1, 1)) * chartW,
    y: PT + chartH - ((d.waterMl || 0) / maxVal) * chartH,
    active: (d.waterMl || 0) > 0,
  })), [days, maxVal, PL, PT, chartW, chartH]);

  const active = pts.filter(p => p.active);
  const pathD = active.length >= 2 ? active.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ') : '';
  const fillD = active.length >= 2 ? `M${active[0].x},${PT + chartH} ${active.map(p => `L${p.x},${p.y}`).join(' ')} L${active[active.length - 1].x},${PT + chartH} Z` : '';

  return (
    <View>
      <Svg width={WIDTH} height={HEIGHT}>
        <Defs>
          <LinearGradient id="wLineGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={W_BLUE} stopOpacity={0.4} />
            <Stop offset="100%" stopColor={W_BLUE} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {[0, 0.5, 1].map((frac, i) => {
          const yv = maxVal * frac;
          const y = PT + chartH - frac * chartH;
          return (
            <G key={i}>
              <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.2%')} fill={subText} textAnchor="end">
                {yv >= 1000 ? `${yv / 1000}L` : yv > 0 ? `${Math.round(yv)}` : '0'}
              </SvgText>
            </G>
          );
        })}
        <Line x1={PL} y1={goalY} x2={PL + chartW} y2={goalY} stroke={W_BLUE} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.5} />
        {fillD ? <Path d={fillD} fill="url(#wLineGrad)" /> : null}
        {pathD ? <Path d={pathD} stroke={W_BLUE} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        {pts.map((p, i) => (
          p.active ? (
            <G key={i} onPress={() => setSelected(selected === i ? null : i)}>
              <Circle cx={p.x} cy={p.y} r={wp('3%')} fill="transparent" />
              <Circle cx={p.x} cy={p.y} r={selected === i ? wp('2%') : wp('1.5%')} fill={W_BLUE} />
              <Circle cx={p.x} cy={p.y} r={selected === i ? wp('1%') : wp('0.8%')} fill="#fff" />
              <SvgText x={p.x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={selected === i ? W_BLUE : subText} textAnchor="middle">
                {days.length <= 12 ? days[i].label : i % 4 === 0 ? days[i].label : ''}
              </SvgText>
            </G>
          ) : (
            <SvgText key={i} x={p.x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={subText} textAnchor="middle">
              {days.length <= 12 ? days[i].label : i % 4 === 0 ? days[i].label : ''}
            </SvgText>
          )
        ))}
      </Svg>
      {selected !== null && <TooltipBlock day={days[selected]} goalMl={goalMl} textColor={textColor} subText={subText} />}
    </View>
  );
};

const wS = StyleSheet.create({
  tooltip: { marginTop: hp('1%'), borderRadius: wp('3%'), borderWidth: 1, padding: wp('3.5%') },
  tDate: { fontSize: wp('3%'), marginBottom: hp('0.5%') },
  tRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tMain: { fontSize: wp('4.5%'), fontWeight: '800' },
  tSub: { fontSize: wp('3.2%') },
});

// ─── STEP CHARTS ──────────────────────────────────────────────────────────────
const STEP_ORANGE = '#fd9820';
const STEP_GOAL_DEFAULT = 10000;

export interface StepDayData {
  date: string;
  label: string;
  steps: number;
  activeCalories: number;
  distanceMeters: number;
  activeTimeMinutes: number;
}

interface StepChartProps {
  days: StepDayData[];
  goalSteps?: number;
  subText: string;
  borderColor: string;
  textColor: string;
}

const StepTooltip = ({
  day, goalSteps, textColor, subText,
}: { day: StepDayData; goalSteps: number; textColor: string; subText: string }) => (
  <View style={[sS.tooltip, { backgroundColor: STEP_ORANGE + '15', borderColor: STEP_ORANGE + '45' }]}>
    <Text style={[sS.tDate, { color: STEP_ORANGE }]}>📅 {day.label}  ·  {day.date}</Text>
    <View style={sS.tRow}>
      <Text style={[sS.tMain, { color: textColor }]}>👟 {day.steps.toLocaleString()} steps</Text>
      <Text style={[sS.tSub, { color: subText }]}>
        {goalSteps > 0 ? `${Math.round((day.steps / goalSteps) * 100)}% of goal` : ''}
      </Text>
    </View>
    {day.activeCalories > 0 && (
      <Text style={[sS.tExtra, { color: subText }]}>
        🔥 {day.activeCalories} kcal  ·  📍 {(day.distanceMeters / 1000).toFixed(2)} km  ·  ⏱ {day.activeTimeMinutes} min
      </Text>
    )}
  </View>
);

export const StepBarChart: React.FC<StepChartProps> = ({
  days, goalSteps = STEP_GOAL_DEFAULT, subText, borderColor, textColor,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const WIDTH = wp('82%'), HEIGHT = hp('24%');
  const PL = wp('10%'), PR = wp('4%'), PT = hp('2%'), PB = hp('5%');
  const chartW = WIDTH - PL - PR, chartH = HEIGHT - PT - PB;
  const maxVal = useMemo(
    () => Math.ceil(Math.max(...days.map(d => d.steps), goalSteps, 1000) / 1000) * 1000,
    [days, goalSteps],
  );
  const barW = Math.max(4, chartW / days.length - wp('1%'));
  const goalY = PT + chartH - (goalSteps / maxVal) * chartH;

  return (
    <View>
      <Svg width={WIDTH} height={HEIGHT}>
        <Defs>
          <LinearGradient id="sBarGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={STEP_ORANGE} stopOpacity={1} />
            <Stop offset="100%" stopColor={STEP_ORANGE} stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        {[0, 0.5, 1].map((frac, i) => {
          const yv = maxVal * frac;
          const y = PT + chartH - frac * chartH;
          return (
            <G key={i}>
              <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.2%')} fill={subText} textAnchor="end">
                {yv >= 1000 ? `${Math.round(yv / 100) / 10}k` : yv > 0 ? String(Math.round(yv)) : '0'}
              </SvgText>
            </G>
          );
        })}
        <Line x1={PL} y1={goalY} x2={PL + chartW} y2={goalY} stroke={STEP_ORANGE} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.55} />
        {days.map((d, i) => {
          const barH = Math.max(2, (d.steps / maxVal) * chartH);
          const x = PL + (i / days.length) * chartW + (chartW / days.length - barW) / 2;
          const y = PT + chartH - barH;
          const isSel = selected === i;
          const hit = d.steps >= goalSteps;
          const labelStr = days.length <= 12 ? d.label : i % 4 === 0 ? d.label : '';
          return (
            <AnimatedBar
              key={i}
              x={x}
              y={y}
              width={barW}
              height={barH}
              chartHeight={chartH}
              paddingTop={PT}
              isActive={d.steps > 0}
              color={STEP_ORANGE}
              label={labelStr}
              subText={isSel ? STEP_ORANGE : subText}
              fontSize={wp('2.5%')}
              textY={HEIGHT - hp('0.5%')}
              delay={i * 50}
              gradientId={`stepBar-${i}`}
              inactiveColor={borderColor}
              onPress={() => setSelected(isSel ? null : i)}
              opacity={isSel ? 1 : hit ? 0.95 : 0.65}
            />
          );
        })}
      </Svg>
      {selected !== null && (
        <StepTooltip day={days[selected]} goalSteps={goalSteps} textColor={textColor} subText={subText} />
      )}
    </View>
  );
};

export const StepLineChart: React.FC<StepChartProps> = ({
  days, goalSteps = STEP_GOAL_DEFAULT, subText, borderColor, textColor,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const WIDTH = wp('82%'), HEIGHT = hp('24%');
  const PL = wp('10%'), PR = wp('4%'), PT = hp('2%'), PB = hp('5%');
  const chartW = WIDTH - PL - PR, chartH = HEIGHT - PT - PB;
  const maxVal = useMemo(
    () => Math.ceil(Math.max(...days.map(d => d.steps), goalSteps, 1000) / 1000) * 1000,
    [days, goalSteps],
  );
  const goalY = PT + chartH - (goalSteps / maxVal) * chartH;

  const pts = useMemo(() => days.map((d, i) => ({
    x: PL + (i / Math.max(days.length - 1, 1)) * chartW,
    y: PT + chartH - (d.steps / maxVal) * chartH,
    active: d.steps > 0,
  })), [days, maxVal, PL, PT, chartW, chartH]);

  const active = pts.filter(p => p.active);
  const pathD = active.length >= 2
    ? active.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
    : '';
  const fillD = active.length >= 2
    ? `M${active[0].x},${PT + chartH} ${active.map(p => `L${p.x},${p.y}`).join(' ')} L${active[active.length - 1].x},${PT + chartH} Z`
    : '';

  return (
    <View>
      <Svg width={WIDTH} height={HEIGHT}>
        <Defs>
          <LinearGradient id="sLineGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={STEP_ORANGE} stopOpacity={0.4} />
            <Stop offset="100%" stopColor={STEP_ORANGE} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {[0, 0.5, 1].map((frac, i) => {
          const yv = maxVal * frac;
          const y = PT + chartH - frac * chartH;
          return (
            <G key={i}>
              <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.2%')} fill={subText} textAnchor="end">
                {yv >= 1000 ? `${Math.round(yv / 100) / 10}k` : yv > 0 ? String(Math.round(yv)) : '0'}
              </SvgText>
            </G>
          );
        })}
        <Line x1={PL} y1={goalY} x2={PL + chartW} y2={goalY} stroke={STEP_ORANGE} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.55} />
        {fillD ? <Path d={fillD} fill="url(#sLineGrad)" /> : null}
        {pathD ? <Path d={pathD} stroke={STEP_ORANGE} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        {pts.map((p, i) => (
          p.active ? (
            <G key={i} onPress={() => setSelected(selected === i ? null : i)}>
              <Circle cx={p.x} cy={p.y} r={wp('3%')} fill="transparent" />
              <Circle cx={p.x} cy={p.y} r={selected === i ? wp('2%') : wp('1.5%')} fill={STEP_ORANGE} />
              <Circle cx={p.x} cy={p.y} r={selected === i ? wp('1%') : wp('0.8%')} fill="#fff" />
              <SvgText x={p.x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={selected === i ? STEP_ORANGE : subText} textAnchor="middle">
                {days.length <= 12 ? days[i].label : i % 4 === 0 ? days[i].label : ''}
              </SvgText>
            </G>
          ) : (
            <SvgText key={i} x={p.x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={subText} textAnchor="middle">
              {days.length <= 12 ? days[i].label : i % 4 === 0 ? days[i].label : ''}
            </SvgText>
          )
        ))}
      </Svg>
      {selected !== null && (
        <StepTooltip day={days[selected]} goalSteps={goalSteps} textColor={textColor} subText={subText} />
      )}
    </View>
  );
};

const sS = StyleSheet.create({
  tooltip: { marginTop: hp('1%'), borderRadius: wp('3%'), borderWidth: 1, padding: wp('3.5%') },
  tDate: { fontSize: wp('3%'), marginBottom: hp('0.5%') },
  tRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tMain: { fontSize: wp('4.5%'), fontWeight: '800' },
  tSub: { fontSize: wp('3.2%') },
  tExtra: { fontSize: wp('2.8%'), marginTop: hp('0.5%') },
});

// ── Weight Charts ────────────────────────────────────────────────────────────

export interface WeightDayData { date: string; label: string; weightKg: number }

interface WeightChartProps {
  days: WeightDayData[];
  targetWeight?: number;
  subText: string;
  borderColor: string;
  textColor: string;
  weightUnit: 'kg' | 'lbs';
}

const WEIGHT_ORANGE = '#fb5726';

const WeightTooltip = ({ day, targetWeight, textColor, subText, weightUnit }: { day: WeightDayData; targetWeight?: number; textColor: string; subText: string; weightUnit: 'kg' | 'lbs' }) => {
  const currentVal = Math.round(UnitHelper.weight.toDisplay(day.weightKg, weightUnit) * 10) / 10;
  const targetVal = targetWeight && targetWeight > 0 ? Math.round(UnitHelper.weight.toDisplay(targetWeight, weightUnit) * 10) / 10 : 0;
  const wLabel = weightUnit === 'lbs' ? 'lbs' : 'kg';

  return (
    <View style={[wtS.tooltip, { borderColor: subText + '40' }]}>
      <Text style={[wtS.tDate, { color: subText }]}>{day.label} · {day.date}</Text>
      <View style={wtS.tRow}>
        <Text style={[wtS.tMain, { color: WEIGHT_ORANGE }]}>⚖️ {currentVal} {wLabel}</Text>
        {targetVal > 0 && (
          <Text style={[wtS.tSub, { color: subText }]}>
            {day.weightKg <= (targetWeight || 0) ? '✅' : '↓'} Goal: {targetVal} {wLabel}
          </Text>
        )}
      </View>
    </View>
  );
};

export const WeightBarChart: React.FC<WeightChartProps> = ({
  days, targetWeight = 0, subText, borderColor, textColor, weightUnit,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const WIDTH = wp('82%'), HEIGHT = hp('24%');
  const PL = wp('12%'), PR = wp('4%'), PT = hp('2%'), PB = hp('5%');
  const chartW = WIDTH - PL - PR, chartH = HEIGHT - PT - PB;

  const weights = days.map(d => UnitHelper.weight.toDisplay(d.weightKg, weightUnit));
  const targetVal = targetWeight > 0 ? UnitHelper.weight.toDisplay(targetWeight, weightUnit) : 0;
  
  const maxVal = useMemo(() => Math.ceil(Math.max(...weights, targetVal || 0, 1) + 2), [weights, targetVal]);
  const minVal = useMemo(() => Math.floor(Math.min(...weights, targetVal || 999) - 2), [weights, targetVal]);
  const range = maxVal - minVal || 1;
  const barW = Math.max(4, chartW / days.length - wp('1%'));

  const goalY = targetVal > 0 ? PT + chartH - ((targetVal - minVal) / range) * chartH : -999;

  return (
    <View>
      <Svg width={WIDTH} height={HEIGHT}>
        <Defs>
          <LinearGradient id="wBarGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={WEIGHT_ORANGE} stopOpacity={1} />
            <Stop offset="100%" stopColor={WEIGHT_ORANGE} stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        {/* Y-axis labels */}
        {[0, 0.5, 1].map((frac, i) => {
          const yv = minVal + range * frac;
          const y = PT + chartH - frac * chartH;
          return (
            <G key={i}>
              <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.5%')} fill={subText} textAnchor="end">
                {Math.round(yv)}
              </SvgText>
            </G>
          );
        })}
        {/* Goal line */}
        {targetWeight > 0 && goalY > 0 && (
          <Line x1={PL} y1={goalY} x2={PL + chartW} y2={goalY} stroke={WEIGHT_ORANGE} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.55} />
        )}
        {/* Bars */}
        {days.map((d, i) => {
          const wVal = UnitHelper.weight.toDisplay(d.weightKg, weightUnit);
          const pct = (wVal - minVal) / range;
          const barH = Math.max(2, pct * chartH);
          const x = PL + (i / days.length) * chartW + (chartW / days.length - barW) / 2;
          const y = PT + chartH - barH;
          const isSel = selected === i;
          const labelStr = days.length <= 12 ? d.label : i % 4 === 0 ? d.label : '';
          return (
            <AnimatedBar
              key={i}
              x={x}
              y={y}
              width={barW}
              height={barH}
              chartHeight={chartH}
              paddingTop={PT}
              isActive={wVal > 0}
              color={WEIGHT_ORANGE}
              label={labelStr}
              subText={isSel ? WEIGHT_ORANGE : subText}
              fontSize={wp('2.5%')}
              textY={HEIGHT - hp('0.5%')}
              delay={i * 50}
              gradientId={`weightBar-${i}`}
              inactiveColor={borderColor}
              onPress={() => setSelected(isSel ? null : i)}
              opacity={isSel ? 1 : 0.7}
            />
          );
        })}
      </Svg>
      {selected !== null && (
        <WeightTooltip day={days[selected]} targetWeight={targetWeight} textColor={textColor} subText={subText} weightUnit={weightUnit} />
      )}
    </View>
  );
};

export const WeightLineChart: React.FC<WeightChartProps> = ({
  days, targetWeight = 0, subText, borderColor, textColor, weightUnit,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const WIDTH = wp('82%'), HEIGHT = hp('24%');
  const PL = wp('12%'), PR = wp('4%'), PT = hp('2%'), PB = hp('5%');
  const chartW = WIDTH - PL - PR, chartH = HEIGHT - PT - PB;

  const weights = days.map(d => UnitHelper.weight.toDisplay(d.weightKg, weightUnit));
  const targetVal = targetWeight > 0 ? UnitHelper.weight.toDisplay(targetWeight, weightUnit) : 0;
  
  const maxVal = useMemo(() => Math.ceil(Math.max(...weights, targetVal || 0, 1) + 2), [weights, targetVal]);
  const minVal = useMemo(() => Math.floor(Math.min(...weights, targetVal || 999) - 2), [weights, targetVal]);
  const range = maxVal - minVal || 1;

  const goalY = targetVal > 0 ? PT + chartH - ((targetVal - minVal) / range) * chartH : -999;

  const points = useMemo(() => days.map((d, i) => {
    const wVal = UnitHelper.weight.toDisplay(d.weightKg, weightUnit);
    const x = PL + (i / Math.max(days.length - 1, 1)) * chartW;
    const y = PT + chartH - ((wVal - minVal) / range) * chartH;
    return { x, y };
  }), [days, minVal, range, chartW, chartH, weightUnit]);

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaPath = `${linePath} L${points[points.length - 1]?.x || 0},${PT + chartH} L${points[0]?.x || 0},${PT + chartH} Z`;

  return (
    <View>
      <Svg width={WIDTH} height={HEIGHT}>
        <Defs>
          <LinearGradient id="wLineGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={WEIGHT_ORANGE} stopOpacity={0.35} />
            <Stop offset="100%" stopColor={WEIGHT_ORANGE} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        {/* Y-axis labels */}
        {[0, 0.5, 1].map((frac, i) => {
          const yv = minVal + range * frac;
          const y = PT + chartH - frac * chartH;
          return (
            <G key={i}>
              <Line x1={PL} y1={y} x2={PL + chartW} y2={y} stroke={borderColor} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={PL - wp('1%')} y={y + 4} fontSize={wp('2.5%')} fill={subText} textAnchor="end">
                {Math.round(yv)}
              </SvgText>
            </G>
          );
        })}
        {/* Goal line */}
        {targetWeight > 0 && goalY > 0 && (
          <Line x1={PL} y1={goalY} x2={PL + chartW} y2={goalY} stroke={WEIGHT_ORANGE} strokeWidth={1.5} strokeDasharray="6,4" opacity={0.55} />
        )}
        {/* Area fill */}
        {points.length > 1 && <Path d={areaPath} fill="url(#wLineGrad)" />}
        {/* Line */}
        {points.length > 1 && <Path d={linePath} fill="none" stroke={WEIGHT_ORANGE} strokeWidth={2.5} />}
        {/* Dots */}
        {points.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={selected === i ? wp('1.5%') : wp('1%')}
            fill={selected === i ? WEIGHT_ORANGE : '#fff'} stroke={WEIGHT_ORANGE} strokeWidth={2}
            onPress={() => setSelected(selected === i ? null : i)} />
        ))}
        {/* X labels */}
        {days.map((d, i) => {
          const x = PL + (i / Math.max(days.length - 1, 1)) * chartW;
          return (
            <SvgText key={i} x={x} y={HEIGHT - hp('0.5%')} fontSize={wp('2.5%')} fill={selected === i ? WEIGHT_ORANGE : subText} textAnchor="middle">
              {days.length <= 12 ? d.label : i % 4 === 0 ? d.label : ''}
            </SvgText>
          );
        })}
      </Svg>
      {selected !== null && (
        <WeightTooltip day={days[selected]} targetWeight={targetWeight} textColor={textColor} subText={subText} weightUnit={weightUnit} />
      )}
    </View>
  );
};

const wtS = StyleSheet.create({
  tooltip: { marginTop: hp('1%'), borderRadius: wp('3%'), borderWidth: 1, padding: wp('3.5%') },
  tDate: { fontSize: wp('3%'), marginBottom: hp('0.5%') },
  tRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tMain: { fontSize: wp('4.5%'), fontWeight: '800' },
  tSub: { fontSize: wp('3.2%') },
});
