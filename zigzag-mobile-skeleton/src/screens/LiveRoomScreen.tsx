import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { challengesApi } from '../api/challenges';
import { streamsApi } from '../api/streams';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { SectionLabel } from '../components/SectionLabel';
import { C, FONT, RADIUS, TierName } from '../../theme';

type Mode = 'browse' | 'watching' | 'streaming';

type Gift = {
  id: string;
  emoji: string;
  name: string;
  cost: number;
};

const gifts: Gift[] = [
  { id: '1', emoji: '🌹', name: 'Rose', cost: 50 },
  { id: '2', emoji: '🔥', name: 'Fire', cost: 120 },
  { id: '3', emoji: '👑', name: 'Crown', cost: 300 },
  { id: '4', emoji: '🚀', name: 'Boost', cost: 180 },
  { id: '5', emoji: '💎', name: 'Diamond', cost: 500 },
  { id: '6', emoji: '🏆', name: 'Trophy', cost: 700 }
];

const tiers: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];

function formatTimer(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60)
    .toString()
    .padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function LiveRoomScreen() {
  const insets = useSafeAreaInsets();
  const pulse = useRef(new Animated.Value(1)).current;
  const giftSheetY = useRef(new Animated.Value(360)).current;

  const [mode, setMode] = useState<Mode>('browse');
  const [showGifts, setShowGifts] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [streamTitle, setStreamTitle] = useState('Nairobi Street Hunt');
  const [viewers, setViewers] = useState(214);
  const [coins, setCoins] = useState(1240);
  const [nowTick, setNowTick] = useState(Date.now());
  const [challenges, setChallenges] = useState<Awaited<ReturnType<typeof challengesApi.listActive>>['items']>([]);
  const [people, setPeople] = useState<Awaited<ReturnType<typeof usersApi.discover>>['items']>([]);

  const loadData = useCallback(async () => {
    const [challengeData, discoverData] = await Promise.all([
      challengesApi.listActive(6).catch(() => ({ items: [] })),
      usersApi.discover(10).catch(() => ({ items: [] }))
    ]);

    setChallenges(challengeData.items);
    setPeople(discoverData.items);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.16, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true })
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    Animated.spring(giftSheetY, {
      toValue: showGifts ? 0 : 360,
      useNativeDriver: true,
      speed: 20,
      bounciness: 5
    }).start();
  }, [giftSheetY, showGifts]);

  const topChallenge = challenges[0];
  const browseRows = challenges.slice(0, 2);

  const sampleComments = useMemo(
    () =>
      people.slice(0, 4).map((p, idx) => ({
        id: p.id,
        name: p.name,
        message:
          idx % 2 === 0
            ? 'Hii clue iko karibu na CBD!'
            : 'Nimeona route ya stream, twende twende!',
        tier: tiers[idx % tiers.length] as TierName
      })),
    [people]
  );

  const startBroadcast = async () => {
    try {
      await streamsApi.start({ title: streamTitle });
    } catch {
      // Keep UI flow responsive even if stream API is temporarily unavailable.
    }
    setMode('streaming');
  };

  const openWatching = () => {
    setMode('watching');
    setViewers((v) => v + 4);
  };

  if (mode === 'browse') {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: 120 }]}> 
          <Text style={styles.pageTitle}>Go Live</Text>
          <Text style={styles.pageSub}>Stream your hunt, rally your squad, and compete in real time.</Text>

          <LinearGradient colors={['#FF6B2B40', '#FF6B2B10']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ctaCard}>
            <Text style={styles.ctaEmoji}>📡</Text>
            <Text style={styles.ctaTitle}>Start your broadcast</Text>
            <Text style={styles.ctaSub}>Go live instantly and bring viewers into your challenge route.</Text>
            <View style={{ marginTop: 12 }}>
              <OrangeButton label="Go Live Now" onPress={() => void startBroadcast()} />
            </View>
          </LinearGradient>

          <Card style={styles.joinCard}>
            <SectionLabel label="Join an active challenge" />
            {browseRows.map((challenge) => (
              <View key={challenge.id} style={styles.challengeRow}>
                <View style={styles.challengeIcon}><Ionicons name="map" size={17} color={C.accent} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.challengeTitle}>{challenge.title}</Text>
                  <Text style={styles.challengeExpiry}>Expires in {formatTimer(new Date(challenge.expiresAt).getTime() - nowTick)}</Text>
                </View>
                <OrangeButton label="Hunt" fullWidth={false} onPress={openWatching} />
              </View>
            ))}
          </Card>
        </ScrollView>
      </View>
    );
  }

  if (mode === 'watching') {
    return (
      <View style={styles.screen}>
        <LinearGradient colors={['#0A0F1A', '#121C30', '#1A2538']} style={styles.fullscreen}>
          <LinearGradient colors={['#000000CC', 'transparent']} style={[styles.topOverlay, { paddingTop: insets.top + 8 }]}>
            <View style={styles.topBarRow}>
              <Pressable style={styles.iconCircle} onPress={() => setMode('browse')}>
                <Ionicons name="chevron-back" color={C.white} size={20} />
              </Pressable>

              <View style={styles.topIdentity}>
                <Avatar name={people[0]?.name ?? 'Host'} size={32} online live tier="Bingwa" />
                <View>
                  <Text style={styles.topName}>{people[0]?.name ?? 'Host'}</Text>
                  <Text style={styles.topWatchers}>{viewers} watching</Text>
                </View>
                <View style={styles.livePill}><Animated.View style={[styles.liveDot, { transform: [{ scale: pulse }] }]} /><Text style={styles.livePillText}>LIVE</Text></View>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.actionsCol}>
            {[
              { icon: 'heart-outline', label: 'Like' },
              { icon: 'chatbubble-outline', label: 'Chat' },
              { icon: 'share-social-outline', label: 'Share' },
              { icon: 'gift-outline', label: 'Gifts' }
            ].map((action) => (
              <Pressable key={action.label} style={styles.actionWrap} onPress={() => setShowGifts(action.label === 'Gifts' ? true : showGifts)}>
                <BlurView style={styles.actionCircle} blurType="dark" blurAmount={16} reducedTransparencyFallbackColor="#00000099">
                  <Ionicons name={action.icon as keyof typeof Ionicons.glyphMap} color={C.white} size={20} />
                </BlurView>
                <Text style={styles.actionLabel}>{action.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.commentsWrap}>
            {sampleComments.map((comment) => (
              <View key={comment.id} style={styles.commentRow}>
                <Avatar name={comment.name} size={24} tier={comment.tier} />
                <BlurView style={styles.commentBubble} blurType="dark" blurAmount={16} reducedTransparencyFallbackColor="#00000099">
                  <Text style={styles.commentName}>{comment.name}</Text>
                  <Text style={styles.commentText}>{comment.message}</Text>
                </BlurView>
              </View>
            ))}
          </View>

          <View style={[styles.inputBar, { paddingBottom: insets.bottom + 10 }]}> 
            <View style={styles.inputPill}>
              <TextInput
                value={commentDraft}
                onChangeText={setCommentDraft}
                placeholder="Say something..."
                placeholderTextColor={C.textSub}
                style={styles.input}
              />
            </View>
            <Pressable style={styles.giftBtn} onPress={() => setShowGifts((v) => !v)}>
              <Ionicons name="gift" color={C.white} size={18} />
            </Pressable>
          </View>
        </LinearGradient>

        <Animated.View style={[styles.giftSheet, { transform: [{ translateY: giftSheetY }] }]}>
          <View style={styles.giftHeader}>
            <Text style={styles.giftTitle}>Send Gifts</Text>
            <Text style={styles.giftBalance}>{coins} coins</Text>
          </View>
          <View style={styles.giftGrid}>
            {gifts.map((gift) => (
              <Pressable
                key={gift.id}
                style={styles.giftCard}
                onPress={() => {
                  if (coins >= gift.cost) setCoins((c) => c - gift.cost);
                }}
              >
                <Text style={styles.giftEmoji}>{gift.emoji}</Text>
                <Text style={styles.giftName}>{gift.name}</Text>
                <Text style={styles.giftCost}>{gift.cost}</Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#0A0F1A', '#121C30', '#1A2538']} style={styles.fullscreen}>
        <View style={[styles.streamingTop, { paddingTop: insets.top + 10 }]}> 
          <Pressable style={styles.endBtn} onPress={() => setMode('browse')}>
            <Text style={styles.endBtnText}>✕ End</Text>
          </Pressable>

          <View style={styles.liveCenterPill}>
            <Animated.View style={[styles.liveDot, { transform: [{ scale: pulse }] }]} />
            <Text style={styles.livePillText}>LIVE</Text>
          </View>

          <View style={styles.viewerBadge}><Ionicons name="eye-outline" size={14} color={C.white} /><Text style={styles.viewerBadgeText}>{viewers}</Text></View>
        </View>

        <Card style={[styles.controlsCard, { marginBottom: insets.bottom + 16 }]}> 
          <Text style={styles.controlTitle}>{streamTitle}</Text>
          <View style={styles.controlsRow}>
            <OrangeButton label="📍 Start Hunt" fullWidth={false} variant="outline" onPress={() => setMode('watching')} />
            <OrangeButton label="🎁 Gifts" fullWidth={false} variant="outline" onPress={() => setShowGifts(true)} />
          </View>
        </Card>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 16, gap: 14 },
  pageTitle: {
    color: C.text,
    fontSize: 30,
    fontFamily: FONT.display
  },
  pageSub: {
    color: C.textSub,
    fontSize: 14,
    fontFamily: FONT.body
  },
  ctaCard: {
    borderWidth: 1,
    borderColor: C.accent,
    borderRadius: RADIUS.xl,
    padding: 16
  },
  ctaEmoji: { fontSize: 30 },
  ctaTitle: {
    marginTop: 8,
    color: C.text,
    fontSize: 20,
    fontFamily: FONT.bodyBold
  },
  ctaSub: {
    marginTop: 4,
    color: C.textSub,
    fontSize: 13,
    fontFamily: FONT.body
  },
  joinCard: {
    padding: 14,
    marginTop: 4
  },
  challengeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10
  },
  challengeIcon: {
    width: 36,
    height: 36,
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
  challengeExpiry: {
    marginTop: 2,
    color: C.live,
    fontSize: 12,
    fontFamily: FONT.bodyMed
  },
  fullscreen: { flex: 1 },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
    paddingHorizontal: 12,
    paddingBottom: 16
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: '#00000088',
    alignItems: 'center',
    justifyContent: 'center'
  },
  topIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  topName: {
    color: C.text,
    fontSize: 13,
    fontFamily: FONT.bodyBold
  },
  topWatchers: {
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.body
  },
  livePill: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.live,
    borderRadius: RADIUS.full,
    paddingHorizontal: 9,
    paddingVertical: 4
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.full,
    backgroundColor: C.white
  },
  livePillText: {
    color: C.white,
    fontSize: 10,
    fontFamily: FONT.bodyBold
  },
  actionsCol: {
    position: 'absolute',
    right: 10,
    top: '30%',
    zIndex: 4,
    gap: 10
  },
  actionWrap: { alignItems: 'center', gap: 4 },
  actionCircle: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  actionLabel: {
    color: C.text,
    fontSize: 10,
    fontFamily: FONT.bodyMed
  },
  commentsWrap: {
    position: 'absolute',
    left: 10,
    right: 70,
    bottom: 100,
    zIndex: 4,
    gap: 8
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  commentBubble: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    overflow: 'hidden',
    flex: 1
  },
  commentName: {
    color: C.teal,
    fontSize: 11,
    fontFamily: FONT.bodyBold
  },
  commentText: {
    color: C.text,
    fontSize: 12,
    marginTop: 1,
    fontFamily: FONT.body
  },
  inputBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 0,
    zIndex: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  inputPill: {
    flex: 1,
    backgroundColor: '#00000088',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#2B3B55'
  },
  input: {
    color: C.text,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONT.body
  },
  giftBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  giftSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14
  },
  giftHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  giftTitle: {
    color: C.text,
    fontSize: 18,
    fontFamily: FONT.bodyBold
  },
  giftBalance: {
    color: C.gold,
    fontSize: 13,
    fontFamily: FONT.bodyBold
  },
  giftGrid: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  giftCard: {
    width: '31%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceHi,
    paddingVertical: 10,
    alignItems: 'center'
  },
  giftEmoji: { fontSize: 24 },
  giftName: {
    marginTop: 4,
    color: C.text,
    fontSize: 12,
    fontFamily: FONT.bodyMed
  },
  giftCost: {
    marginTop: 1,
    color: C.gold,
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  streamingTop: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  endBtn: {
    borderWidth: 1,
    borderColor: C.live,
    backgroundColor: '#FF3B5C22',
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  endBtnText: {
    color: C.live,
    fontSize: 13,
    fontFamily: FONT.bodyBold
  },
  liveCenterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.live,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  viewerBadge: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    backgroundColor: '#00000088',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  viewerBadgeText: {
    color: C.white,
    fontSize: 12,
    fontFamily: FONT.bodyBold
  },
  controlsCard: {
    marginTop: 'auto',
    marginHorizontal: 12,
    padding: 14
  },
  controlTitle: {
    color: C.text,
    fontSize: 16,
    fontFamily: FONT.bodyBold
  },
  controlsRow: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 8
  }
});
