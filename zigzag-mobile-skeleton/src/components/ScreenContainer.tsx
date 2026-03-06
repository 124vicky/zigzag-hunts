import { PropsWithChildren, useEffect, useRef } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

export function ScreenContainer({ children }: PropsWithChildren) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [opacity, translateY]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.glowTop} />
      <View style={styles.glowBottom} />
      <View style={styles.glowMiddle} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Animated.View style={{ opacity, transform: [{ translateY }] }}>{children}</Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120 },
  glowTop: {
    position: 'absolute',
    top: -110,
    right: -60,
    width: 230,
    height: 230,
    borderRadius: 999,
    backgroundColor: colors.accent,
    opacity: 0.2
  },
  glowMiddle: {
    position: 'absolute',
    top: '38%',
    right: -120,
    width: 240,
    height: 240,
    borderRadius: 999,
    backgroundColor: colors.accentAlt,
    opacity: 0.12
  },
  glowBottom: {
    position: 'absolute',
    bottom: -130,
    left: -90,
    width: 300,
    height: 300,
    borderRadius: 999,
    backgroundColor: '#205380',
    opacity: 0.22
  }
});
