import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { DatePairFilter } from '@/components/ui/DatePairFilter';
import { Avatar, Card, Field, Header, Row, Segmented } from '@/components/ui/layout';
import { MultiSelectFilter } from '@/components/ui/MultiSelectFilter';
import { CustomerRow, fetchAllCustomers, RenewalFilter, rmName, rupees } from '@/lib/customers';
import { titleCase } from '@/lib/leads';
import { dialDigits } from '@/lib/phone';
import { ymd } from '@/lib/reporting';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';

const TABS = ['All', 'Expiring Soon', 'Expired'];
const TAB_FILTER: Record<string, RenewalFilter | undefined> = { 'Expiring Soon': 'soon', Expired: 'overdue' };

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function CustomerCard({ customer, renewal, onPress }: { customer: CustomerRow; renewal?: RenewalFilter; onPress: () => void }) {
  // The date that put this customer on the Expiring Soon or Expired tab.
  const expiry = renewal === 'soon' ? customer.nextRenewalDate : renewal === 'overdue' ? customer.overdueRenewalDate : null;
  const name = customer.businessName || customer.contactName;
  const sub = [customer.contactName, titleCase(customer.city)].filter(Boolean).join(' · ');
  const services = customer.services.map((s) => s.name).join(', ');
  const due = customer.totalReceivable > 0;

  return (
    <Card style={{ gap: 10 }} onPress={onPress}>
      <Row>
        <Avatar name={name} size={40} />
        <View style={{ flex: 1 }}>
          <AppText variant="section" numberOfLines={1}>
            {name}
          </AppText>
          {sub ? (
            <AppText variant="label" color="textMuted" weight="400" numberOfLines={1}>
              {sub}
            </AppText>
          ) : null}
        </View>
        {customer.mobile ? (
          <Pressable onPress={() => Linking.openURL(`tel:+${dialDigits(customer)}`)} style={styles.call} hitSlop={8}>
            <Icon name="phone" size={16} color="success" />
          </Pressable>
        ) : null}
      </Row>
      {services ? (
        <AppText variant="label" color="textMuted" weight="400" numberOfLines={1}>
          {services}
        </AppText>
      ) : null}
      {expiry ? (
        <AppText variant="label" weight="600" color={renewal === 'overdue' ? 'danger' : 'warning'}>
          {renewal === 'overdue' ? 'Expired' : 'Expires'} {shortDate(expiry)}
        </AppText>
      ) : null}
      {/* The server sends no totals to someone who does not see customers' money. */}
      {customer.totalPaid !== undefined ? (
        <Row gap={8}>
          <View style={[styles.chip, { backgroundColor: colors.successSoft }]}>
            <AppText variant="caption" weight="600" color="success">
              Paid {rupees(customer.totalPaid)}
            </AppText>
          </View>
          <View style={[styles.chip, { backgroundColor: due ? colors.warningSoft : colors.slateSoft }]}>
            <AppText variant="caption" weight="600" color={due ? 'warning' : 'slate'}>
              Due {rupees(customer.totalReceivable)}
            </AppText>
          </View>
        </Row>
      ) : null}
    </Card>
  );
}

