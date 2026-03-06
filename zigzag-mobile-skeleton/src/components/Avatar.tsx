import { Image, StyleSheet, Text, View } from 'react-native';
import { C, FONT, RADIUS, TIER_COLORS, TierName } from '../../theme';

type Props = {
  name: string;
  imageUri?: string | null;
  size?: number;
  online?: boolean;
  live?: boolean;
  tier?: TierName;
};

function initialsFrom(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('');
}

export function Avatar({ name, imageUri, size = 44, online = false, live = false, tier = 'Mtembezi' }: Props) {
  const ringColor = TIER_COLORS[tier];

  return (
    <View style={[styles.wrap, { width: size + 14 }]}>
      <View style={[styles.ring, { borderColor: ringColor, width: size + 8, height: size + 8, borderRadius: (size + 8) / 2 }]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
        ) : (
          <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }]}>
            <Text style={[styles.initials, { fontSize: Math.max(11, size * 0.26) }]}>{initialsFrom(name)}</Text>
          </View>
        )}
      </View>

      {online ? <View style={styles.onlineDot} /> : null}
      {live ? (
        <View style={styles.liveBadge}>
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    position: 'relative'
  },
  ring: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center'
  },
  fallback: {
    backgroundColor: C.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center'
  },
  initials: {
    color: C.text,
    fontFamily: FONT.bodyBold
  },
  onlineDot: {
    position: 'absolute',
    right: 6,
    bottom: 10,
    width: 10,
    height: 10,
    borderRadius: RADIUS.full,
    backgroundColor: C.success,
    borderWidth: 1.5,
    borderColor: C.bg
  },
  liveBadge: {
    marginTop: 4,
    backgroundColor: C.live,
    borderRadius: RADIUS.full,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  liveText: {
    color: C.white,
    fontSize: 9,
    fontFamily: FONT.bodyBold,
    letterSpacing: 0.4
  }
});
