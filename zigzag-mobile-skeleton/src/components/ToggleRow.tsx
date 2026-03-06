import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

type Props = {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
};

export function ToggleRow({ label, value, onValueChange }: Props) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, typography.bodyBold]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        thumbColor={value ? colors.accent : '#d2d6df'}
        trackColor={{ false: '#51658d', true: '#2f5876' }}
      />
    </View>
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
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  label: { color: colors.text }
});
