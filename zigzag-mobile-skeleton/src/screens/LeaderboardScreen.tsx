import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { C, FONT, RADIUS, TierName, TIER_COLORS } from '../../theme';

type Scope = 'Global' | 'Weekly' | 'Monthly';
type Kind = 'Gifters' | 'Creators';

type RankedItem = {
  id: string;
  name: string;
  handle: string;
  followerCount: number;
  score: number;
  county: string;
  tier: TierName;
};

const counties = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Kiambu', 'Machakos', 'Meru'];
const tiers: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];

function mapToRanked(items: Awaited<ReturnType<typeof usersApi.discover>>['items']): RankedItem[] {
  return items.map((u, idx) => ({
    id: u.id,
    name: u.name,
    handle: u.handle,
    followerCount: u.followerCount,
    score: u.score,
    county: counties[idx % counties.length],
    tier: tiers[idx % tiers.length]
  }));
}

export function LeaderboardScreen() {
  const insets = useSafeAreaInsets();
  const [scope, setScope] = useState<Scope>('Global');
  const [kind, setKind] = useState<Kind>('Gifters');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<RankedItem[]>([]);
  const [meId, setMeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [discoverData, meData] = await Promise.all([
        usersApi.discover(40),
        usersApi.me().catch(() => null)
      ]);
      setItems(mapToRanked(discoverData.items));
      setMeId(meData?.id ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load leaderboard';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const ranked = useMemo(() => {
    const scopeFactor = scope === 'Global' ? 1 : scope === 'Weekly' ? 0.64 : 0.42;

    const boosted = items.map((item) => {
      const base = Math.round(item.score * scopeFactor);
      const modeBoost = kind === 'Gifters' ? Math.round(item.followerCount * 0.7) : Math.round(item.followerCount * 0.3);
      return { ...item, score: base + modeBoost };
    });

    return boosted.sort((a, b) => b.score - a.score);
  }, [items, kind, scope]);

  const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean) as RankedItem[];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: 120 }]}>
        <View style={styles.headerWrap}>
          <Text style={styles.networkLabel}>ZIGZAG NETWORK</Text>
          <Text style={styles.title}>Leaderboard</Text>
          <Text style={styles.subtitle}>Top hunters across Kenya</Text>
        </View>

        <View style={styles.scopeRow}>
          {(['Global', 'Weekly', 'Monthly'] as Scope[]).map((tab) => {
            const active = scope === tab;
            return (
              <TouchableOpacity
                key={tab}
                onPress={() => setScope(tab)}
                style={[styles.scopePill, active ? styles.scopePillActive : styles.scopePillInactive]}
                activeOpacity={0.9}
              >
                <Text style={[styles.scopeText, active ? styles.scopeTextActive : styles.scopeTextInactive]}>{tab}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.kindWrap}>
          {(['Gifters', 'Creators'] as Kind[]).map((entry) => {
            const active = kind === entry;
            return (
              <TouchableOpacity
                key={entry}
                onPress={() => setKind(entry)}
                style={[styles.kindButton, active ? styles.kindButtonActive : null]}
                activeOpacity={0.9}
              >
                <Text style={[styles.kindText, active ? styles.kindTextActive : styles.kindTextInactive]}>
                  {entry === 'Gifters' ? '🎁 Gifters' : '⭐ Creators'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Card style={styles.podiumCard}>
          <View style={styles.podiumRow}>
            {[0, 1, 2].map((idx) => {
              const user = podium[idx];
              if (!user) return <View style={styles.podiumCol} key={`empty-${idx}`} />;

              const place = idx === 1 ? 1 : idx === 0 ? 2 : 3;
              const barHeight = idx === 1 ? 130 : idx === 0 ? 100 : 90;
              const trophy = place === 1 ? '🏆' : place === 2 ? '🥈' : '🥉';
              const isFirst = place === 1;

              return (
                <View style={styles.podiumCol} key={user.id}>
                  <Text numberOfLines={1} style={styles.podiumName}>{user.name}</Text>
                  <Avatar name={user.name} size={42} tier={user.tier} />
                  <View
                    style={[
                      styles.podiumBar,
                      {
                        height: barHeight,
                        backgroundColor: isFirst ? '#F5A62338' : '#151D2E',
                        borderColor: isFirst ? C.gold : C.border
                      }
                    ]}
                  >
                    <Text style={styles.podiumScore}>{trophy} {user.score}</Text>
                    <Text style={styles.podiumPts}>pts</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Card>

        {loading ? <Text style={styles.status}>Loading rankings...</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.rankList}>
          {ranked.map((item, index) => {
            const rank = index + 1;
            const isTop3 = rank <= 3;
            const isMe = meId ? item.id === meId : false;

            return (
              <Card
                key={item.id}
                style={[
                  styles.rankRow,
                  isMe ? styles.meRow : null
                ]}
              >
                <View style={[styles.rankBox, isTop3 ? styles.rankBoxTop : null]}>
                  <Text style={styles.rankBoxText}>{rank}</Text>
                </View>

                <Avatar name={item.name} size={36} tier={item.tier} />

                <View style={styles.rankIdentity}>
                  <View style={styles.rankNameRow}>
                    <Text numberOfLines={1} style={styles.rankName}>{item.name}</Text>
                    {isMe ? <Badge label="You" color={C.teal} small /> : null}
                  </View>
                  <Text style={styles.rankMeta}>
                    {item.county} • <Text style={{ color: TIER_COLORS[item.tier] }}>{item.tier}</Text>
                  </Text>
                </View>

                <Text style={styles.rankScore}>{item.score}</Text>
              </Card>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg
  },
  content: {
    paddingHorizontal: 16
  },
  headerWrap: {
    marginBottom: 14
  },
  networkLabel: {
    color: C.teal,
    fontSize: 11,
    letterSpacing: 1.5,
    fontFamily: FONT.bodyBold
  },
  title: {
    marginTop: 4,
    color: C.text,
    fontSize: 28,
    fontFamily: FONT.display
  },
  subtitle: {
    marginTop: 2,
    color: C.textSub,
    fontSize: 13,
    fontFamily: FONT.body
  },
  scopeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12
  },
  scopePill: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1
  },
  scopePillActive: {
    backgroundColor: C.accent,
    borderColor: C.accent
  },
  scopePillInactive: {
    backgroundColor: C.surfaceHi,
    borderColor: C.border
  },
  scopeText: {
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  scopeTextActive: { color: C.white },
  scopeTextInactive: { color: C.textSub },
  kindWrap: {
    backgroundColor: C.surfaceHi,
    borderRadius: 10,
    padding: 3,
    flexDirection: 'row',
    marginBottom: 14
  },
  kindButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center'
  },
  kindButtonActive: {
    backgroundColor: C.accent
  },
  kindText: {
    fontSize: 13,
    fontFamily: FONT.bodyBold
  },
  kindTextActive: { color: C.white },
  kindTextInactive: { color: C.textSub },
  podiumCard: {
    padding: 14,
    marginBottom: 14
  },
  podiumRow: {
    height: 160,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10
  },
  podiumCol: {
    flex: 1,
    alignItems: 'center'
  },
  podiumName: {
    color: C.text,
    fontSize: 11,
    marginBottom: 6,
    width: '100%',
    textAlign: 'center',
    fontFamily: FONT.bodyMed
  },
  podiumBar: {
    width: '100%',
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  podiumScore: {
    color: C.text,
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  podiumPts: {
    color: C.textSub,
    fontSize: 11,
    fontFamily: FONT.body
  },
  status: {
    color: C.textSub,
    fontFamily: FONT.body,
    marginBottom: 8
  },
  error: {
    color: C.live,
    fontFamily: FONT.body,
    marginBottom: 8
  },
  rankList: {
    gap: 8,
    marginTop: 2
  },
  rankRow: {
    minHeight: 66,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  meRow: {
    backgroundColor: '#00C9B11F',
    borderColor: '#00C9B170'
  },
  rankBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rankBoxTop: {
    backgroundColor: '#F5A6232A',
    borderColor: '#F5A6238A'
  },
  rankBoxText: {
    color: C.text,
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  rankIdentity: {
    flex: 1
  },
  rankNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  rankName: {
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.bodyBold,
    maxWidth: '78%'
  },
  rankMeta: {
    marginTop: 2,
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.body
  },
  rankScore: {
    color: C.text,
    fontSize: 15,
    fontFamily: FONT.bodyBold
  }
});
