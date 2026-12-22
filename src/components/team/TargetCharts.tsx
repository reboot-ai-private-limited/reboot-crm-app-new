import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { Card, Row, SectionHeader } from '@/components/ui/layout';
import { SingleSelectFilter } from '@/components/ui/SingleSelectFilter';
import { rupees } from '@/lib/customers';
import { Achievements, monthShares, monthTotals, Share } from '@/lib/performance';
import { colors } from '@/theme';

const CHART_HEIGHT = 140;
const TEAM = 'Whole team';
/** Grey for the target, so that colour in the share chart only ever means people. */
const TARGET_COLOR = '#64748b';
const ACHIEVED_COLOR = '#257de0';

const monthName = (m: string, year = false) =>
  new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleDateString(undefined, year ? { month: 'long', year: 'numeric' } : { month: 'short' });

function Legend({ color, label, value }: { color: string; label: string; value?: string }) {
  return (
    <Row gap={6}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <AppText variant="label" color="textMuted" weight="400" numberOfLines={1} style={{ flex: value ? 1 : undefined }}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="label" weight="600">
          {value}
        </AppText>
      ) : null}
    </Row>
  );
}

/** A pie drawn as arcs of one thick circle stroke. */
function Pie({ slices, total }: { slices: Share[]; total: number }) {
  const size = 160;
  const radius = size / 4;
  const length = 2 * Math.PI * radius;
  return (
    <Svg width={size} height={size} style={{ alignSelf: 'center' }}>
      <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
        {slices.map((s, i) => {
          const before = slices.slice(0, i).reduce((sum, x) => sum + x.value, 0);
          return (
            <Circle
              key={s.name + i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth={radius * 2}
              strokeDasharray={[(s.value / total) * length, length]}
              strokeDashoffset={-(before / total) * length}
            />
          );
        })}
      </G>
    </Svg>
  );
}

/** Target against achieved by month (tap a month), and each person's share of that month. Admin only. */
export function TargetCharts({ data }: { data: Achievements }) {
  const today = new Date();
  // Local month, not UTC: in India the two differ for the first hours of the 1st.
  const nowMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [month, setMonth] = useState(() => (data.months.includes(nowMonth) ? nowMonth : data.months[data.months.length - 1]));
  const [person, setPerson] = useState(TEAM);

  // Two people with the same name need two different entries.
  const names = data.employees.map((e, i) => (data.employees.findIndex((x) => x.fullName === e.fullName) === i ? e.fullName : `${e.fullName} (${i + 1})`));
  const employeeId = data.employees[names.indexOf(person)]?.employeeId;

  const totals = monthTotals(data, employeeId);
  const picked = totals.find((t) => t.month === month) ?? totals[0];
  const max = Math.max(1, ...totals.flatMap((t) => [t.target, t.achieved]));
  const height = (value: number) => (value > 0 ? Math.max(3, (value / max) * CHART_HEIGHT) : 0);

  const slices = monthShares(data, picked.month);
  const total = slices.reduce((s, x) => s + x.value, 0);

  return (
    <>
      <Card style={{ gap: 12 }}>
        <SectionHeader title="Target and achieved" />
        <SingleSelectFilter title="Employee" options={[TEAM, ...names]} value={person} onChange={setPerson} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
          {totals.map((t) => {
            const on = t.month === picked.month;
            return (
              <Pressable key={t.month} onPress={() => setMonth(t.month)} style={[styles.month, on && styles.monthOn]} accessibilityLabel={monthName(t.month, true)}>
                <View style={styles.bars}>
                  <View style={[styles.bar, { height: height(t.target), backgroundColor: TARGET_COLOR }]} />
                  <View style={[styles.bar, { height: height(t.achieved), backgroundColor: ACHIEVED_COLOR }]} />
                </View>
                <AppText variant="caption" weight={on ? '600' : '400'} color={on ? 'primary' : 'textMuted'}>
                  {monthName(t.month)}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ gap: 6 }}>
          <AppText variant="label" weight="600">
            {monthName(picked.month, true)}
          </AppText>
          <Legend color={TARGET_COLOR} label="Target" value={rupees(picked.target)} />
          <Legend color={ACHIEVED_COLOR} label="Achieved" value={rupees(picked.achieved)} />
          <Legend color={colors.success} label="Collected" value={rupees(picked.collected)} />
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title={`Share of achieved · ${monthName(picked.month)}`} />
        {total === 0 ? (
          <AppText color="textMuted" align="center" style={{ paddingVertical: 24 }}>
            No deals closed in this month.
          </AppText>
        ) : (
          <>
            <Pie slices={slices} total={total} />
            <View style={{ gap: 6 }}>
              {slices.map((s, i) => (
                <Legend key={s.name + i} color={s.color} label={s.name} value={`${rupees(s.value)} · ${Math.round((s.value / total) * 100)}%`} />
              ))}
            </View>
            <AppText variant="label" color="textMuted" weight="400">
              Total {rupees(total)}
            </AppText>
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  month: { alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 6, borderRadius: 10 },
  monthOn: { backgroundColor: colors.primarySoft },
  bars: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 11, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  swatch: { width: 11, height: 11, borderRadius: 3 },
});
