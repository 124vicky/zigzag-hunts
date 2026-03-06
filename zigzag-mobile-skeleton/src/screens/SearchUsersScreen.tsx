// src/screens/SearchUsersScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { OrangeButton } from '../components/OrangeButton';
import { C, FONT, RADIUS, TierName } from '../../theme';

const TIERS: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];

export function SearchUsersScreen() {
  const insets    = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [query,   setQuery]   = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Awaited<ReturnType<typeof usersApi.search>>['items']>([]);
  const [discover,setDiscover]= useState<Awaited<ReturnType<typeof usersApi.discover>>['items']>([]);

  useEffect(() => {
    usersApi.discover(12).then(d => setDiscover(d.items)).catch(() => {});
  }, []);

  const search = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    try {
      const data = await usersApi.search(q.trim());
      setResults(data.items);
    } catch { setResults([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void search(query), 350);
    return () => clearTimeout(t);
  }, [query, search]);

  const list = query.trim() ? results : discover;

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color={C.text} />
        </Pressable>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={15} color={C.textSub} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search hunters…"
            placeholderTextColor={C.textDim}
            autoFocus
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={16} color={C.textSub} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {!query.trim() && (
        <Text style={styles.sectionLabel}>SUGGESTED HUNTERS</Text>
      )}

      <ScrollView contentContainerStyle={styles.list}>
        {loading && (
          <ActivityIndicator color={C.accent} style={{ marginTop: 20 }} />
        )}
        {!loading && query.trim() && results.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={styles.emptyTitle}>No hunters found</Text>
            <Text style={styles.emptySub}>Try a different name or handle</Text>
          </View>
        )}
        {list.map((user, idx) => (
          <Pressable
            key={user.id}
            style={styles.row}
            onPress={() => navigation.navigate('ChatThread', { userId: user.id })}
          >
            <Avatar name={user.name} size={46} online={idx % 2 === 0} tier={TIERS[idx % TIERS.length]} />
            <View style={styles.rowInfo}>
              <Text style={styles.rowName}>{user.name}</Text>
              <Text style={styles.rowHandle}>@{user.handle} · {user.followerCount} followers</Text>
            </View>
            <OrangeButton
              label="Message"
              small
              onPress={() => navigation.navigate('ChatThread', { userId: user.id })}
            />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: C.surfaceHi, borderWidth: 1, borderColor: C.border,
    alignItems: 'center', justifyContent: 'center',
  },
  searchBar: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.surfaceHi, borderRadius: RADIUS.full,
    borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14, fontFamily: FONT.body },
  sectionLabel: {
    color: C.textSub, fontSize: 10, fontFamily: FONT.bodyBold,
    letterSpacing: 1.2, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6,
  },
  list: { paddingHorizontal: 16, paddingBottom: 100 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  rowInfo:   { flex: 1 },
  rowName:   { color: C.text, fontSize: 15, fontFamily: FONT.bodyBold },
  rowHandle: { color: C.textSub, fontSize: 12, fontFamily: FONT.body, marginTop: 2 },
  empty:     { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyEmoji:{ fontSize: 40, opacity: 0.3 },
  emptyTitle:{ color: C.text, fontSize: 18, fontFamily: FONT.bodyBold },
  emptySub:  { color: C.textSub, fontSize: 13, fontFamily: FONT.body },
});