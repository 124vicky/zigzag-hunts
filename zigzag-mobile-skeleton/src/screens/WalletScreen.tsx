// src/screens/WalletScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { OrangeButton } from '../components/OrangeButton';
import { SectionLabel } from '../components/SectionLabel';
import { C, FONT, RADIUS } from '../../theme';

type PayMethod = 'mpesa' | 'card';

type Package = {
  id:       string;
  coins:    string;
  priceKes: string;
  priceUsd: string;
  bonus:    string | null;
  badge:    string | null;
};

const PACKAGES: Package[] = [
  { id: 'p1', coins: '70K',   priceKes: 'KSh 130',  priceUsd: '$0.99',  bonus: null,  badge: null           },
  { id: 'p2', coins: '300K',  priceKes: 'KSh 650',  priceUsd: '$4.99',  bonus: '+10%',badge: null           },
  { id: 'p3', coins: '600K',  priceKes: 'KSh 1,300',priceUsd: '$9.99',  bonus: '+13%',badge: 'POPULAR'      },
  { id: 'p4', coins: '1M',    priceKes: 'KSh 2,200',priceUsd: '$16.99', bonus: '+16%',badge: 'BEST VALUE'   },
  { id: 'p5', coins: '3M',    priceKes: 'KSh 6,500',priceUsd: '$49.99', bonus: '+20%',badge: null           },
];

const HISTORY = [
  { id: 'h1', label: 'Sent Gift — Rose',    coins: '-50',    time: '2h ago',  type: 'out' },
  { id: 'h2', label: 'Bought 300K Coins',   coins: '+300K',  time: 'Yesterday',type: 'in' },
  { id: 'h3', label: 'Sent Gift — Crown',   coins: '-300',   time: '2d ago',  type: 'out' },
  { id: 'h4', label: 'Received from Kamau', coins: '+1,200', time: '3d ago',  type: 'in' },
];

