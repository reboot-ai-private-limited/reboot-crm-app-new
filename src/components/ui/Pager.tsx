import { Pressable, StyleSheet } from 'react-native';

import { colors } from '@/theme';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { Row } from './layout';

/** "< September 2026 >" / "< Today >" pager. `next` is disabled when it would go into the future. */
export function Pager({ label, onPrev, onNext, nextDisabled }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled: boolean }) {
  return (
    <Row style={styles.pager}>
      <Pressable onPress={onPrev} hitSlop={10} style={styles.pagerBtn}>
        <Icon name="chevL" size={18} />
      </Pressable>
      <AppText weight="600" align="center" style={{ flex: 1 }}>
        {label}
      </AppText>
      <Pressable onPress={nextDisabled ? undefined : onNext} hitSlop={10} style={[styles.pagerBtn, nextDisabled && { opacity: 0.3 }]}>
        <Icon name="chevR" size={18} />
      </Pressable>
    </Row>
  );
}

const styles = StyleSheet.create({
  pager: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 6 },
  pagerBtn: { padding: 6, borderRadius: 8 },
});
