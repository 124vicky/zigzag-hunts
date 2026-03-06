import { StyleSheet, Text } from 'react-native';
import { C, FONT } from '../../theme';

type Props = {
  label: string;
};

export function SectionLabel({ label }: Props) {
  return <Text style={styles.label}>{label.toUpperCase()}</Text>;
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    color: C.teal,
    letterSpacing: 1.5,
    fontFamily: FONT.bodyBold,
    fontWeight: '700',
    marginBottom: 10
  }
});