export function WalletScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [selected, setSelected] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PayMethod>('mpesa');

  const selectedPkg = PACKAGES.find(p => p.id === selected);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: 100 }]}>

        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={18} color={C.text} />
          </Pressable>
          <Text style={styles.title}>Wallet</Text>
          <View style={{ width: 32 }} />
        </View>

        {/* Balance card */}
        <LinearGradient
          colors={['#1A2438', '#0F1521']}
          style={styles.balanceCard}
        >
          <View style={styles.balanceTop}>
            <View>
              <Text style={styles.balanceLabel}>CURRENT BALANCE</Text>
              <Text style={styles.balanceAmount}>🪙 220,000</Text>
              <Text style={styles.balanceSub}>coins available</Text>
            </View>
            <View style={styles.balanceRight}>
              <View style={styles.tierBadge}>
                <Text style={styles.tierBadgeText}>Mtembezi</Text>
              </View>
              <Text style={styles.lifetimeLabel}>Lifetime sent</Text>
              <Text style={styles.lifetimeVal}>350 coins</Text>
            </View>
          </View>

          {/* Quick stats */}
          <View style={styles.balanceStats}>
            {[
              { icon: 'arrow-up-circle',   label: 'Sent',     val: '350',   color: C.live  },
              { icon: 'arrow-down-circle', label: 'Received', val: '1,200', color: C.success },
              { icon: 'gift',              label: 'Gifts',    val: '4',     color: C.gold  },
            ].map(s => (
              <View key={s.label} style={styles.statItem}>
                <Ionicons name={s.icon as any} size={18} color={s.color} />
                <Text style={styles.statVal}>{s.val}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Buy coins */}
        <SectionLabel label="Top Up Coins" />
        <View style={styles.packagesGrid}>
          {PACKAGES.map(pkg => {
            const isSelected = selected === pkg.id;
            return (
              <Pressable
                key={pkg.id}
                onPress={() => setSelected(isSelected ? null : pkg.id)}
                style={[
                  styles.pkgCard,
                  isSelected && styles.pkgCardSelected,
                  pkg.badge === 'POPULAR' && styles.pkgCardPopular,
                ]}
              >
                {pkg.badge ? (
                  <View style={[
                    styles.pkgBadge,
                    { backgroundColor: pkg.badge === 'BEST VALUE' ? C.gold : C.teal }
                  ]}>
                    <Text style={styles.pkgBadgeText}>{pkg.badge}</Text>
                  </View>
                ) : null}
                <Text style={styles.pkgCoins}>🪙 {pkg.coins}</Text>
                {pkg.bonus ? (
                  <Text style={styles.pkgBonus}>{pkg.bonus} bonus</Text>
                ) : null}
                <Text style={styles.pkgKes}>{pkg.priceKes}</Text>
                <Text style={styles.pkgUsd}>{pkg.priceUsd}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Payment method */}
        {selected ? (
          <Card style={styles.payCard}>
            <Text style={styles.payTitle}>Pay with</Text>
            <View style={styles.payToggle}>
              {(['mpesa', 'card'] as PayMethod[]).map(m => (
                <Pressable
                  key={m}
                  onPress={() => setPayMethod(m)}
                  style={[styles.payMethod, payMethod === m && styles.payMethodActive]}
                >
                  <Ionicons
                    name={m === 'mpesa' ? 'phone-portrait-outline' : 'card-outline'}
                    size={16}
                    color={payMethod === m ? C.white : C.textSub}
                  />
                  <Text style={[styles.payMethodText, payMethod === m && styles.payMethodTextActive]}>
                    {m === 'mpesa' ? 'M-Pesa' : 'Card'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.paySummary}>
              <Text style={styles.paySubLabel}>You get</Text>
              <Text style={styles.payCoins}>🪙 {selectedPkg?.coins} coins</Text>
              <Text style={styles.payPrice}>
                {payMethod === 'mpesa' ? selectedPkg?.priceKes : selectedPkg?.priceUsd}
              </Text>
            </View>

            <OrangeButton
              label={payMethod === 'mpesa' ? `Pay via M-Pesa` : `Pay with Card`}
              onPress={() => {}}
            />
          </Card>
        ) : null}

        {/* Transaction history */}
        <SectionLabel label="Recent Transactions" />
        <Card style={styles.historyCard}>
          {HISTORY.map((h, i) => (
            <View key={h.id}>
              <View style={styles.historyRow}>
                <View style={[
                  styles.historyIcon,
                  { backgroundColor: h.type === 'in' ? `${C.success}18` : `${C.live}18` }
                ]}>
                  <Ionicons
                    name={h.type === 'in' ? 'arrow-down' : 'arrow-up'}
                    size={14}
                    color={h.type === 'in' ? C.success : C.live}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyLabel}>{h.label}</Text>
                  <Text style={styles.historyTime}>{h.time}</Text>
                </View>
                <Text style={[
                  styles.historyCoins,
                  { color: h.type === 'in' ? C.success : C.live }
                ]}>
                  {h.coins}
                </Text>
              </View>
              {i < HISTORY.length - 1 && (
                <View style={styles.historyDivider} />
              )}
            </View>
          ))}
        </Card>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:  { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, gap: 14 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: {
    width: 32, height: 32, borderRadius: 10,
    borderWidth: 1, borderColor: C.border,
    backgroundColor: C.surfaceHi,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: C.text, fontSize: 24, fontFamily: FONT.display },

  // Balance card
  balanceCard: {
    borderRadius: 20, borderWidth: 1, borderColor: C.border,
    padding: 18, gap: 16,
  },
  balanceTop:    { flexDirection: 'row', justifyContent: 'space-between' },
  balanceLabel:  { color: C.teal, fontSize: 10, fontFamily: FONT.bodyBold, letterSpacing: 1.2 },
  balanceAmount: { color: C.text, fontSize: 26, fontFamily: FONT.display, marginTop: 6 },
  balanceSub:    { color: C.textSub, fontSize: 12, fontFamily: FONT.body, marginTop: 2 },
  balanceRight:  { alignItems: 'flex-end', gap: 4 },
  tierBadge: {
    backgroundColor: `${C.accent}22`, borderRadius: RADIUS.full,
    borderWidth: 1, borderColor: `${C.accent}44`,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  tierBadgeText: { color: C.accent, fontSize: 11, fontFamily: FONT.bodyBold },
  lifetimeLabel: { color: C.textSub, fontSize: 10, fontFamily: FONT.body },
  lifetimeVal:   { color: C.text, fontSize: 13, fontFamily: FONT.bodyBold },
  balanceStats:  { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  statItem:  { alignItems: 'center', gap: 3 },
  statVal:   { color: C.text, fontSize: 14, fontFamily: FONT.bodyBold },
  statLabel: { color: C.textSub, fontSize: 10, fontFamily: FONT.body },

  // Packages
  packagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pkgCard: {
    width: '31%', backgroundColor: C.surface,
    borderRadius: 14, borderWidth: 1, borderColor: C.border,
    padding: 10, alignItems: 'center', gap: 3,
  },
  pkgCardSelected: { borderColor: C.accent, backgroundColor: `${C.accent}12` },
  pkgCardPopular:  { borderColor: C.teal },
  pkgBadge: {
    position: 'absolute', top: -8, right: -4,
    borderRadius: RADIUS.full, paddingHorizontal: 6, paddingVertical: 2,
  },
  pkgBadgeText: { color: C.white, fontSize: 8, fontFamily: FONT.bodyBold },
  pkgCoins: { color: C.text, fontSize: 15, fontFamily: FONT.bodyBold },
  pkgBonus: { color: C.success, fontSize: 10, fontFamily: FONT.bodyMed },
  pkgKes:   { color: C.text, fontSize: 12, fontFamily: FONT.bodyMed },
  pkgUsd:   { color: C.textSub, fontSize: 10, fontFamily: FONT.body },

  // Payment
  payCard:  { padding: 16, gap: 12 },
  payTitle: { color: C.text, fontSize: 15, fontFamily: FONT.bodyBold },
  payToggle: {
    flexDirection: 'row', backgroundColor: C.surfaceHi,
    borderRadius: 10, padding: 3, gap: 4,
  },
  payMethod: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 9, borderRadius: 8,
  },
  payMethodActive:     { backgroundColor: C.accent },
  payMethodText:       { color: C.textSub, fontSize: 13, fontFamily: FONT.bodyBold },
  payMethodTextActive: { color: C.white },
  paySummary: {
    backgroundColor: C.surfaceHi, borderRadius: 12,
    borderWidth: 1, borderColor: C.border,
    padding: 12, alignItems: 'center', gap: 2,
  },
  paySubLabel: { color: C.textSub, fontSize: 11, fontFamily: FONT.body },
  payCoins:    { color: C.text, fontSize: 20, fontFamily: FONT.display },
  payPrice:    { color: C.accent, fontSize: 15, fontFamily: FONT.bodyBold },

  // History
  historyCard:    { padding: 12 },
  historyRow:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  historyIcon:    { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  historyLabel:   { color: C.text, fontSize: 13, fontFamily: FONT.bodyMed },
  historyTime:    { color: C.textSub, fontSize: 11, fontFamily: FONT.body, marginTop: 2 },
  historyCoins:   { fontSize: 13, fontFamily: FONT.bodyBold },
  historyDivider: { height: 1, backgroundColor: C.border, marginLeft: 44 },
});