export default function CustomersScreen() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  // Admin: filter by the employee(s) the customers belong to.
  const [employeeSel, setEmployeeSel] = useState<string[]>([]);

  const [tab, setTab] = useState(TABS[0]);
  const [dateFrom, setDateFrom] = useState<Date | null>(null);
  const [dateTo, setDateTo] = useState<Date | null>(null);
  const renewal = TAB_FILTER[tab];
  const from = dateFrom ? ymd(dateFrom) : undefined;
  const to = dateTo ? ymd(dateTo) : undefined;
  // What the dates mean on this tab.
  const dateLabel = renewal === 'soon' ? 'Expires' : renewal === 'overdue' ? 'Expired' : 'Onboarded';

  // Every customer matching the search, tab and dates; the employee filter is applied on top.
  const [allCustomers, setAllCustomers] = useState<CustomerRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  // The list is 'loading' until a response for the current search, tab and dates has arrived.
  const filters = useMemo(() => ({ search: query, renewal, dateFrom: from, dateTo: to }), [query, renewal, from, to]);
  const [loadedKey, setLoadedKey] = useState<object | null>(null);
  const loading = loadedKey !== filters;

  // Debounce typing so we don't hit the API on every key.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const id = ++requestId.current;
      if (mode === 'refresh') setRefreshing(true);
      setError('');
      try {
        const res = await fetchAllCustomers(filters);
        if (id !== requestId.current) return; // a newer search superseded this one
        setAllCustomers(res);
      } catch (e) {
        if (id === requestId.current) setError((e as Error).message);
      } finally {
        if (id === requestId.current) {
          setLoadedKey(filters);
          setRefreshing(false);
        }
      }
    },
    [filters],
  );

  // (Re)load when the search, tab or dates change, and on coming back to the screen (e.g. after adding a customer).
  // State is only set after the await.
  useFocusEffect(
    useCallback(() => {
      const id = ++requestId.current;
      fetchAllCustomers(filters)
        .then((res) => {
          if (id !== requestId.current) return;
          setAllCustomers(res);
          setError('');
        })
        .catch((e: Error) => {
          if (id === requestId.current) setError(e.message);
        })
        .finally(() => {
          if (id === requestId.current) {
            setLoadedKey(filters);
            setRefreshing(false);
          }
        });
    }, [filters]),
  );

  // Employee options come from the customers that are actually there.
  const employeeOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const c of allCustomers) if (c.assignedRM) names.set(c.assignedRM._id, rmName(c.assignedRM));
    const counts = new Map<string, number>();
    for (const c of allCustomers) if (c.assignedRM) counts.set(c.assignedRM._id, (counts.get(c.assignedRM._id) ?? 0) + 1);
    return [...names.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => ({ value, label, count: counts.get(value) }));
  }, [allCustomers]);

  const customers = useMemo(
    () => (employeeSel.length === 0 ? allCustomers : allCustomers.filter((c) => !!c.assignedRM && employeeSel.includes(c.assignedRM._id))),
    [allCustomers, employeeSel],
  );
  const total = customers.length;
  const filtered = !!(query || renewal || from || to || employeeSel.length > 0);

  const clearDates = () => {
    setDateFrom(null);
    setDateTo(null);
  };
  // A new tab starts clean: its dates mean something else, and its employees may differ.
  const changeTab = (next: string) => {
    if (next === tab) return;
    setTab(next);
    clearDates();
    setEmployeeSel([]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header
        title={isAdmin ? 'All customers' : 'My customers'}
        subtitle={loading ? 'Loading…' : `${total} ${total === 1 ? 'customer' : 'customers'}`}
        back
      />
      <View style={styles.controls}>
        <Segmented items={TABS} value={tab} onChange={changeTab} />
        <Field icon="search" placeholder="Search name, business or phone" value={search} onChangeText={setSearch} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {isAdmin ? <MultiSelectFilter label="Employee" options={employeeOptions} selected={employeeSel} onChange={setEmployeeSel} /> : null}
          <DatePairFilter
            label={dateLabel}
            from={dateFrom}
            to={dateTo}
            onChange={(nextFrom, nextTo) => {
              setDateFrom(nextFrom);
              setDateTo(nextTo);
            }}
          />
        </ScrollView>
      </View>

      {loading ? (
        <ListSkeleton />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(c) => c._id}
          renderItem={({ item }) => (
            <CustomerCard customer={item} renewal={renewal} onPress={() => router.push({ pathname: '/customers/[id]', params: { id: item._id } })} />
          )}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name={error ? 'alert' : 'briefcase'} size={32} color={error ? 'danger' : 'textSubtle'} />
              <AppText color={error ? 'danger' : 'textMuted'} align="center">
                {error || (filtered ? 'No customers match these filters.' : 'No customers yet.')}
              </AppText>
              {error ? (
                <AppText color="primary" weight="600" onPress={() => load('initial')}>
                  Try again
                </AppText>
              ) : null}
            </View>
          }
        />
      )}

      <Pressable onPress={() => router.push('/customers/new')} style={styles.fab} accessibilityLabel="Add customer">
        <Icon name="plus" size={26} color="surface" />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  controls: { paddingHorizontal: 20, gap: 12, paddingBottom: 12 },
  // Bottom room so the last card is not hidden behind the add button.
  list: { paddingHorizontal: 20, paddingBottom: 96, gap: 12, flexGrow: 1 },
  fab: { position: 'absolute', right: 20, bottom: 28, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, elevation: 4, shadowColor: '#0F172A', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  call: { padding: 9, borderRadius: 10, backgroundColor: colors.successSoft },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 60 },
});
