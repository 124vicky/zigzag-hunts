import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { C, FONT } from '../../theme';

export function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await usersApi.me();
      setDisplayName(data.name ?? '');
      setUsername(data.username ?? '');
      setEmail(data.email ?? '');
      setPhone(data.phone ?? '');
      setBio(data.bio ?? '');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load profile';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasChanges = useMemo(() => !!displayName.trim() && !!email.trim(), [displayName, email]);

  const onSave = async () => {
    if (!displayName.trim() || !email.trim()) {
      setError('Name and email are required.');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await usersApi.updateMe({
        displayName: displayName.trim(),
        username: username.trim() || undefined,
        email: email.trim(),
        phone: phone.trim() || undefined,
        bio: bio.trim() || undefined
      });
      setSuccess('Profile updated successfully.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save profile';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30 }]}> 
          <View style={styles.headerRow}>
            <Pressable style={styles.iconBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="chevron-back" size={18} color={C.text} />
            </Pressable>
            <Text style={styles.title}>Edit Profile</Text>
            <View style={{ width: 32 }} />
          </View>

          <View style={styles.avatarWrap}>
            <Avatar name={displayName || 'You'} size={84} online tier="Bingwa" />
            <Pressable style={styles.cameraBtn}><Ionicons name="camera" color={C.white} size={14} /></Pressable>
          </View>

          <Card style={styles.formCard}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput value={displayName} onChangeText={setDisplayName} style={styles.input} placeholder="Display name" placeholderTextColor={C.textSub} />

            <Text style={styles.label}>Username</Text>
            <TextInput value={username} onChangeText={setUsername} style={styles.input} autoCapitalize="none" placeholder="username" placeholderTextColor={C.textSub} />

            <Text style={styles.label}>Email</Text>
            <TextInput value={email} onChangeText={setEmail} style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Email" placeholderTextColor={C.textSub} />

            <Text style={styles.label}>Phone</Text>
            <TextInput value={phone} onChangeText={setPhone} style={styles.input} placeholder="Phone" placeholderTextColor={C.textSub} />

            <Text style={styles.label}>Bio</Text>
            <TextInput value={bio} onChangeText={setBio} multiline style={[styles.input, styles.bio]} placeholder="Tell others about your hunt style" placeholderTextColor={C.textSub} />
          </Card>

          {loading ? <Text style={styles.info}>Loading profile...</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {success ? <Text style={styles.success}>{success}</Text> : null}

          <OrangeButton label={saving ? 'Saving...' : 'Save Changes'} disabled={saving || !hasChanges} onPress={() => void onSave()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: { color: C.text, fontSize: 24, fontFamily: FONT.display },
  avatarWrap: { marginTop: 14, alignItems: 'center', justifyContent: 'center' },
  cameraBtn: {
    marginTop: -16,
    marginLeft: 56,
    width: 28,
    height: 28,
    borderRadius: 99,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FF9B68'
  },
  formCard: { marginTop: 10, padding: 12 },
  label: { color: C.textSub, fontSize: 11, fontFamily: FONT.bodyBold, marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.surfaceHi,
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.body,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  bio: { minHeight: 96, textAlignVertical: 'top' },
  info: { marginTop: 10, color: C.textSub, fontFamily: FONT.body, fontSize: 12 },
  error: { marginTop: 10, color: C.live, fontFamily: FONT.body, fontSize: 12 },
  success: { marginTop: 10, color: C.success, fontFamily: FONT.body, fontSize: 12 }
});
