import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PayableDaysList } from '@/components/team/PayableDaysList';
import { TargetCharts } from '@/components/team/TargetCharts';
import { AppText } from '@/components/ui/AppText';
import { Card, Header, Row, Segmented } from '@/components/ui/layout';
import { Icon } from '@/components/ui/Icon';
import { Pager } from '@/components/ui/Pager';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { Achievements, PayableRow, startYearOf } from '@/lib/performance';
import { fetchAchievements, fetchPayableDays } from '@/lib/reporting';
import { colors } from '@/theme';

const VIEWS = ['Payable days', 'Targets'];
/** Financial years offered, like the web: this one and the two before. */
const YEARS_BACK = 2;

type Loaded = { key: string; rows?: PayableRow[]; data?: Achievements; error?: string };

// Admin: payable days per employee for a month, and the target charts for a financial year (web Team page).
export default function Performance() {
  const router = useRouter();
  const now = new Date();
  const [view, setView] = useState(VIEWS[0]);
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [startYear, setStartYear] = useState(() => startYearOf(now));
  const [result, setResult] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const payable = view === VIEWS[0];
  const monthId = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const financialYear = `${startYear}-${startYear + 1}`;
  // What is on screen must be for the view and period now chosen; anything else counts as still loading.
  const key = payable ? monthId : financialYear;

  const load = useCallback(() => {
    let stale = false;
    const request: Promise<Loaded> = payable ? fetchPayableDays(key).then((rows) => ({ key, rows })) : fetchAchievements(key).then((data) => ({ key, data }));
    request
      .catch((e: Error): Loaded => ({ key, error: e.message }))
      .then((next) => {
        if (stale) return;
        setResult(next);
        setRefreshing(false);
      });
    return () => {
      stale = true;
    };
  }, [payable, key]);

  // Also reloads on coming back, so a target saved meanwhile shows.
  useFocusEffect(load);

  const current = result?.key === key ? result : null;
  const thisYear = startYearOf(now);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header title="Performance" subtitle="Payable days and targets" back />
      <View style={styles.controls}>
        <Segmented items={VIEWS} value={view} onChange={setView} />
        {payable ? (
          <Pager
            label={month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            onPrev={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
            onNext={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
            nextDisabled={month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()}
          />
        ) : (
          <Pager
            label={`FY ${startYear}-${String(startYear + 1).slice(2)}`}
            onPrev={() => setStartYear((y) => Math.max(thisYear - YEARS_BACK, y - 1))}
            onNext={() => setStartYear((y) => y + 1)}
            nextDisabled={startYear >= thisYear}
          />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.primary}
          />
        }>
        {!current ? (
          <ListSkeleton padded={false} />
        ) : current.error ? (
          <Card borderColor="danger">
            <Row>
              <Icon name="alert" size={18} color="danger" />
              <AppText color="danger" style={{ flex: 1 }}>
                {current.error}
              </AppText>
              <AppText
                color="primary"
                weight="600"
                onPress={() => {
                  setResult(null);
                  load();
                }}>
                Retry
              </AppText>
            </Row>
          </Card>
        ) : current.rows ? (
          <PayableDaysList
            rows={current.rows}
            month={monthId}
            onPress={(r) => router.push({ pathname: '/team/[id]', params: { id: r.employeeId, name: r.fullName, role: r.role, mobile: r.mobile, status: r.status } })}
          />
        ) : current.data ? (
          <TargetCharts key={current.key} data={current.data} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  controls: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 12, flexGrow: 1 },
});
