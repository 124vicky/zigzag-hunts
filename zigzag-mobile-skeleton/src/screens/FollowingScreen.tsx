// src/screens/FollowingScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { C, FONT, RADIUS, TierName, TIER_COLORS } from '../../theme';

const TIERS: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];

export function FollowingScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [loading,  setLoading]  = useState(true);
  const [items,    setItems]    = useState<Awaited<ReturnType<typeof usersApi.discover>>['items']>([]);
  const [unfollowed, setUnfollowed] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await usersApi.discover(20);
      setItems(data.items);
    } catch { setItems([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const toggle = async (id: string) => {
    const next = new Set(unfollowed);
    if (next.has(id)) {
      next.delete(id);
      await usersApi.follow(id).catch(() => {});
    } else {
      next.add(id);
      await usersApi.unfollow(id).catch(() => {});
    }
    setUnfollowed(next);
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color={C.text} />
        </Pressable>
        <Text style={styles.title}>Following</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 100 }]}>
        {loading && <ActivityIndicator color={C.accent} style={{ marginTop: 30 }} />}
        {!loading && items.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>👥</Text>
            <Text style={styles.emptyTitle}>Not following anyone yet</Text>
            <Text style={styles.emptySub}>Discover hunters from the home feed</Text>
          </View>
        )}
        {items.map((user, idx) => {
          const tier = TIERS[idx % TIERS.length];
          const isUnfollowed = unfollowed.has(user.id);
          return (
            <View key={user.id} style={styles.row}>
              <Avatar name={user.name} size={46} online={idx % 2 === 0} tier={tier} />
              <View style={styles.rowInfo}>
                <Text style={styles.rowName}>{user.name}</Text>
                <Text style={[styles.rowTier, { color: TIER_COLORS[tier] }]}>{tier}</Text>
              </View>
              <Pressable
                onPress={() => void toggle(user.id)}
                style={[styles.followBtn, isUnfollowed && styles.followBtnGhost]}
              >
                <Text style={[styles.followBtnText, isUnfollowed && styles.followBtnTextGhost]}>
                  {isUnfollowed ? 'Follow' : 'Following'}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}



const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: C.surfaceHi, borderWidth: 1, borderColor: C.border,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: C.text, fontSize: 22, fontFamily: FONT.display },
  list:  { paddingHorizontal: 16 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  rowInfo:  { flex: 1 },
  rowName:  { color: C.text, fontSize: 15, fontFamily: FONT.bodyBold },
  rowTier:  { fontSize: 12, fontFamily: FONT.bodyMed, marginTop: 2 },
  followBtn: {
    backgroundColor: C.accent, borderRadius: RADIUS.full,
    paddingHorizontal: 14, paddingVertical: 7,
    borderWidth: 1, borderColor: C.accent,
  },
  followBtnGhost: { backgroundColor: 'transparent', borderColor: C.border },
  followBtnText:      { color: C.white,   fontSize: 12, fontFamily: FONT.bodyBold },
  followBtnTextGhost: { color: C.textSub, fontSize: 12, fontFamily: FONT.bodyBold },
  empty:     { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyEmoji:{ fontSize: 40, opacity: 0.3 },
  emptyTitle:{ color: C.text, fontSize: 18, fontFamily: FONT.bodyBold },
  emptySub:  { color: C.textSub, fontSize: 13, fontFamily: FONT.body, textAlign: 'center' },
});