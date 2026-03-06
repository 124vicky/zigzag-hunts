// src/screens/ProUpgradeScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OrangeButton } from '../components/OrangeButton';
import { C, FONT, RADIUS } from '../../theme';

const PERKS = [
  { icon: 'eye',            label: 'Priority visibility',     sub: 'Appear at the top of Discover'       },
  { icon: 'flash',          label: 'Flash Hunt early access', sub: 'See Flash Hunts 60s before others'   },
  { icon: 'stats-chart',    label: 'Advanced stats',          sub: 'Full hunt analytics and heatmaps'    },
  { icon: 'ribbon',         label: 'PRO badge',               sub: 'Gold badge on your profile and streams' },
  { icon: 'megaphone',      label: 'Boosted streams',         sub: 'Your streams get featured placement' },
  { icon: 'shield-checkmark', label: 'Ad-free experience',   sub: 'No interruptions during hunts'       },
  { icon: 'people',         label: 'Exclusive PRO community', sub: 'Access private PRO hunter groups'    },
  { icon: 'download',       label: 'Offline challenges',      sub: 'Download hunt routes for offline use'},
];

const PLANS = [
  { id: 'monthly', label: 'Monthly', price: 'KSh 499', sub: 'per month', badge: null       },
  { id: 'yearly',  label: 'Yearly',  price: 'KSh 3,999', sub: 'per year · save 33%', badge: 'BEST VALUE' },
];

export function ProUpgradeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [plan, setPlan] = useState<'monthly' | 'yearly'>('yearly');

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: 100 }]}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={18} color={C.text} />
          </Pressable>
          <View style={{ width: 32 }} />
        </View>

        {/* Hero */}
        <LinearGradient
          colors={['#1F1408', '#0F1521']}
          style={styles.hero}
        >
          {/* Glow */}
          <View style={styles.heroGlow} />
          <View style={styles.proBadge}>
            <Ionicons name="sparkles" size={16} color={C.gold} />
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>
          <Text style={styles.heroTitle}>Hunt smarter.{'\n'}Rise faster.</Text>
          <Text style={styles.heroSub}>
            ZigZag PRO gives you the tools to dominate the leaderboard and grow your audience.
          </Text>
        </LinearGradient>

        {/* Plan selector */}
        <View style={styles.planRow}>
          {PLANS.map(p => (
            <Pressable
              key={p.id}
              onPress={() => setPlan(p.id as any)}
              style={[styles.planCard, plan === p.id && styles.planCardActive]}
            >
              {p.badge ? (
                <View style={styles.planBadge}>
                  <Text style={styles.planBadgeText}>{p.badge}</Text>
                </View>
              ) : null}
              <Text style={[styles.planLabel, plan === p.id && styles.planLabelActive]}>
                {p.label}
              </Text>
              <Text style={[styles.planPrice, plan === p.id && styles.planPriceActive]}>
                {p.price}
              </Text>
              <Text style={styles.planSub}>{p.sub}</Text>
              {plan === p.id && (
                <View style={styles.planCheck}>
                  <Ionicons name="checkmark-circle" size={18} color={C.accent} />
                </View>
              )}
            </Pressable>
          ))}
        </View>

        {/* Perks */}
        <Text style={styles.perksTitle}>Everything included</Text>
        <View style={styles.perksList}>
          {PERKS.map((perk, i) => (
            <View key={i} style={styles.perkRow}>
              <View style={styles.perkIcon}>
                <Ionicons name={perk.icon as any} size={16} color={C.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.perkLabel}>{perk.label}</Text>
                <Text style={styles.perkSub}>{perk.sub}</Text>
              </View>
              <Ionicons name="checkmark" size={16} color={C.success} />
            </View>
          ))}
        </View>

        {/* CTA */}
        <View style={styles.ctaWrap}>
          <OrangeButton
            label={`Start PRO — ${plan === 'yearly' ? 'KSh 3,999/yr' : 'KSh 499/mo'}`}
            onPress={() => {}}
          />
          <Text style={styles.ctaNote}>
            Cancel anytime · Billed via M-Pesa or card · No hidden fees
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:  { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, gap: 16 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: {
    width: 32, height: 32, borderRadius: 10,
    borderWidth: 1, borderColor: C.border,
    backgroundColor: C.surfaceHi,
    alignItems: 'center', justifyContent: 'center',
  },

  // Hero
  hero: {
    borderRadius: 20, borderWidth: 1, borderColor: `${C.gold}33`,
    padding: 20, overflow: 'hidden', gap: 10,
  },
  heroGlow: {
    position: 'absolute', top: -40, right: -40,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: `${C.gold}12`,
  },
  proBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: `${C.gold}22`, borderRadius: RADIUS.full,
    borderWidth: 1, borderColor: `${C.gold}44`,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  proBadgeText: { color: C.gold, fontSize: 12, fontFamily: FONT.bodyBold, letterSpacing: 1 },
  heroTitle: {
    color: C.text, fontSize: 28, fontFamily: FONT.display, lineHeight: 34,
  },
  heroSub: {
    color: C.textSub, fontSize: 13, fontFamily: FONT.body, lineHeight: 20,
  },

  // Plans
  planRow: { flexDirection: 'row', gap: 10 },
  planCard: {
    flex: 1, backgroundColor: C.surface,
    borderRadius: 16, borderWidth: 1, borderColor: C.border,
    padding: 14, gap: 3, overflow: 'visible',
  },
  planCardActive: { borderColor: C.accent, backgroundColor: `${C.accent}0D` },
  planBadge: {
    position: 'absolute', top: -10, right: 8,
    backgroundColor: C.teal, borderRadius: RADIUS.full,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  planBadgeText:  { color: C.white, fontSize: 9, fontFamily: FONT.bodyBold },
  planLabel:      { color: C.textSub, fontSize: 12, fontFamily: FONT.bodyBold },
  planLabelActive:{ color: C.accent },
  planPrice:      { color: C.text, fontSize: 18, fontFamily: FONT.display },
  planPriceActive:{ color: C.accent },
  planSub:        { color: C.textSub, fontSize: 11, fontFamily: FONT.body },
  planCheck:      { position: 'absolute', top: 8, right: 8 },

  // Perks
  perksTitle: { color: C.text, fontSize: 16, fontFamily: FONT.bodyBold },
  perksList:  { gap: 2 },
  perkRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  perkIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: `${C.gold}12`,
    alignItems: 'center', justifyContent: 'center',
  },
  perkLabel: { color: C.text, fontSize: 13, fontFamily: FONT.bodyMed },
  perkSub:   { color: C.textSub, fontSize: 11, fontFamily: FONT.body, marginTop: 1 },

  // CTA
  ctaWrap: { gap: 10 },
  ctaNote: {
    textAlign: 'center', color: C.textDim,
    fontSize: 11, fontFamily: FONT.body,
  },
});