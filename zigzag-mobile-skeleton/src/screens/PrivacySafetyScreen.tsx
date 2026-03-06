import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { SectionLabel } from '../components/SectionLabel';
import { ToggleRow } from '../components/ToggleRow';
import { C, FONT } from '../../theme';

const KEY = 'zz_privacy_safety_v1';

export function PrivacySafetyScreen() {
  const insets = useSafeAreaInsets();
  const [privateAccount, setPrivateAccount] = useState(false);
  const [twoFa, setTwoFa] = useState(true);
  const [directMessages, setDirectMessages] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { privateAccount: boolean; twoFa: boolean; directMessages: boolean };
        setPrivateAccount(parsed.privateAccount);
        setTwoFa(parsed.twoFa);
        setDirectMessages(parsed.directMessages);
      } catch {
        // ignore malformed settings
      }
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ privateAccount, twoFa, directMessages }));
  }, [privateAccount, twoFa, directMessages]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 90 }]}> 
        <Text style={styles.title}>Privacy & Safety</Text>
        <Text style={styles.sub}>Define who can reach you and protect your account.</Text>

        <SectionLabel label="Visibility" />
        <Card style={styles.card}>
          <ToggleRow label="Private account" value={privateAccount} onValueChange={setPrivateAccount} />
          <ToggleRow label="Two-factor authentication" value={twoFa} onValueChange={setTwoFa} />
          <ToggleRow label="Allow direct messages" value={directMessages} onValueChange={setDirectMessages} />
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
