import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';

export function AuthLoadingScreen() {
  return (
    <View style={styles.root}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={styles.text}>Loading session...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 12 },
  text: { color: colors.dim }
});
