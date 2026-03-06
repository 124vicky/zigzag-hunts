// src/screens/auth/SignInScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/AuthContext';
import { AuthStackParamList } from '../../navigation/types';
import { C, FONT, RADIUS } from '../../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

function Field({
  icon, placeholder, value, onChangeText, secure, keyboardType,
}: {
  icon: string; placeholder: string; value: string;
  onChangeText: (v: string) => void; secure?: boolean; keyboardType?: any;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[fieldStyles.wrap, focused && fieldStyles.wrapFocused]}>
      <Ionicons name={icon as any} size={16} color={focused ? C.accent : C.textSub} style={{ marginRight: 10 }} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.textDim}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize="none"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={fieldStyles.input}
      />
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surfaceHi, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 4, marginBottom: 12,
  },
  wrapFocused: { borderColor: C.accent, backgroundColor: `${C.accent}0D` },
  input: { flex: 1, color: C.text, fontSize: 14, fontFamily: FONT.body, paddingVertical: 12 },
});

export function SignInScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const shake = useRef(new Animated.Value(0)).current;

  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shake, { toValue: 8,  duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6,  duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0,  duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const onSubmit = async () => {
    if (!email || !password) {
      setError('Email and password are required.');
      triggerShake();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await signIn({ email, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      {/* Background gradient */}
      <LinearGradient
        colors={['#0D1525', C.bg, C.bg]}
        style={StyleSheet.absoluteFill}
      />
      {/* Accent glow top-right */}
      <View style={styles.glowBlob} />

      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo mark */}
          <View style={styles.logoWrap}>
            <LinearGradient colors={['#FF9055', C.accent, '#E5561F']} style={styles.logoCircle}>
              <Ionicons name="radio" size={28} color={C.white} />
            </LinearGradient>
            <Text style={styles.logoText}>ZigZag</Text>
            <Text style={styles.logoSub}>Kenya's Hunt Network</Text>
          </View>

          {/* Card */}
          <Animated.View style={[styles.card, { transform: [{ translateX: shake }] }]}>
            <Text style={styles.cardTitle}>Welcome back</Text>
            <Text style={styles.cardSub}>Sign in to continue your hunt</Text>

            <View style={{ marginTop: 20 }}>
              <Field
                icon="mail-outline"
                placeholder="Email address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
              />
              <Field
                icon="lock-closed-outline"
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secure
              />
            </View>

            {error ? (
              <View style={styles.errorWrap}>
                <Ionicons name="alert-circle" size={14} color={C.live} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => void onSubmit()}
              disabled={submitting}
              style={({ pressed }) => [styles.submitBtn, pressed && { opacity: 0.85 }]}
            >
              <LinearGradient
                colors={submitting ? [C.surfaceHi, C.surfaceHi] : ['#FF9055', C.accent]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.submitGradient}
              >
                {submitting
                  ? <ActivityIndicator color={C.accent} size="small" />
                  : <Text style={styles.submitLabel}>Sign In</Text>
                }
              </LinearGradient>
            </Pressable>
          </Animated.View>

          {/* Switch to sign up */}
          <Pressable style={styles.switchWrap} onPress={() => navigation.navigate('SignUp')}>
            <Text style={styles.switchText}>Don't have an account? </Text>
            <Text style={styles.switchAccent}>Create one</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: C.bg },
  glowBlob: {
    position: 'absolute', top: -60, right: -60,
    width: 220, height: 220, borderRadius: 110,
    backgroundColor: `${C.accent}12`,
  },
  content:    { paddingHorizontal: 24 },
  logoWrap:   { alignItems: 'center', marginBottom: 36 },
  logoCircle: {
    width: 68, height: 68, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    shadowColor: C.accent, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45, shadowRadius: 16, elevation: 12,
  },
  logoText: { color: C.text, fontSize: 28, fontFamily: FONT.display, letterSpacing: 0.5 },
  logoSub:  { marginTop: 4, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  card: {
    backgroundColor: C.surface,
    borderRadius: 20, borderWidth: 1, borderColor: C.border,
    padding: 20,
  },
  cardTitle: { color: C.text, fontSize: 22, fontFamily: FONT.display },
  cardSub:   { marginTop: 4, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  errorWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: `${C.live}18`, borderRadius: 10, borderWidth: 1,
    borderColor: `${C.live}33`, padding: 10, marginBottom: 12,
  },
  errorText: { color: C.live, fontSize: 12, fontFamily: FONT.bodyMed, flex: 1 },
  submitBtn:      { marginTop: 4, borderRadius: RADIUS.md, overflow: 'hidden' },
  submitGradient: { paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  submitLabel:    { color: C.white, fontSize: 15, fontFamily: FONT.bodyBold, letterSpacing: 0.3 },
  switchWrap: {
    flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', marginTop: 24,
  },
  switchText:   { color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  switchAccent: { color: C.accent,  fontSize: 13, fontFamily: FONT.bodyBold },
});