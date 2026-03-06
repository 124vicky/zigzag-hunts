import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usersApi } from '../api/users';
import { Card } from '../components/Card';
import { Divider } from '../components/Divider';
import { PressableRow } from '../components/PressableRow';
import { C, FONT } from '../../theme';

const KEY = 'zz_profile_settings_v1';

export function ProfileSettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { autoRefresh: boolean };
        setAutoRefresh(parsed.autoRefresh);
      } catch {
        // ignore malformed storage
      }
    });
  }, []);

  const persist = async (next: boolean) => {
    setAutoRefresh(next);
    await AsyncStorage.setItem(KEY, JSON.stringify({ autoRefresh: next }));
  };

  const refreshProfile = useCallback(async () => {
    setRefreshing(true);
    setMessage(null);
    try {
      await usersApi.me();
      setMessage(`Profile synced at ${new Date().toLocaleTimeString()}`);
    } finally {
      setRefreshing(false);
    }
  }, []);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: 110 }]}> 
        <View style={styles.headerRow}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={18} color={C.text} />
          </Pressable>
          <Text style={styles.title}>Profile Settings</Text>
          <View style={{ width: 32 }} />
        </View>

        <Card style={styles.card}>
          <PressableRow
            title="Edit Profile"
            subtitle="Change identity details"
            onPress={() => navigation.navigate('EditProfile')}
            leftIcon={<Ionicons name="person" color={C.accent} size={16} />}
          />
          <Divider />
          <PressableRow
            title="Refresh Profile"
            subtitle={refreshing ? 'Refreshing...' : 'Sync latest account data'}
            onPress={() => void refreshProfile()}
            leftIcon={<Ionicons name="refresh" color={C.textSub} size={16} />}
          />
          <Divider />
          <PressableRow
            title="Auto refresh"
            subtitle={autoRefresh ? 'Enabled' : 'Disabled'}
            onPress={() => void persist(!autoRefresh)}
            leftIcon={<Ionicons name={autoRefresh ? 'toggle' : 'toggle-outline'} color={autoRefresh ? C.success : C.textSub} size={16} />}
          />
        </Card>

        {message ? <Text style={styles.message}>{message}</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: {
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
  card: { marginTop: 12, paddingHorizontal: 12, paddingVertical: 8 },
  message: { marginTop: 12, color: C.success, fontSize: 12, fontFamily: FONT.body }
});
