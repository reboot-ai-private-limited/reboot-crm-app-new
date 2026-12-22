import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { DateTimeField } from './DateTimeField';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const short = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/**
 * A From–To dropdown that sits beside the other filters. Unlike DateRangeFilter it starts empty (no date filter),
 * either end may be left open, and future dates are allowed (expiry dates).
 */
export function DatePairFilter({
  label,
  from,
  to,
  onChange,
}: {
  label: string;
  from: Date | null;
  to: Date | null;
  onChange: (from: Date | null, to: Date | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const on = !!(from || to);
  const text = from && to ? `${short(from)} – ${short(to)}` : from ? `From ${short(from)}` : to ? `To ${short(to)}` : label;

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.box, on && styles.boxOn]}>
        <AppText variant="label" weight={on ? '600' : '400'} color={on ? 'primary' : 'textMuted'} numberOfLines={1} style={{ flexShrink: 1 }}>
          {text}
        </AppText>
        <Icon name="calendar" size={15} color={on ? 'primary' : 'textSubtle'} />
      </Pressable>

      <Sheet visible={open} title={`${label} date`} onClose={() => setOpen(false)}>
        <View style={{ gap: 12 }}>
          <DateTimeField label="From" dateOnly compact empty={!from} value={from ?? to ?? new Date()} maximumDate={to ?? undefined} onChange={(d) => onChange(d, to)} />
          <DateTimeField label="To" dateOnly compact empty={!to} value={to ?? from ?? new Date()} minimumDate={from ?? undefined} onChange={(d) => onChange(from, d)} />
          <View style={styles.footer}>
            <Button label="Clear" variant="outline" flex disabled={!on} onPress={() => onChange(null, null)} />
            <Button label="Done" flex onPress={() => setOpen(false)} />
          </View>
        </View>
      </Sheet>
    </>
  );
}

// Same look as the MultiSelectFilter button next to it.
const styles = StyleSheet.create({
  box: { minWidth: 104, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  boxOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  footer: { flexDirection: 'row', gap: 12 },
});
