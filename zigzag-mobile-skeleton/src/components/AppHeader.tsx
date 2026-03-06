import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

type Props = {
  title: string;
  subtitle?: string;
};

export function AppHeader({ title, subtitle }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.tagRow}>
        <View style={styles.tagDot} />
        <Text style={[styles.tagText, typography.meta]}>ZIGZAG NETWORK</Text>
      </View>
      <Text style={[styles.title, typography.title]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, typography.body]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6
  },
  tagDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.accentAlt
  },
  tagText: {
    color: colors.dim,
    opacity: 0.85
  },
  title: { color: colors.text, textShadowColor: 'rgba(94,210,232,0.18)', textShadowRadius: 6 },
  subtitle: { color: colors.dim, marginTop: 6, maxWidth: '92%' }
});
