import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { Avatar, Card, Field, Row } from '@/components/ui/layout';
import { daysInMonth, lossOfPay, PayableRow } from '@/lib/performance';
import { ROLE_LABEL } from '@/lib/reporting';
import { ColorName, colors } from '@/theme';

function Days({ label, value, tone }: { label: string; value: number; tone?: ColorName }) {
  return (
    <View style={styles.cell}>
      <AppText variant="section" color={tone ?? 'text'}>
        {value}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}

/** Every employee's month: calendar days, payable days (worked plus paid Sundays and holidays) and loss of pay. */
export function PayableDaysList({ rows, month, onPress }: { rows: PayableRow[]; month: string; onPress: (row: PayableRow) => void }) {
  const [search, setSearch] = useState('');
  const s = search.trim().toLowerCase();
  const shown = s ? rows.filter((r) => r.fullName.toLowerCase().includes(s) || r.mobile.includes(s)) : rows;
  const working = daysInMonth(month);

  return (
    <>
      <Field icon="search" placeholder="Search name or mobile" value={search} onChangeText={setSearch} />
      {shown.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="users" size={32} color="textSubtle" />
          <AppText color="textMuted" align="center">
            No employees found.
          </AppText>
        </View>
      ) : (
        shown.map((r) => (
          <Card key={r.employeeId} style={{ gap: 10 }} onPress={() => onPress(r)}>
            <Row>
              <Avatar name={r.fullName} size={38} />
              <View style={{ flex: 1 }}>
                <AppText variant="section" numberOfLines={1}>
                  {r.fullName}
                </AppText>
                <AppText variant="label" color="textMuted" weight="400">
                  {ROLE_LABEL[r.role] ?? r.role}
                  {r.status === 'Active' ? '' : ` · ${r.status}`}
                </AppText>
              </View>
            </Row>
            <View style={styles.days}>
              <Days label="Working" value={working} />
              <Days label="Payable" value={r.payable} tone="primary" />
              <Days label="LOP" value={lossOfPay(r)} tone={lossOfPay(r) > 0 ? 'danger' : 'text'} />
            </View>
          </Card>
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 8 },
  cell: { flex: 1, alignItems: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingTop: 40 },
});
