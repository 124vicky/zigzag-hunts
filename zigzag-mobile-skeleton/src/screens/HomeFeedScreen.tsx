import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { challengesApi } from '../api/challenges';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { SectionLabel } from '../components/SectionLabel';
import { C, FONT, RADIUS, TierName } from '../../theme';

type DiscoverItem = Awaited<ReturnType<typeof usersApi.discover>>['items'];
type ChallengeItem = Awaited<ReturnType<typeof challengesApi.listActive>>['items'];

type StreamItem = {
  id: string;
  userId: string;
  name: string;
  handle: string;
  tier: TierName;
  title: string;
  viewers: number;
  avatarUri?: string;
};

const tiers: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];

function tierFor(index: number): TierName {
  return tiers[index % tiers.length];
}

function msRemaining(expiresAt?: string) {
  if (!expiresAt) return 0;
  return Math.max(0, new Date(expiresAt).getTime() - Date.now());
}

function formatCountdown(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60)
    .toString()
    .padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function HomeFeedScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const pulse = useRef(new Animated.Value(1)).current;

  const [loading, setLoading] = useState(true);
  const [discoverUsers, setDiscoverUsers] = useState<DiscoverItem>([]);
  const [challenges, setChallenges] = useState<ChallengeItem>([]);
  const [flashNow, setFlashNow] = useState(Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [discoverData, challengeData] = await Promise.all([
        usersApi.discover(20),
        challengesApi.listActive(8).catch(() => ({ items: [] }))
      ]);
      setDiscoverUsers(discoverData.items);
      setChallenges(challengeData.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setFlashNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.12, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const stories = discoverUsers.slice(0, 10);
  const flashChallenge = challenges[0];

  const streamItems: StreamItem[] = useMemo(() => {
    return discoverUsers.slice(0, 5).map((user, idx) => ({
      id: `stream-${user.id}`,
      userId: user.id,
      name: user.name,
      handle: user.handle,
      tier: tierFor(idx),
      title: challenges[idx]?.title ?? 'Urban Hunt Session',
      viewers: 80 + idx * 27
    }));
  }, [discoverUsers, challenges]);

  const flashCountdown = flashChallenge ? formatCountdown(Math.max(0, new Date(flashChallenge.expiresAt).getTime() - flashNow)) : '--:--';

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: 120 }]}> 
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.networkLabel}>ZIGZAG NETWORK</Text>
            <Text style={styles.greeting}>Karibu back</Text>
          </View>
          <View style={styles.headerIcons}>
            <Pressable style={styles.iconButton} onPress={() => navigation.navigate('Notifications')}>
              <Ionicons name="notifications-outline" size={18} color={C.text} />
              <View style={styles.redDot} />
            </Pressable>
            <Pressable style={styles.iconButton} onPress={() => navigation.navigate('SearchUsers')}>
              <Ionicons name="search" size={18} color={C.text} />
            </Pressable>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRow}>
          {stories.map((user, idx) => (
            <Pressable key={user.id} style={styles.storyItem} onPress={() => navigation.navigate('ChatThread', { userId: user.id })}>
              <Avatar name={user.name} size={52} online={idx % 2 === 0} live={idx % 3 === 0} tier={tierFor(idx)} />
              <Text numberOfLines={1} style={styles.storyName}>{user.name.split(' ')[0]}</Text>
            </Pressable>
          ))}
          <Pressable style={styles.storyItem} onPress={() => navigation.navigate('LiveRoom')}>
            <View style={styles.goLiveCircle}>
              <Ionicons name="videocam" color={C.accent} size={18} />
            </View>
            <Text style={styles.storyName}>Go Live</Text>
          </Pressable>
        </ScrollView>

        <Card style={styles.flashCard}>
          <View style={styles.flashLeftBorder} />
          <View style={styles.flashBody}>
            <Animated.View style={[styles.flashIconBox, { transform: [{ scale: pulse }] }]}> 
              <Ionicons name="flash" size={20} color={C.white} />
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={styles.flashTitle}>{flashChallenge?.title ?? 'Flash Hunt Incoming'}</Text>
              <Text style={styles.flashSub}>Zone: {flashChallenge?.zoneId?.slice(0, 8) ?? 'Nairobi Core'}</Text>
              <Text style={styles.flashCountdown}>Ends in {flashCountdown}</Text>
            </View>
            <OrangeButton label="Hunt" fullWidth={false} onPress={() => navigation.navigate('LiveRoom')} />
          </View>
        </Card>

        <SectionLabel label="Live now" />
        {streamItems.length === 0 ? <Text style={styles.emptyText}>{loading ? 'Loading live sessions...' : 'No live sessions right now'}</Text> : null}
        {streamItems.map((stream, idx) => (
          <Card key={stream.id} style={styles.streamCard}>
            <LinearGradient
              colors={['#1B2740', '#141E2E', '#0F1521']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.streamThumb}
            >
              <View style={styles.liveBadgeTop}>
                <Animated.View style={[styles.livePulseDot, { transform: [{ scale: pulse }] }]} />
                <Text style={styles.liveBadgeText}>LIVE</Text>
              </View>
              <View style={styles.viewerPill}>
                <Ionicons name="eye-outline" size={12} color={C.text} />
                <Text style={styles.viewerText}>{stream.viewers}</Text>
              </View>
            </LinearGradient>

            <View style={styles.streamMetaRow}>
              <View style={styles.streamLeft}>
                <Avatar name={stream.name} size={38} online live tier={stream.tier} />
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.streamName}>{stream.name}</Text>
                    <Badge label={stream.tier} color={idx % 2 ? C.teal : C.accent} small />
                  </View>
                  <Text style={styles.streamTitle}>{stream.title}</Text>
                </View>
              </View>
              <OrangeButton label="Join" fullWidth={false} onPress={() => navigation.navigate('LiveRoom')} />
            </View>
          </Card>
        ))}

        <View style={styles.sectionHeadRow}>
          <SectionLabel label="Active challenges" />
          <Pressable onPress={() => navigation.navigate('LiveRoom')}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>
        {challenges.map((challenge, idx) => (
          <Pressable key={challenge.id} onPress={() => navigation.navigate('LiveRoom')}>
            <Card style={styles.challengeRow}>
              <View style={styles.challengeIcon}>
                <Ionicons name="map" size={18} color={C.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.challengeTitle}>{challenge.title}</Text>
                <Text style={styles.challengeMeta}>Zone {idx + 1} • {formatCountdown(msRemaining(challenge.expiresAt))}</Text>
              </View>
              <Text style={styles.points}>{challenge.pointReward} pts</Text>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: {
    paddingHorizontal: 16,
    gap: 14
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  networkLabel: {
    color: C.teal,
    fontSize: 11,
    letterSpacing: 1.5,
    fontFamily: FONT.bodyBold
  },
  greeting: {
    marginTop: 4,
    color: C.text,
    fontSize: 24,
    lineHeight: 30,
    fontFamily: FONT.display
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 8
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  redDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: RADIUS.full,
    backgroundColor: C.live
  },
  storyRow: {
    paddingTop: 6,
    paddingBottom: 6,
    gap: 12
  },
  storyItem: {
    width: 60,
    alignItems: 'center'
  },
  storyName: {
    marginTop: 6,
    color: C.textSub,
    fontSize: 10,
    fontFamily: FONT.body,
    width: 58,
    textAlign: 'center'
  },
  goLiveCircle: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.accent,
    backgroundColor: C.accentDim,
    alignItems: 'center',
    justifyContent: 'center'
  },
  flashCard: {
    overflow: 'hidden',
    backgroundColor: C.accentDim
  },
  flashLeftBorder: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: C.accent
  },
  flashBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12
  },
  flashIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  flashTitle: {
    color: C.text,
    fontSize: 15,
    fontFamily: FONT.bodyBold
  },
  flashSub: {
    marginTop: 1,
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.body
  },
  flashCountdown: {
    marginTop: 2,
    color: C.live,
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  emptyText: {
    color: C.textSub,
    fontFamily: FONT.body,
    marginBottom: 8
  },
  streamCard: {
    padding: 10,
    gap: 10
  },
  streamThumb: {
    height: 110,
    borderRadius: 12,
    overflow: 'hidden',
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  liveBadgeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.live,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.full,
    backgroundColor: C.white
  },
  liveBadgeText: {
    color: C.white,
    fontSize: 10,
    letterSpacing: 0.5,
    fontFamily: FONT.bodyBold
  },
  viewerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: '#00000070'
  },
  viewerText: {
    color: C.text,
    fontSize: 11,
    fontFamily: FONT.bodyMed
  },
  streamMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  streamLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  streamName: {
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.bodyBold
  },
  streamTitle: {
    marginTop: 3,
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.body
  },
  sectionHeadRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  seeAll: {
    color: C.accent,
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  challengeRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8
  },
  challengeIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  challengeTitle: {
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.bodyBold
  },
  challengeMeta: {
    marginTop: 3,
    color: C.live,
    fontSize: 12,
    fontFamily: FONT.bodyMed
  },
  points: {
    color: C.gold,
    fontSize: 14,
    fontFamily: FONT.bodyBold
  }
});
