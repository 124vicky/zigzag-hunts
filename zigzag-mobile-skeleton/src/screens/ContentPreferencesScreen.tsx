import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { SectionLabel } from '../components/SectionLabel';
import { ToggleRow } from '../components/ToggleRow';
import { C, FONT } from '../../theme';

const KEY = 'zz_content_prefs_v1';

export function ContentPreferencesScreen() {
  const insets = useSafeAreaInsets();
  const [restricted, setRestricted] = useState(false);
  const [autoplay, setAutoplay] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { restricted: boolean; autoplay: boolean };
        setRestricted(parsed.restricted);
        setAutoplay(parsed.autoplay);
      } catch {
        // ignore malformed settings
      }
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ restricted, autoplay }));
  }, [restricted, autoplay]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 90 }]}> 
        <Text style={styles.title}>Content Preferences</Text>
        <Text style={styles.sub}>Tune media behavior and feed safety settings.</Text>

        <SectionLabel label="Feed rules" />
        <Card style={styles.card}>
          <ToggleRow label="Restricted mode" value={restricted} onValueChange={setRestricted} />
          <ToggleRow label="Autoplay videos" value={autoplay} onValueChange={setAutoplay} />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  title: { color: C.text, fontSize: 28, fontFamily: FONT.display },
  sub: { marginTop: 3, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  card: { marginTop: 8, padding: 12 }
});
