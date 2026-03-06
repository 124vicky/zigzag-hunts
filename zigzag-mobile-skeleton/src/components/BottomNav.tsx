import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { C, FONT, RADIUS } from '../../theme';

export type BottomTabKey = 'Home' | 'Ranks' | 'Live' | 'Chat' | 'Me';

type Props = {
  active: BottomTabKey;
  onChange: (key: BottomTabKey) => void;
};

const tabs: { key: BottomTabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'Home', label: 'Home', icon: 'home-outline' },
  { key: 'Ranks', label: 'Ranks', icon: 'trophy-outline' },
  { key: 'Live', label: 'Live', icon: 'radio-outline' },
  { key: 'Chat', label: 'Chat', icon: 'mail-outline' },
  { key: 'Me', label: 'Me', icon: 'person-circle-outline' }
];

export function BottomNav({ active, onChange }: Props) {
  return (
    <View style={styles.wrap}>
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        const isLive = tab.key === 'Live';

        if (isLive) {
          return (
            <TouchableOpacity key={tab.key} onPress={() => onChange(tab.key)} style={styles.liveSlot} activeOpacity={0.9}>
              <LinearGradient colors={['#FF884D', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.liveBtn}>
                <Ionicons name={tab.icon} color={C.white} size={22} />
              </LinearGradient>
              {isActive ? <View style={styles.dot} /> : null}
              <Text style={[styles.label, { color: isActive ? C.accent : C.textSub }]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity key={tab.key} onPress={() => onChange(tab.key)} style={styles.slot} activeOpacity={0.85}>
            {isActive ? <View style={styles.dot} /> : null}
            <Ionicons name={tab.icon} color={isActive ? C.accent : C.textSub} size={21} />
            <Text style={[styles.label, { color: isActive ? C.accent : C.textSub }]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderColor: C.border,
    paddingTop: 8,
    paddingBottom: 12
  },
  slot: {
    width: 68,
    alignItems: 'center',
    minHeight: 50
  },
  liveSlot: {
    width: 78,
    alignItems: 'center',
    marginTop: -20
  },
  liveBtn: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.accent,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 10
  },
  label: {
    marginTop: 4,
    fontSize: 11,
    fontFamily: FONT.bodyMed
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: RADIUS.full,
    backgroundColor: C.accent,
    marginBottom: 4
  }
});
