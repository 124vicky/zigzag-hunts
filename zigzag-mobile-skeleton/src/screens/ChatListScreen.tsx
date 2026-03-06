import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chatsApi } from '../api/chats';
import { Avatar } from '../components/Avatar';
import { OrangeButton } from '../components/OrangeButton';
import { C, FONT, RADIUS, TierName } from '../../theme';

type RowItem = Awaited<ReturnType<typeof chatsApi.threads>>['items'][number] & {
  unreadCount: number;
  online: boolean;
  tier: TierName;
};

const tiers: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatListScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<RowItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await chatsApi.threads();
      const mapped = data.items.map((item, idx) => ({
        ...item,
        unreadCount: idx % 3 === 0 ? (idx % 2) + 1 : 0,
        online: idx % 2 === 0,
        tier: tiers[idx % tiers.length]
      }));
      setItems(mapped);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load chats';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.user.name.toLowerCase().includes(q) || i.preview.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Text style={styles.title}>Messages</Text>
        <Pressable style={styles.composeBtn} onPress={() => navigation.navigate('SearchUsers')}>
          <Ionicons name="create-outline" size={18} color={C.text} />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={C.textSub} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search conversations"
          placeholderTextColor={C.textSub}
          style={styles.searchInput}
        />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? <Text style={styles.infoText}>Loading messages...</Text> : null}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {!loading && !filtered.length ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptySub}>Start from Discover and chat with active hunters.</Text>
            <View style={{ width: '100%', marginTop: 10 }}>
              <OrangeButton label="Find Hunters" onPress={() => navigation.navigate('SearchUsers')} />
            </View>
          </View>
        ) : null}

        {filtered.map((item) => {
          const hasUnread = item.unreadCount > 0;
          return (
            <Pressable
              key={item.id}
              style={styles.threadRow}
              onPress={() => navigation.navigate('ChatThread', { threadId: item.id, userId: item.user.id })}
            >
              <Avatar name={item.user.name} size={48} online={item.online} tier={item.tier} />

              <View style={styles.threadMain}>
                <View style={styles.topLine}>
                  <Text style={styles.name}>{item.user.name}</Text>
                  <Text style={styles.time}>{formatTime(item.updatedAt)}</Text>
                </View>

                <View style={styles.bottomLine}>
                  <Text numberOfLines={1} style={[styles.preview, hasUnread ? styles.previewUnread : null]}>
                    {item.preview}
                  </Text>
                  {hasUnread ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>{item.unreadCount}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  title: {
    color: C.text,
    fontSize: 30,
    fontFamily: FONT.display
  },
  composeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchWrap: {
    marginTop: 14,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  searchInput: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.body
  },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border
  },
  threadMain: { flex: 1 },
  topLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  name: {
    color: C.text,
    fontSize: 15,
    fontFamily: FONT.bodyBold
  },
  time: {
    color: C.textSub,
    fontSize: 11,
    fontFamily: FONT.bodyMed
  },
  bottomLine: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  preview: {
    flex: 1,
    color: C.textSub,
    fontSize: 13,
    fontFamily: FONT.body
  },
  previewUnread: {
    color: C.text,
    fontFamily: FONT.bodyBold
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  unreadText: {
    color: C.white,
    fontSize: 11,
    fontFamily: FONT.bodyBold
  },
  infoText: {
    color: C.textSub,
    fontSize: 13,
    fontFamily: FONT.body,
    marginBottom: 8
  },
  errorText: {
    color: C.live,
    fontSize: 13,
    fontFamily: FONT.body,
    marginBottom: 8
  },
  emptyWrap: {
    marginTop: 36,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    alignItems: 'center',
    padding: 18
  },
  emptyEmoji: {
    fontSize: 40,
    opacity: 0.3
  },
  emptyTitle: {
    marginTop: 8,
    color: C.text,
    fontSize: 18,
    fontFamily: FONT.bodyBold
  },
  emptySub: {
    marginTop: 4,
    color: C.textSub,
    fontSize: 13,
    fontFamily: FONT.body,
    textAlign: 'center'
  }
});
