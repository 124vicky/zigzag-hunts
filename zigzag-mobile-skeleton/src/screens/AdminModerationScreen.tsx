import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { adminApi, PendingSubmission } from '../api/admin';
import { AppHeader } from '../components/AppHeader';
import { ListRow } from '../components/ListRow';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

function shortId(value: string) {
  return value.slice(0, 8);
}

export function AdminModerationScreen() {
  const [items, setItems] = useState<PendingSubmission[]>([]);
  const [auditItems, setAuditItems] = useState<
    Array<{ id: number; actor: string; action: string; targetType: string; targetId: string | null; createdAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adminKey, setAdminKey] = useState('');
  const [adminActor, setAdminActor] = useState('mobile-admin');
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.listPendingSubmissions(50, adminKey, adminActor);
      setItems(data.items);
      const logs = await adminApi.listAuditLogs(20, adminKey, adminActor);
      setAuditItems(logs.items);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load pending submissions';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [adminKey, adminActor]);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (submissionId: string, verification: 'verified' | 'rejected' | 'flagged') => {
    setActiveId(submissionId);
    setError(null);

    try {
      await adminApi.moderateSubmission(
        submissionId,
        {
          verification,
          note: 'Updated from mobile admin moderation screen'
        },
        adminKey,
        adminActor
      );
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to moderate submission';
      setError(message);
    } finally {
      setActiveId(null);
    }
  };

  const onRowPress = (item: PendingSubmission) => {
    Alert.alert('Moderate Submission', `Submission ${shortId(item.submissionId)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Flag', onPress: () => void moderate(item.submissionId, 'flagged') },
      { text: 'Reject', style: 'destructive', onPress: () => void moderate(item.submissionId, 'rejected') },
      { text: 'Verify', onPress: () => void moderate(item.submissionId, 'verified') }
    ]);
  };

  const onRequeue = async (submissionId: string) => {
    setActiveId(submissionId);
    setError(null);

    try {
      await adminApi.requeueAiSubmission(submissionId, adminKey, adminActor);
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to requeue submission';
      setError(message);
    } finally {
      setActiveId(null);
    }
  };

  return (
    <ScreenContainer>
      <AppHeader title="Admin Moderation" subtitle="Pending submissions, decisions, requeue" />
      <TextInput
        value={adminKey}
        onChangeText={setAdminKey}
        placeholder="Optional admin key override"
        placeholderTextColor={colors.dim}
        autoCapitalize="none"
        style={styles.input}
      />
      <TextInput
        value={adminActor}
        onChangeText={setAdminActor}
        placeholder="Admin actor label (for audit logs)"
        placeholderTextColor={colors.dim}
        autoCapitalize="none"
        style={styles.input}
      />
      <PrimaryButton label="Refresh Queue" onPress={() => void load()} />
      <View style={{ height: spacing.md }} />
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>Moderator Console</Text>
        <Text style={styles.bannerBody}>Review pending submissions and keep the hunt ecosystem clean.</Text>
      </View>
      {loading ? <Text style={styles.dim}>Loading moderation queue...</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {items.map((item) => (
        <ListRow
          key={item.submissionId}
          title={`Sub ${shortId(item.submissionId)} • risk ${item.riskScore}`}
          subtitle={`${item.verification} / ${item.decision} • ${new Date(item.submittedAt).toLocaleString()}`}
          actionLabel={activeId === item.submissionId ? '...' : 'Requeue'}
          actionLoading={activeId === item.submissionId}
          onActionPress={() => void onRequeue(item.submissionId)}
          onPress={() => onRowPress(item)}
        />
      ))}
      {!loading && items.length === 0 ? <Text style={styles.dim}>No pending submissions.</Text> : null}
      <View style={{ height: spacing.md }} />
      <AppHeader title="Recent Audit Logs" subtitle="Newest admin actions" />
      {auditItems.map((log) => (
        <ListRow
          key={log.id}
          title={`${log.actor} • ${log.action}`}
          subtitle={`${log.targetType}${log.targetId ? `:${shortId(log.targetId)}` : ''} • ${new Date(log.createdAt).toLocaleString()}`}
        />
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.text,
    padding: spacing.md,
    marginBottom: spacing.sm
  },
  error: { color: colors.danger, marginBottom: spacing.sm },
  dim: { color: colors.dim },
  banner: {
    backgroundColor: '#1b1420',
    borderColor: '#3f2342',
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md
  },
  bannerTitle: { color: colors.text, fontWeight: '700', marginBottom: 4 },
  bannerBody: { color: colors.dim, lineHeight: 18 }
});
