import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notificationsApi } from '../api/notifications';
import { Card } from '../components/Card';
import { C, FONT } from '../../theme';

const READ_KEY = 'zz_notifications_read_ids';

type Filter = 'all' | 'follow' | 'message';

export function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<Awaited<ReturnType<typeof notificationsApi.list>>['items']>([]);
  const [readIds, setReadIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, stored] = await Promise.all([
        notificationsApi.list(),
        AsyncStorage.getItem(READ_KEY)
      ]);
      setItems(data.items);
      setReadIds(stored ? JSON.parse(stored) : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load notifications';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const sorted = [...items].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    if (filter === 'all') return sorted;
    return sorted.filter((x) => x.type === filter);
  }, [items, filter]);

  const unreadCount = useMemo(() => items.filter((i) => !readIds.includes(i.id)).length, [items, readIds]);

  const markRead = async (id: string) => {
    if (readIds.includes(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    await AsyncStorage.setItem(READ_KEY, JSON.stringify(next));
  };

  const markAllRead = async () => {
    const ids = items.map((i) => i.id);
    setReadIds(ids);
    await AsyncStorage.setItem(READ_KEY, JSON.stringify(ids));
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 110 }]}> 
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.sub}>{unreadCount} unread activity items</Text>
          </View>
          <Pressable style={styles.markBtn} onPress={() => void markAllRead()}>
            <Text style={styles.markTxt}>Mark all</Text>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          {(['all', 'follow', 'message'] as Filter[]).map((f) => (
            <Pressable key={f} style={[styles.filterPill, filter === f ? styles.filterPillActive : null]} onPress={() => setFilter(f)}>
              <Text style={[styles.filterTxt, filter === f ? styles.filterTxtActive : null]}>{f.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>

        {loading ? <Text style={styles.info}>Loading notifications...</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {filtered.map((item) => {
          const unread = !readIds.includes(item.id);
          return (
            <Pressable key={item.id} onPress={() => void markRead(item.id)}>
              <Card style={[styles.row, unread ? styles.rowUnread : null]}>
                <View style={styles.iconBox}>
                  <Ionicons
                    name={item.type === 'message' ? 'chatbubble-ellipses-outline' : 'person-add-outline'}
                    color={item.type === 'message' ? C.teal : C.accent}
                    size={16}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, unread ? styles.rowTitleUnread : null]}>{item.title}</Text>
                  <Text style={styles.rowSub}>{item.subtitle}</Text>
                </View>
                {unread ? <View style={styles.dot} /> : null}
              </Card>
            </Pressable>
          );
        })}

        {!loading && !filtered.length ? <Text style={styles.info}>No notifications in this filter.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: C.text, fontSize: 28, fontFamily: FONT.display },
  sub: { marginTop: 3, color: C.textSub, fontSize: 13, fontFamily: FONT.body },
  markBtn: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    paddingHorizontal: 10,
    paddingVertical: 7
  },
  markTxt: { color: C.textSub, fontSize: 12, fontFamily: FONT.bodyMed },
  filterRow: { marginTop: 12, flexDirection: 'row', gap: 8 },
  filterPill: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    backgroundColor: C.surfaceHi,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  filterPillActive: { borderColor: C.accent, backgroundColor: C.accentDim },
  filterTxt: { color: C.textSub, fontSize: 11, fontFamily: FONT.bodyBold },
  filterTxtActive: { color: C.accent },
  info: { marginTop: 8, color: C.textSub, fontSize: 12, fontFamily: FONT.body },
  error: { marginTop: 8, color: C.live, fontSize: 12, fontFamily: FONT.body },
  row: {
    marginTop: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  rowUnread: { borderColor: '#FF6B2B88', backgroundColor: '#FF6B2B10' },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowTitle: { color: C.textSub, fontSize: 13, fontFamily: FONT.bodyMed },
  rowTitleUnread: { color: C.text, fontFamily: FONT.bodyBold },
  rowSub: { marginTop: 2, color: C.textSub, fontSize: 12, fontFamily: FONT.body },
  dot: { width: 8, height: 8, borderRadius: 99, backgroundColor: C.accent }
});
