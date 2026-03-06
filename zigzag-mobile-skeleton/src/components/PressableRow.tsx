import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { StyleSheet, Text, TouchableHighlight, View } from 'react-native';
import { C, FONT, RADIUS } from '../../theme';

type Props = {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  leftIcon?: ReactNode;
  danger?: boolean;
  rightText?: string;
};

export function PressableRow({ title, subtitle, onPress, leftIcon, danger = false, rightText }: Props) {
  const tone = danger ? C.live : C.text;

  return (
    <TouchableHighlight underlayColor={C.surfaceHi} onPress={onPress} style={styles.outer}>
      <View style={styles.row}>
        <View style={[styles.iconBox, danger ? styles.iconDanger : null]}>{leftIcon}</View>
        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: tone }]}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {rightText ? <Text style={styles.rightText}>{rightText}</Text> : null}
        <Ionicons name="chevron-forward" size={18} color={danger ? C.live : C.textSub} />
      </View>
    </TouchableHighlight>
  );
}

const styles = StyleSheet.create({
  outer: { borderRadius: RADIUS.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconDanger: {
    backgroundColor: '#FF3B5C2E'
  },
  textWrap: { flex: 1 },
  title: {
    fontSize: 14,
    fontFamily: FONT.bodyMed
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
    color: C.textSub,
    fontFamily: FONT.body
  },
  rightText: {
    fontSize: 12,
    color: C.textSub,
    fontFamily: FONT.bodyMed
  }
});
