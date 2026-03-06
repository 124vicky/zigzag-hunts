import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

type Props = {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  actionLabel?: string;
  onActionPress?: () => void;
  actionLoading?: boolean;
};

export function ListRow({
  title,
  subtitle,
  onPress,
  actionLabel,
  onActionPress,
  actionLoading = false
}: Props) {
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]} onPress={onPress}>
      <View style={styles.left}>
        <Text style={[styles.title, typography.bodyBold]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, typography.body]}>{subtitle}</Text> : null}
      </View>

      {actionLabel && onActionPress ? (
        <Pressable style={styles.actionButton} onPress={onActionPress} disabled={actionLoading}>
          <Text style={[styles.actionText, typography.meta]}>{actionLoading ? 'WAIT' : actionLabel}</Text>
        </Pressable>
      ) : (
        <Text style={styles.chev}>›</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    shadowColor: '#010509',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4
  },
  rowPressed: { backgroundColor: colors.panelAlt, transform: [{ scale: 0.99 }] },
  left: { flex: 1 },
  title: { color: colors.text },
  subtitle: { color: colors.dim, marginTop: 4 },
  chev: { color: colors.accentAlt, fontSize: 22 },
  actionButton: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ffad6f',
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  actionText: { color: colors.bg, fontWeight: '800' }
});
