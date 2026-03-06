import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { ToggleRow } from '../components/ToggleRow';
import { C, FONT } from '../../theme';

const KEY = 'zz_wellbeing_settings_v1';

export function DigitalWellbeingScreen() {
  const insets = useSafeAreaInsets();
  const [screenTime, setScreenTime] = useState(true);
  const [restricted, setRestricted] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { screenTime: boolean; restricted: boolean; focusMode: boolean };
        setScreenTime(parsed.screenTime);
        setRestricted(parsed.restricted);
        setFocusMode(parsed.focusMode);
      } catch {
        // ignore malformed settings
      }
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ screenTime, restricted, focusMode }));
  }, [screenTime, restricted, focusMode]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 90 }]}> 
        <Text style={styles.title}>Digital Wellbeing</Text>
        <Text style={styles.sub}>Control healthy usage habits and distraction filters.</Text>

        <Card style={styles.card}>
          <ToggleRow label="Screen time management" value={screenTime} onValueChange={setScreenTime} />
          <ToggleRow label="Restricted mode" value={restricted} onValueChange={setRestricted} />
          <ToggleRow label="Focus mode while hunting" value={focusMode} onValueChange={setFocusMode} />
        </Card>

        <OrangeButton
          label="Change Passcode"
          variant="outline"
          onPress={() => setFeedback('Passcode reset flow will be linked to account security next.')}
        />
        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  title: { color: C.text, fontSize: 28, fontFamily: FONT.display },
  sub: { marginTop: 3, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  card: { marginTop: 12, marginBottom: 12, padding: 12 },
  feedback: { marginTop: 10, color: C.success, fontFamily: FONT.body, fontSize: 12 }
});
