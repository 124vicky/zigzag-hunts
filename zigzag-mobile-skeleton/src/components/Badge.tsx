import { StyleSheet, Text, View } from 'react-native';
import { C, FONT, RADIUS } from '../../theme';

type Props = {
  label: string;
  color?: string;
  small?: boolean;
};

function alpha(color: string, suffix = '22') {
  if (color.startsWith('#') && color.length === 7) {
    return `${color}${suffix}`;
  }
  return C.surfaceHi;
}

export function Badge({ label, color = C.teal, small = false }: Props) {
  return (
    <View
      style={[
        styles.badge,
        {
          borderColor: color,
          backgroundColor: alpha(color, '1C'),
          paddingHorizontal: small ? 6 : 8,
          paddingVertical: small ? 2 : 4
        }
      ]}
    >
      <Text style={[styles.text, { color, fontSize: small ? 10 : 11 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: RADIUS.full
  },
  text: {
    fontFamily: FONT.bodyBold
  }
});
