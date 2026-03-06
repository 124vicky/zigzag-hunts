import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { C, FONT } from '../../theme';

export function HelpCenterScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => !!email.trim() && !!subject.trim() && !!message.trim(), [email, subject, message]);

  const onSubmit = () => {
    if (!canSubmit) {
      setError('Email, subject and message are required.');
      return;
    }
    setError(null);
    setSubmittedId(`ZZ-${Math.floor(100000 + Math.random() * 900000)}`);
    setMessage('');
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 90 }]}> 
        <Text style={styles.title}>Help Center</Text>
        <Text style={styles.sub}>Send a support request and track response quickly.</Text>

        <Card style={styles.card}>
          <Text style={styles.label}>Email</Text>
          <TextInput style={styles.input} placeholder="you@example.com" placeholderTextColor={C.textSub} value={email} onChangeText={setEmail} autoCapitalize="none" />

          <Text style={styles.label}>Subject</Text>
          <TextInput style={styles.input} placeholder="Issue subject" placeholderTextColor={C.textSub} value={subject} onChangeText={setSubject} />

          <Text style={styles.label}>How can we help?</Text>
          <TextInput style={[styles.input, styles.long]} multiline value={message} onChangeText={setMessage} placeholder="Describe the issue" placeholderTextColor={C.textSub} />
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {submittedId ? <Text style={styles.success}>Ticket {submittedId} submitted successfully.</Text> : null}

        <OrangeButton label="Submit Ticket" onPress={onSubmit} disabled={!canSubmit} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  title: { color: C.text, fontSize: 28, fontFamily: FONT.display },
  sub: { marginTop: 3, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  card: { marginTop: 12, marginBottom: 10, padding: 12 },
  label: { color: C.textSub, fontSize: 11, fontFamily: FONT.bodyBold, marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.surfaceHi,
    color: C.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONT.body,
    fontSize: 14
  },
  long: { minHeight: 120, textAlignVertical: 'top' },
  error: { marginBottom: 8, color: C.live, fontFamily: FONT.body, fontSize: 12 },
  success: { marginBottom: 8, color: C.success, fontFamily: FONT.body, fontSize: 12 }
});
