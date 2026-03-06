// src/screens/auth/SignUpScreen.tsx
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

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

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
        autoCapitalize={secure || keyboardType === 'email-address' ? 'none' : 'words'}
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

// Password strength indicator
function StrengthBar({ password }: { password: string }) {
  const score = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/]
    .filter(r => r.test(password)).length;
  const colors = ['transparent', C.live, C.warning, C.teal, C.success];
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  if (!password) return null;
  return (
    <View style={sbStyles.wrap}>
      <View style={sbStyles.bars}>
        {[1,2,3,4].map(i => (
          <View key={i} style={[sbStyles.bar, { backgroundColor: i <= score ? colors[score] : C.surfaceHi }]} />
        ))}
      </View>
      <Text style={[sbStyles.label, { color: colors[score] }]}>{labels[score]}</Text>
    </View>
  );
}

const sbStyles = StyleSheet.create({
  wrap:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -6, marginBottom: 12 },
  bars:  { flex: 1, flexDirection: 'row', gap: 4 },
  bar:   { flex: 1, height: 3, borderRadius: 2 },
  label: { fontSize: 11, fontFamily: FONT.bodyMed, width: 44, textAlign: 'right' },
});

export function SignUpScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();
  const [name, setName]         = useState('');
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
    if (!name || !email || !password) {
      setError('All fields are required.');
      triggerShake();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await signUp({ displayName: name, email, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account. Please try again.');
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#0D1525', C.bg, C.bg]} style={StyleSheet.absoluteFill} />
      <View style={styles.glowBlob} />

      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo */}
          <View style={styles.logoWrap}>
            <LinearGradient colors={['#FF9055', C.accent, '#E5561F']} style={styles.logoCircle}>
              <Ionicons name="radio" size={28} color={C.white} />
            </LinearGradient>
            <Text style={styles.logoText}>Join ZigZag</Text>
            <Text style={styles.logoSub}>Start climbing the map</Text>
          </View>

          {/* Tier preview pills */}
          <View style={styles.tierRow}>
            {['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'].map((tier, i) => (
              <View key={tier} style={[styles.tierPill, { opacity: i === 0 ? 1 : 0.35 + i * 0.1 }]}>
                <Text style={styles.tierText}>{tier}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.tierHint}>You start as Mtembezi. Hunt to climb.</Text>

          {/* Card */}
          <Animated.View style={[styles.card, { transform: [{ translateX: shake }] }]}>
            <Text style={styles.cardTitle}>Create account</Text>

            <View style={{ marginTop: 16 }}>
              <Field icon="person-outline"      placeholder="Full name"       value={name}     onChangeText={setName} />
              <Field icon="mail-outline"         placeholder="Email address"   value={email}    onChangeText={setEmail} keyboardType="email-address" />
              <Field icon="lock-closed-outline"  placeholder="Password"        value={password} onChangeText={setPassword} secure />
              <StrengthBar password={password} />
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
                  : <Text style={styles.submitLabel}>Create Account</Text>
                }
              </LinearGradient>
            </Pressable>

            <Text style={styles.terms}>
              By signing up you agree to ZigZag's{' '}
              <Text style={{ color: C.teal }}>Terms</Text> and{' '}
              <Text style={{ color: C.teal }}>Privacy Policy</Text>.
            </Text>
          </Animated.View>

          <Pressable style={styles.switchWrap} onPress={() => navigation.navigate('SignIn')}>
            <Text style={styles.switchText}>Already have an account? </Text>
            <Text style={styles.switchAccent}>Sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:   { flex: 1, backgroundColor: C.bg },
  glowBlob: {
    position: 'absolute', top: -60, left: -60,
    width: 220, height: 220, borderRadius: 110,
    backgroundColor: `${C.teal}0E`,
  },
  content:  { paddingHorizontal: 24 },
  logoWrap: { alignItems: 'center', marginBottom: 20 },
  logoCircle: {
    width: 64, height: 64, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
    shadowColor: C.accent, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 12,
  },
  logoText: { color: C.text, fontSize: 26, fontFamily: FONT.display },
  logoSub:  { marginTop: 4, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  tierRow:  { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 6 },
  tierPill: {
    backgroundColor: C.surfaceHi, borderRadius: RADIUS.full,
    borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  tierText: { color: C.textSub, fontSize: 10, fontFamily: FONT.bodyMed },
  tierHint: {
    textAlign: 'center', color: C.textDim,
    fontSize: 11, fontFamily: FONT.body, marginBottom: 20,
  },
  card: {
    backgroundColor: C.surface,
    borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 20,
  },
  cardTitle: { color: C.text, fontSize: 20, fontFamily: FONT.display },
  errorWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: `${C.live}18`, borderRadius: 10,
    borderWidth: 1, borderColor: `${C.live}33`,
    padding: 10, marginBottom: 12,
  },
  errorText:    { color: C.live, fontSize: 12, fontFamily: FONT.bodyMed, flex: 1 },
  submitBtn:    { marginTop: 4, borderRadius: RADIUS.md, overflow: 'hidden' },
  submitGradient: { paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  submitLabel:  { color: C.white, fontSize: 15, fontFamily: FONT.bodyBold, letterSpacing: 0.3 },
  terms: {
    marginTop: 12, color: C.textDim, fontSize: 11,
    fontFamily: FONT.body, textAlign: 'center', lineHeight: 16,
  },
  switchWrap: {
    flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', marginTop: 24,
  },
  switchText:   { color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  switchAccent: { color: C.accent,  fontSize: 13, fontFamily: FONT.bodyBold },
});