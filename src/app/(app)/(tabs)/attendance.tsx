import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { Card, Header, Row } from '@/components/ui/layout';
import { Pager } from '@/components/ui/Pager';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { api } from '@/lib/api';
import { AttendanceDay, fetchAttendance } from '@/lib/reporting';
import { colors } from '@/theme';

const timeOf = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '–');
const hoursOf = (a?: string, b?: string) => (a && b ? `${((new Date(b).getTime() - new Date(a).getTime()) / 3_600_000).toFixed(1)} h` : '–');

// The Developer's and Digital Marketing's screen: their own attendance, month by month (same as the web's "My attendance").
export default function MyAttendance() {
  const now = new Date();
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [days, setDays] = useState<AttendanceDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  // Only the latest request may set the screen: the month can change while one is still running.
  const request = useRef(0);

  const load = useCallback(async () => {
    const mine = ++request.current;
    try {
      const me = await api<{ _id?: string; id?: string }>('/employees/me');
      const list = await fetchAttendance((me._id ?? me.id) as string, month.getFullYear(), month.getMonth() + 1);
      if (mine !== request.current) return;
      setDays([...list].sort((a, b) => b.date.localeCompare(a.date)));
      setError('');
    } catch (e) {
      if (mine !== request.current) return;
      setError((e as Error).message);
    }
    setLoading(false);
    setRefreshing(false);
  }, [month]);

  // Also reloads each time the tab is opened again.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const shiftMonth = (n: number) => {
    setLoading(true);
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  };
  const counted = days.reduce((sum, d) => sum + (d.value || 0), 0);
  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const isThisMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header title="My attendance" subtitle="The days you were active" />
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
        <Pager label={monthLabel} onPrev={() => shiftMonth(-1)} onNext={() => shiftMonth(1)} nextDisabled={isThisMonth} />

        {loading ? (
          <ListSkeleton count={4} padded={false} />
        ) : error ? (
          <Card borderColor="danger">
            <Row>
              <Icon name="alert" size={18} color="danger" />
              <AppText color="danger" style={{ flex: 1 }}>
                {error}
              </AppText>
              <AppText
                color="primary"
                weight="600"
                onPress={() => {
                  setLoading(true);
                  load();
                }}>
                Retry
              </AppText>
            </Row>
          </Card>
        ) : (
          <>
            <Card style={{ gap: 2 }}>
              <AppText variant="heading">{counted}</AppText>
              <AppText variant="caption" color="textMuted">
                {counted === 1 ? 'day counted' : 'days counted'} · {days.length} active
              </AppText>
            </Card>

            <Card style={{ gap: 0, paddingVertical: 4 }}>
              {days.length === 0 ? (
                <AppText variant="label" color="textMuted" weight="400" style={styles.row}>
                  No attendance in {monthLabel}.
                </AppText>
              ) : (
                days.map((d, i) => {
                  const tone = d.value === 1 ? 'success' : d.value === 0.5 ? 'warning' : 'danger';
                  return (
                    <View key={d._id} style={[styles.row, i > 0 && styles.divider]}>
                      <Row>
                        <View style={{ flex: 1, gap: 2 }}>
                          <AppText weight="500">
                            {new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                          </AppText>
                          <AppText variant="label" color="textMuted" weight="400">
                            {timeOf(d.firstActivityAt)} – {timeOf(d.lastActivityAt)} · {hoursOf(d.firstActivityAt, d.lastActivityAt)}
                          </AppText>
                        </View>
                        <AppText variant="label" weight="600" color={tone}>
                          {d.value === 1 ? 'Full day' : d.value === 0.5 ? 'Half day' : 'No day'}
                        </AppText>
                      </Row>
                    </View>
                  );
                })
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 4, gap: 14, paddingBottom: 40 },
  row: { paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
});
