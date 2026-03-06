import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { C, FONT } from '../../theme';

const reasons = ['Harassment', 'Spam', 'Nudity', 'Scam/Fraud', 'Impersonation'];

export function ReportScreen() {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const canSubmit = useMemo(() => !!reason, [reason]);

  const submit = async () => {
    if (!reason) return;
    await new Promise((r) => setTimeout(r, 500));
    setFeedback('Report captured. A moderator will review it shortly.');
    setDetails('');
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 90 }]}> 
        <Text style={styles.title}>Report</Text>
        <Text style={styles.sub}>Flag abuse or suspicious behavior to keep ZigZag safe.</Text>

        <Card style={styles.card}>
          {reasons.map((entry) => {
            const active = reason === entry;
            return (
              <Pressable key={entry} style={[styles.reasonRow, active ? styles.reasonActive : null]} onPress={() => setReason(entry)}>
                <Text style={[styles.reasonText, active ? styles.reasonTextActive : null]}>{entry}</Text>
                <Text style={styles.reasonMeta}>{active ? 'Selected' : 'Select'}</Text>
              </Pressable>
            );
          })}
        </Card>

        <TextInput
          style={styles.input}
          multiline
          value={details}
          onChangeText={setDetails}
          placeholder="Add optional details..."
          placeholderTextColor={C.textSub}
        />

        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

        <OrangeButton label="Submit Report" onPress={() => void submit()} disabled={!canSubmit} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  title: { color: C.text, fontSize: 28, fontFamily: FONT.display },
  sub: { marginTop: 3, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  card: { marginTop: 12, padding: 10, marginBottom: 10 },
  reasonRow: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.surfaceHi,
    minHeight: 44,
    paddingHorizontal: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  reasonActive: { borderColor: C.live, backgroundColor: '#FF3B5C20' },
  reasonText: { color: C.text, fontSize: 14, fontFamily: FONT.bodyMed },
  reasonTextActive: { color: C.live, fontFamily: FONT.bodyBold },
  reasonMeta: { color: C.textSub, fontSize: 12, fontFamily: FONT.body },
  input: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.surfaceHi,
    color: C.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
    fontFamily: FONT.body,
    fontSize: 14,
    marginBottom: 10
  },
  feedback: { marginBottom: 10, color: C.success, fontSize: 12, fontFamily: FONT.body }
});
