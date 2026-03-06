import { Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, disabled = false }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, disabled ? styles.buttonDisabled : null, pressed ? styles.buttonPressed : null]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={[styles.label, typography.meta]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.accent,
    borderRadius: 14,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ffad6f'
  },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  buttonDisabled: { opacity: 0.55 },
  label: { color: colors.bg, fontWeight: '800', letterSpacing: 0.8 }
});
