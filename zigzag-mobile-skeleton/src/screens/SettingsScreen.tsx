// src/screens/SettingsScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Avatar } from '../components/Avatar';
import { Card } from '../components/Card';
import { Divider } from '../components/Divider';
import { PressableRow } from '../components/PressableRow';
import { RootStackParamList } from '../navigation/types';
import { C, FONT, RADIUS } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

type RowGroup = {
  label: string;
  rows: {
    title: string;
    subtitle: string;
    icon: string;
    iconColor?: string;
    rightText?: string;
    danger?: boolean;
    onPress: () => void;
  }[];
};

export function SettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { signOut, session } = useAuth();

  const groups: RowGroup[] = [
    {
      label: 'ACCOUNT',
      rows: [
        {
          title: 'Edit Profile', subtitle: 'Update your identity and bio',
          icon: 'person', iconColor: C.accent,
          onPress: () => navigation.navigate('EditProfile'),
        },
        {
          title: 'Privacy', subtitle: 'Control who can interact with you',
          icon: 'shield-checkmark',
          onPress: () => navigation.navigate('PrivacySafety'),
        },
        {
          title: 'Notifications', subtitle: 'Mentions, follows and DMs',
          icon: 'notifications',
          onPress: () => navigation.navigate('Notifications'),
        },
        {
          title: 'Language', subtitle: 'App language', rightText: 'English',
          icon: 'language',
          onPress: () => navigation.navigate('Language'),
        },
      ],
    },
    {
      label: 'HUNTER',
      rows: [
        {
          title: 'Balance & Coins', subtitle: 'Top up and spend in live rooms',
          icon: 'wallet', iconColor: C.gold,
          onPress: () => navigation.navigate('Wallet'),
        },
        {
          title: 'Upgrade to PRO', subtitle: 'Unlock premium hunter tools',
          icon: 'sparkles', iconColor: C.accent,
          onPress: () => navigation.navigate('ProUpgrade'),
        },
        {
          title: 'My Stats', subtitle: 'See your rank and hunt record',
          icon: 'stats-chart',
          onPress: () => navigation.navigate('MainTabs'),
        },
        {
          title: 'Content Preferences', subtitle: 'Tune your feed and challenges',
          icon: 'options',
          onPress: () => navigation.navigate('ContentPreferences'),
        },
      ],
    },
    {
      label: 'WELLBEING',
      rows: [
        {
          title: 'Digital Wellbeing', subtitle: 'Screen time and usage limits',
          icon: 'timer-outline',
          onPress: () => navigation.navigate('DigitalWellbeing'),
        },
      ],
    },
    {
      label: 'SUPPORT',
      rows: [
        {
          title: 'Help Center', subtitle: 'Get support and guidance',
          icon: 'help-buoy',
          onPress: () => navigation.navigate('HelpCenter'),
        },
        {
          title: 'Report a Problem', subtitle: 'Flag abuse or technical issues',
          icon: 'flag',
          onPress: () => navigation.navigate('Report'),
        },
        {
          title: 'Terms & Privacy', subtitle: 'Platform terms and policy',
          icon: 'document-text',
          onPress: () => navigation.navigate('HelpCenter'),
        },
      ],
    },
  ];

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: 100 }]}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={18} color={C.text} />
          </Pressable>
          <Text style={styles.title}>Settings</Text>
          <View style={{ width: 32 }} />
        </View>

        {/* Profile summary card */}
        <LinearGradient colors={['#1A2438', '#0F1521']} style={styles.profileCard}>
          <Avatar name={session?.user?.name ?? 'You'} size={52} online tier="Mtembezi" />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{session?.user?.name ?? 'Your Name'}</Text>
            <Text style={styles.profileHandle}>
              @{session?.user?.handle?.replace(/^@/, '') ?? 'zigzag_hunter'}
            </Text>
          </View>
          <Pressable
            style={styles.editChip}
            onPress={() => navigation.navigate('EditProfile')}
          >
            <Text style={styles.editChipText}>Edit</Text>
          </Pressable>
        </LinearGradient>

        {/* Grouped settings */}
        {groups.map((group) => (
          <View key={group.label}>
            <Text style={styles.groupLabel}>{group.label}</Text>
            <Card style={styles.groupCard}>
              {group.rows.map((row, idx) => (
                <View key={row.title}>
                  <PressableRow
                    title={row.title}
                    subtitle={row.subtitle}
                    onPress={row.onPress}
                    rightText={row.rightText}
                    danger={row.danger}
                    leftIcon={
                      <View style={[
                        styles.iconBox,
                        { backgroundColor: row.iconColor ? `${row.iconColor}18` : C.surfaceHi }
                      ]}>
                        <Ionicons
                          name={row.icon as any}
                          size={15}
                          color={row.iconColor ?? C.textSub}
                        />
                      </View>
                    }
                  />
                  {idx < group.rows.length - 1 && <Divider />}
                </View>
              ))}
            </Card>
          </View>
        ))}

        {/* Log out */}
        <Card style={styles.logoutCard}>
          <PressableRow
            title="Log Out"
            subtitle="Sign out from this device"
            onPress={signOut}
            danger
            leftIcon={
              <View style={[styles.iconBox, { backgroundColor: `${C.live}18` }]}>
                <Ionicons name="log-out" size={15} color={C.live} />
              </View>
            }
          />
        </Card>

        {/* App version */}
        <Text style={styles.version}>ZigZag v1.0.0 · Kenya 🇰🇪</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:  { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, gap: 10 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  backBtn: {
    width: 32, height: 32, borderRadius: 10,
    borderWidth: 1, borderColor: C.border,
    backgroundColor: C.surfaceHi,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: C.text, fontSize: 24, fontFamily: FONT.display },

  // Profile card
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 16, borderWidth: 1, borderColor: C.border,
    padding: 14, marginBottom: 4,
  },
  profileInfo:   { flex: 1 },
  profileName:   { color: C.text, fontSize: 16, fontFamily: FONT.bodyBold },
  profileHandle: { color: C.textSub, fontSize: 12, fontFamily: FONT.body, marginTop: 2 },
  editChip: {
    backgroundColor: C.surfaceHi, borderRadius: RADIUS.full,
    borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  editChipText: { color: C.text, fontSize: 12, fontFamily: FONT.bodyMed },

  // Groups
  groupLabel: {
    color: C.textSub, fontSize: 10, fontFamily: FONT.bodyBold,
    letterSpacing: 1.2, marginBottom: 6, marginLeft: 4,
  },
  groupCard:  { paddingHorizontal: 4, paddingVertical: 4 },
  iconBox: {
    width: 30, height: 30, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },

  logoutCard: { paddingHorizontal: 4, paddingVertical: 4 },
  version: {
    textAlign: 'center', color: C.textDim,
    fontSize: 11, fontFamily: FONT.body, marginTop: 8,
  },
});