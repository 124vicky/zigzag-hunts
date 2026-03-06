import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { C, FONT, RADIUS } from '../../theme';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: 'solid' | 'outline';
  fullWidth?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function OrangeButton({
  label,
  onPress,
  variant = 'solid',
  fullWidth = true,
  disabled = false,
  style
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        fullWidth ? styles.full : styles.small,
        variant === 'solid' ? styles.solid : styles.outline,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style
      ]}
    >
      <Text style={[styles.label, variant === 'solid' ? styles.solidText : styles.outlineText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 14
  },
  full: { width: '100%' },
  small: { alignSelf: 'flex-start' },
  solid: { backgroundColor: C.accent },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: C.accent
  },
  label: {
    fontFamily: FONT.bodyBold,
    fontWeight: '700',
    letterSpacing: 0.2
  },
  solidText: { color: C.white },
  outlineText: { color: C.accent },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.5 }
});
