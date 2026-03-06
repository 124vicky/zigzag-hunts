import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

type Props = {
  following: number;
  followers: number;
  challengesCompleted: number;
  onFollowingPress?: () => void;
  onFollowersPress?: () => void;
  onChallengesPress?: () => void;
};

export function StatRow({
  following,
  followers,
  challengesCompleted,
  onFollowingPress,
  onFollowersPress,
  onChallengesPress
}: Props) {
  return (
    <View style={styles.wrap}>
      <Pressable style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]} onPress={onFollowingPress}>
        <Text style={[styles.num, typography.section]}>{following}</Text>
        <Text style={[styles.meta, typography.meta]}>Following</Text>
      </Pressable>
      <Pressable style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]} onPress={onFollowersPress}>
        <Text style={[styles.num, typography.section]}>{followers}</Text>
        <Text style={[styles.meta, typography.meta]}>Followers</Text>
      </Pressable>
      <Pressable style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]} onPress={onChallengesPress}>
        <Text style={[styles.num, typography.section]}>{challengesCompleted}</Text>
        <Text style={[styles.meta, typography.meta]}>Challenges Completed</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  item: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: 16,
    padding: spacing.md,
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 1
  },
  itemPressed: { backgroundColor: colors.panel },
  num: { color: colors.text },
  meta: { color: colors.dim, marginTop: 6 }
});
