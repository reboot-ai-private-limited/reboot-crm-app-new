import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export function formatDateTime(d: Date) {
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatDate(d: Date) {
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Date + time picker (or date only with `dateOnly`). Android: native date then time dialogs.
 * iOS: inline picker in a sheet.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  dateOnly,
  compact,
  empty,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  dateOnly?: boolean;
  /** Small one-line button with the label inside it (for filter bars). */
  compact?: boolean;
  /** Compact only: no date chosen yet. Shows "Any"; the picker still opens on `value`. */
  empty?: boolean;
}) {
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode: 'date',
        minimumDate,
        maximumDate,
        onValueChange: (_e, date) => {
          if (dateOnly) return onChange(date);
          DateTimePickerAndroid.open({
            value: date,
            mode: 'time',
            onValueChange: (_e2, time) => {
              const d = new Date(date);
              d.setHours(time.getHours(), time.getMinutes(), 0, 0);
              onChange(d);
            },
          });
        },
      });
    } else {
      setDraft(value);
      setIosOpen(true);
    }
  };

  return (
    <View style={{ gap: 6 }}>
      {compact ? null : (
        <AppText variant="label" color="textMuted">
          {label}
        </AppText>
      )}
      {compact ? (
        // One short line: "From  1 Oct 26"
        <Pressable onPress={open} style={styles.compact}>
          <AppText variant="caption" color="textMuted">
            {label}
          </AppText>
          <AppText variant="label" weight="600" numberOfLines={1} style={{ flex: 1 }}>
            {empty ? 'Any' : value.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: '2-digit' })}
          </AppText>
          <Icon name="calendar" size={14} color="textSubtle" />
        </Pressable>
      ) : (
        <Pressable onPress={open} style={styles.box}>
          <Icon name="calendar" size={18} color="textSubtle" />
          <AppText style={{ flex: 1 }}>{dateOnly ? formatDate(value) : formatDateTime(value)}</AppText>
          <Icon name="chevD" size={18} color="textSubtle" />
        </Pressable>
      )}

      {Platform.OS === 'ios' ? (
        <Sheet visible={iosOpen} title={label} onClose={() => setIosOpen(false)}>
          <DateTimePicker value={draft} mode={dateOnly ? 'date' : 'datetime'} display="inline" minimumDate={minimumDate} maximumDate={maximumDate} onValueChange={(_e, d) => setDraft(d)} />
          <Button
            label="Done"
            onPress={() => {
              onChange(draft);
              setIosOpen(false);
            }}
          />
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 13, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  compact: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
});
