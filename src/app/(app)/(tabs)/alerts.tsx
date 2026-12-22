import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Card, FilterChips, Header, IconBadge, IconButton, Row, Segmented } from '@/components/ui/layout';
import {
  AppNotification,
  fetchNotifications,
  isMeetingNotification,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATION_TABS,
  NotificationList,
  notificationStyle,
  setUnreadCount,
  timeAgo,
} from '@/lib/notifications';
import { colors } from '@/theme';

const FILTERS = ['All', 'Unread'];

function NotificationRow({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const style = notificationStyle[item.type] ?? { icon: 'bell' as const, tone: 'slate' as const };
  const unread = !item.readAt;
  // Meeting notifications are always shown as important: amber card, meeting icon, bold text, an "Important" tag.
  const meeting = isMeetingNotification(item.type, item.title);
  return (
    <Card
      style={{ ...styles.row, ...(unread ? styles.rowUnread : null), ...(meeting ? (unread ? styles.rowMeeting : styles.rowMeetingRead) : null) }}
      onPress={onPress}>
      <IconBadge icon={meeting ? 'video' : style.icon} tone={meeting ? 'warning' : style.tone} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText weight={meeting ? '700' : unread ? '600' : '400'} numberOfLines={2}>
          {item.title}
        </AppText>
        {item.body ? (
          <AppText variant="label" color={meeting ? 'text' : 'textMuted'} weight="400" numberOfLines={2}>
            {item.body}
          </AppText>
        ) : null}
        <Row gap={6} style={{ marginTop: 2 }}>
          <AppText variant="caption" color="textSubtle">
            {timeAgo(item.createdAt)}
          </AppText>
          {meeting ? (
            <AppText variant="caption" weight="700" color="warning">
              · Important
            </AppText>
          ) : item.priority === 'HIGH' && unread ? (
            <AppText variant="caption" weight="600" color="danger">
              · High priority
            </AppText>
          ) : null}
        </Row>
      </View>
      {unread ? <View style={[styles.dot, item.priority === 'HIGH' && { backgroundColor: colors.danger }, meeting && { backgroundColor: colors.warning }]} /> : null}
    </Card>
  );
}

export default function AlertsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState('All');
  const unreadOnly = filter === 'Unread';
  const [tab, setTab] = useState<string>(NOTIFICATION_TABS[0].label);
  const group = NOTIFICATION_TABS.find((t) => t.label === tab)?.group;
  // Unread across everything and per tab, as the server counts them (not only the rows loaded so far).
  const [unread, setUnread] = useState(0);
  const [unreadByGroup, setUnreadByGroup] = useState<NotificationList['unreadByGroup']>();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  // A newer request supersedes an older one (filter changed while loading).
  const requestId = useRef(0);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const id = ++requestId.current;
      if (mode === 'refresh') setRefreshing(true);
      try {
        const res = await fetchNotifications({ unread: unreadOnly, group });
        if (id !== requestId.current) return;
        setItems(res.data);
        setTotal(res.total);
        setPage(1);
        setUnread(res.unread);
        setUnreadByGroup(res.unreadByGroup);
        setUnreadCount(res.unread);
        setError('');
      } catch (e) {
        if (id === requestId.current) setError((e as Error).message);
      } finally {
        if (id === requestId.current) {
          setLoaded(true);
          setRefreshing(false);
        }
      }
    },
    [unreadOnly, group],
  );

  // Another tab or filter shows the skeleton, not the previous tab's rows.
  const changeView = (apply: () => void) => {
    setLoaded(false);
    setItems([]);
    setTotal(0);
    setError('');
    apply();
  };

  // Refresh whenever the tab is shown or the filter changes, so new notifications are there on return.
  useFocusEffect(
    useCallback(() => {
      load('initial');
    }, [load]),
  );

  const loadMore = async () => {
    setLoadingMore(true);
    const id = requestId.current;
    try {
      const res = await fetchNotifications({ unread: unreadOnly, group, page: page + 1 });
      if (id !== requestId.current) return; // the tab or filter changed meanwhile
      // Keep what is already shown; skip anything that arrived twice because new notifications shifted the pages.
      setItems((cur) => [...cur, ...res.data.filter((n) => !cur.some((c) => c._id === n._id))]);
      setTotal(res.total);
      setPage(page + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const open = async (n: AppNotification) => {
    if (!n.readAt) {
      // Show it as read right away; the server catches up in the background.
      setItems((cur) => cur.map((x) => (x._id === n._id ? { ...x, readAt: new Date().toISOString() } : x)));
      markNotificationRead(n._id)
        .then(() => load('initial'))
        .catch(() => load('initial')); // put the list back in step with the server if it failed
    }
    if (n.leadId?._id) router.push({ pathname: '/lead/[id]', params: { id: n.leadId._id } });
    else if (n.customerId?._id) router.push({ pathname: '/customers/[id]', params: { id: n.customerId._id } });
  };

  const readAll = async () => {
    try {
      await markAllNotificationsRead();
    } catch (e) {
      setError((e as Error).message);
    }
    load('initial');
  };

  const counts = Object.fromEntries(NOTIFICATION_TABS.map((t) => [t.label, t.group ? (unreadByGroup?.[t.group] ?? 0) : unread]));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header
        title="Alerts"
        subtitle={!loaded ? 'Loading…' : unread ? `${unread} unread` : 'You are all caught up'}
        right={unread ? <IconButton icon="check" onPress={readAll} /> : undefined}
      />
      <View style={styles.controls}>
        <FilterChips items={NOTIFICATION_TABS.map((t) => t.label)} value={tab} counts={counts} onChange={(v) => v !== tab && changeView(() => setTab(v))} />
        <Segmented items={FILTERS} value={filter} onChange={(v) => v !== filter && changeView(() => setFilter(v))} />
      </View>

      {!loaded ? (
        <ListSkeleton />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n._id}
          renderItem={({ item }) => <NotificationRow item={item} onPress={() => open(item)} />}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name={error ? 'alert' : 'bell'} size={32} color={error ? 'danger' : 'textSubtle'} />
              <AppText color={error ? 'danger' : 'textMuted'} align="center">
                {error ||
                  (unreadOnly
                    ? 'No unread alerts.'
                    : group
                      ? `No ${tab} alerts yet.`
                      : 'No alerts yet. Follow-ups, meetings and new leads show up here.')}
              </AppText>
              {error ? (
                <AppText color="primary" weight="600" onPress={() => load('initial')}>
                  Try again
                </AppText>
              ) : null}
            </View>
          }
          ListFooterComponent={
            items.length < total ? (
              <View style={{ paddingTop: 4 }}>
                <Button label="Load more" variant="outline" loading={loadingMore} onPress={loadMore} />
              </View>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  controls: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
  list: { paddingHorizontal: 20, paddingBottom: 40, gap: 10, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rowUnread: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  rowMeeting: { backgroundColor: colors.warningSoft, borderColor: colors.warning, borderLeftWidth: 4 },
  rowMeetingRead: { backgroundColor: colors.surface, borderColor: colors.warningSoft, borderLeftWidth: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 6 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 60 },
});
