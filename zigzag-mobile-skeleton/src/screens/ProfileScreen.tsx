import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usersApi } from '../api/users';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { SectionLabel } from '../components/SectionLabel';
import { C, FONT, RADIUS, TierName } from '../../theme';

function tierFromScore(score: number): TierName {
  if (score >= 400) return 'Hadithi';
  if (score >= 260) return 'Bingwa';
  if (score >= 170) return 'Mchunguzi';
  if (score >= 90) return 'Msafiri';
  return 'Mtembezi';
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof usersApi.me>> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await usersApi.me();
      setProfile(data);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const huntsWon = profile?.stats.likes ?? 0;
  const progressPoints = Math.min(200, Math.max(0, huntsWon));
  const nextTier: TierName = tierFromScore(huntsWon + 60);
  const currentTier: TierName = tierFromScore(huntsWon);
  const progressPct = useMemo(() => (progressPoints / 200) * 100, [progressPoints]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: 120 }]}> 
        <View style={styles.topIcons}>
          <Pressable style={styles.iconBtn}>
            <Ionicons name="share-social-outline" size={18} color={C.text} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={18} color={C.text} />
          </Pressable>
        </View>

        <View style={styles.identityRow}>
          <View>
            <Avatar name={profile?.name ?? 'You'} size={72} online tier={currentTier} />
            <Pressable style={styles.plusEdit} onPress={() => navigation.navigate('EditProfile')}>
              <Ionicons name="add" size={14} color={C.white} />
            </Pressable>
          </View>

          <View style={styles.identityMain}>
            <Text style={styles.displayName}>{profile?.name ?? 'Your Name'}</Text>
            <Text style={styles.username}>@{profile?.handle?.replace(/^@/, '') ?? 'zigzag_hunter'}</Text>
            <View style={styles.badgesRow}>
              <Badge label={currentTier} color={C.accent} />
              <Badge label="Nairobi" color={C.teal} />
            </View>
          </View>
        </View>

        <Pressable onPress={() => navigation.navigate('EditProfile')}>
          <Card style={styles.bioCard}>
            <Text style={styles.bioText}>
              {profile?.bio?.trim() || 'Add a bio to tell people your hunt style. Tap to edit.'}
            </Text>
          </Card>
        </Pressable>

        <Card style={styles.statsCard}>
          <Pressable style={styles.statCol} onPress={() => navigation.navigate('Following')}>
            <Text style={styles.statNum}>{profile?.stats.following ?? 0}</Text>
            <Text style={styles.statLbl}>FOLLOWING</Text>
          </Pressable>
          <View style={styles.vertDivider} />
          <Pressable style={styles.statCol} onPress={() => navigation.navigate('Followers')}>
            <Text style={styles.statNum}>{profile?.stats.followers ?? 0}</Text>
            <Text style={styles.statLbl}>FOLLOWERS</Text>
          </Pressable>
          <View style={styles.vertDivider} />
          <Pressable style={styles.statCol} onPress={() => navigation.navigate('Leaderboard')}>
            <Text style={styles.statNum}>{huntsWon}</Text>
            <Text style={styles.statLbl}>HUNTS WON</Text>
          </Pressable>
        </Card>

        <OrangeButton label="Edit Profile" variant="outline" onPress={() => navigation.navigate('EditProfile')} />

        <Card style={styles.progressCard}>
          <View style={styles.progressHead}>
            <Text style={styles.progressTitle}>Progress to {nextTier}</Text>
            <Text style={styles.progressPts}>{progressPoints} / 200 pts</Text>
          </View>

          <View style={styles.progressTrack}>
            <LinearGradient
              colors={[C.accent, C.gold]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.progressFill, { width: `${progressPct}%` }]}
            />
          </View>

          <Text style={styles.progressSub}>You are building momentum. One more strong hunt pushes you up.</Text>
        </Card>

        <SectionLabel label="Recent activity" />
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyEmoji}>🗺️</Text>
          <Text style={styles.emptyTitle}>No hunts yet</Text>
          <Text style={styles.emptySub}>{loading ? 'Loading profile activity...' : 'Start a challenge to see your latest trail here.'}</Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, gap: 14 },
  topIcons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  plusEdit: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: RADIUS.full,
    backgroundColor: C.accent,
    borderWidth: 1,
    borderColor: '#FF915E',
    alignItems: 'center',
    justifyContent: 'center'
  },
  identityMain: { flex: 1 },
  displayName: {
    color: C.text,
    fontSize: 22,
    fontFamily: FONT.display
  },
  username: {
    marginTop: 2,
    color: C.textSub,
    fontSize: 13,
    fontFamily: FONT.body
  },
  badgesRow: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8
  },
  bioCard: {
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  bioText: {
    color: C.textSub,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: FONT.body
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 84
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6
  },
  vertDivider: {
    width: 1,
    backgroundColor: C.border
  },
  statNum: {
    color: C.text,
    fontSize: 22,
    fontFamily: FONT.bodyBold
  },
  statLbl: {
    marginTop: 2,
    color: C.textSub,
    fontSize: 10,
    letterSpacing: 0.8,
    fontFamily: FONT.bodyMed
  },
  progressCard: {
    padding: 14
  },
  progressHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8
  },
  progressTitle: {
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.bodyBold
  },
  progressPts: {
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.bodyMed
  },
  progressTrack: {
    marginTop: 10,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.surfaceHi,
    overflow: 'hidden'
  },
  progressFill: {
    height: 6,
    borderRadius: 3
  },
  progressSub: {
    marginTop: 8,
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.body
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 14
  },
  emptyEmoji: { fontSize: 34 },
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
    textAlign: 'center',
    fontFamily: FONT.body
  }
});
