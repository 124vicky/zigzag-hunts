import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { C, FONT } from '../../theme';

const KEY = 'zz_language_settings_v1';

const languages = ['English (US)', 'Swahili', 'French'];

export function LanguageScreen() {
  const insets = useSafeAreaInsets();
  const [language, setLanguage] = useState('English (US)');

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((value) => {
      if (value) setLanguage(value);
    });
  }, []);

  const select = async (value: string) => {
    setLanguage(value);
    await AsyncStorage.setItem(KEY, value);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 90 }]}> 
        <Text style={styles.title}>Language</Text>
        <Text style={styles.sub}>Choose your app localization and preferred translation.</Text>

        <Card style={styles.card}>
          {languages.map((entry) => {
            const active = language === entry;
            return (
              <Pressable key={entry} style={[styles.row, active ? styles.rowActive : null]} onPress={() => void select(entry)}>
                <Text style={[styles.rowTxt, active ? styles.rowTxtActive : null]}>{entry}</Text>
                <Text style={styles.rowState}>{active ? 'Selected' : 'Select'}</Text>
              </Pressable>
            );
          })}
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
  card: { marginTop: 12, padding: 10 },
  row: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceHi,
    minHeight: 44,
    paddingHorizontal: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  rowActive: { borderColor: C.accent, backgroundColor: C.accentDim },
  rowTxt: { color: C.text, fontSize: 14, fontFamily: FONT.bodyMed },
  rowTxtActive: { color: C.accent, fontFamily: FONT.bodyBold },
  rowState: { color: C.textSub, fontSize: 12, fontFamily: FONT.body }
});
