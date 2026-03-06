import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChatMessage, chatsApi } from '../api/chats';
import { getRealtimeWsBaseUrl, isRealtimeEnabled } from '../api/config';
import { useAuth } from '../auth/AuthContext';
import { Avatar } from '../components/Avatar';
import { RootStackParamList } from '../navigation/types';
import { C, FONT, RADIUS, TierName } from '../../theme';

type ChatThreadRoute = RouteProp<RootStackParamList, 'ChatThread'>;
type RealtimeRoomEvent = {
  kind: 'roomEvent';
  roomId: string;
  eventType: string;
  payload?: {
    message?: ChatMessage;
  };
};

function formatMsgTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatThreadScreen() {
  const insets = useSafeAreaInsets();
  const route = useRoute<ChatThreadRoute>();
  const navigation = useNavigation<any>();
  const { session } = useAuth();

  const [threadId, setThreadId] = useState<string | null>(route.params?.threadId ?? null);
  const [title, setTitle] = useState('Hunter');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const inFlightRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);

  const loadMessages = useCallback(async (activeThreadId: string) => {
    const data = await chatsApi.messages(activeThreadId);
    setMessages(data.items);
    return data.items;
  }, []);

  const appendMessage = useCallback((incoming: ChatMessage) => {
    setMessages((prev) => {
      if (prev.some((existing) => existing.id === incoming.id)) {
        return prev;
      }
      return [...prev, incoming];
    });
  }, []);

  const refreshThread = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    if (!silent) {
      setLoading(true);
      setError(null);
    }

    try {
      let activeThreadId = threadId;

      if (!activeThreadId && route.params?.userId) {
        const opened = await chatsApi.createOrOpenThread(route.params.userId);
        activeThreadId = opened.id;
        setThreadId(opened.id);
        setTitle(opened.user.name);
      }

      if (!activeThreadId) {
        throw new Error('Missing thread or target user');
      }

      const loadedMessages = await loadMessages(activeThreadId);
      const latest = loadedMessages[loadedMessages.length - 1];
      if (latest?.sender?.name) {
        setTitle(latest.sender.name);
      }

      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load thread';
      setError(message);
    } finally {
      if (!silent) {
        setLoading(false);
      }
      inFlightRef.current = false;
    }
  }, [threadId, route.params?.userId, loadMessages]);

  useFocusEffect(
    useCallback(() => {
      void refreshThread(false);

      if (!isRealtimeEnabled() || !session?.token || !session?.user.id || !threadId) {
        return undefined;
      }

      let disposed = false;

      const clearReconnect = () => {
        if (reconnectRef.current) {
          clearTimeout(reconnectRef.current);
          reconnectRef.current = null;
        }
      };

      const closeSocket = () => {
        if (wsRef.current) {
          try {
            wsRef.current.close();
          } catch {
            // ignore close errors
          }
          wsRef.current = null;
        }
      };

      const connect = () => {
        if (disposed) return;

        clearReconnect();
        closeSocket();

        const wsBase = getRealtimeWsBaseUrl().replace(/\/$/, '');
        const wsUrl =
          `${wsBase}/ws?user_id=${encodeURIComponent(session.user.id)}` +
          `&room_id=${encodeURIComponent(threadId)}` +
          `&token=${encodeURIComponent(session.token)}`;

        const socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          reconnectAttemptsRef.current = 0;
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data as string) as RealtimeRoomEvent;
            if (data.kind !== 'roomEvent' || data.roomId !== threadId || data.eventType !== 'chat_message') {
              return;
            }
            const incoming = data.payload?.message;
            if (!incoming?.id || !incoming?.body || !incoming?.sender?.id) {
              return;
            }
            appendMessage(incoming);
            if (incoming.sender.id !== session.user.id && incoming.sender.name) {
              setTitle(incoming.sender.name);
            }
          } catch {
            // ignore malformed websocket frames
          }
        };

        socket.onclose = () => {
          if (disposed) return;

          const nextAttempt = reconnectAttemptsRef.current + 1;
          reconnectAttemptsRef.current = nextAttempt;
          const backoffMs = Math.min(10000, 1000 * nextAttempt);
          reconnectRef.current = setTimeout(connect, backoffMs);
        };
      };

      connect();

      return () => {
        disposed = true;
        clearReconnect();
        closeSocket();
      };
    }, [refreshThread, threadId, session?.token, session?.user.id, appendMessage])
  );

  const onSend = async () => {
    if (!threadId || !draft.trim()) return;

    setSending(true);
    setError(null);
    try {
      const sent = await chatsApi.sendMessage(threadId, draft.trim());
      appendMessage(sent);
      setDraft('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send message';
      setError(message);
    } finally {
      setSending(false);
    }
  };

  const mappedTier: TierName = useMemo(() => {
    const firstChar = title.charCodeAt(0) || 0;
    const tiers: TierName[] = ['Mtembezi', 'Msafiri', 'Mchunguzi', 'Bingwa', 'Hadithi'];
    return tiers[firstChar % tiers.length];
  }, [title]);

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}> 
          <Pressable style={styles.headerIcon} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={20} color={C.text} />
          </Pressable>

          <Avatar name={title} size={36} online tier={mappedTier} />

          <View style={styles.headerIdentity}>
            <Text numberOfLines={1} style={styles.headerName}>{title}</Text>
            <Text style={styles.headerStatus}>● Online now</Text>
          </View>

          <Pressable style={styles.headerIcon}>
            <Ionicons name="ellipsis-horizontal" size={18} color={C.text} />
          </Pressable>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {loading ? <Text style={styles.infoText}>Loading thread...</Text> : null}

        <ScrollView style={styles.messagesWrap} contentContainerStyle={{ padding: 14, paddingBottom: 22 }}>
          {messages.map((message) => {
            const mine = message.sender.id === session?.user.id;
            return (
              <View key={message.id} style={[styles.msgRow, mine ? styles.msgRowRight : styles.msgRowLeft]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  {!mine ? <Text style={styles.senderName}>{message.sender.name}</Text> : null}
                  <Text style={[styles.msgBody, mine ? styles.msgMineText : styles.msgTheirText]}>{message.body}</Text>
                </View>
                <Text style={styles.msgTime}>{formatMsgTime(message.createdAt)}</Text>
              </View>
            );
          })}
        </ScrollView>

        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}> 
          <Pressable style={styles.attachBox}>
            <Ionicons name="attach" size={18} color={C.textSub} />
          </Pressable>

          <View style={styles.inputPill}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Message..."
              placeholderTextColor={C.textSub}
              style={styles.input}
            />
          </View>

          <Pressable style={[styles.sendBtn, !draft.trim() || sending ? styles.sendDisabled : null]} onPress={() => void onSend()}>
            <Ionicons name="send" size={16} color={C.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg
  },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    backgroundColor: C.surface
  },
  headerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.surfaceHi,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerIdentity: { flex: 1 },
  headerName: {
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.bodyBold
  },
  headerStatus: {
    marginTop: 2,
    color: C.success,
    fontSize: 11,
    fontFamily: FONT.bodyMed
  },
  infoText: {
    color: C.textSub,
    fontSize: 12,
    fontFamily: FONT.body,
    paddingHorizontal: 14,
    paddingTop: 8
  },
  errorText: {
    color: C.live,
    fontSize: 12,
    fontFamily: FONT.body,
    paddingHorizontal: 14,
    paddingTop: 8
  },
  messagesWrap: {
    flex: 1
  },
  msgRow: {
    marginBottom: 10,
    maxWidth: '82%'
  },
  msgRowLeft: { alignSelf: 'flex-start' },
  msgRowRight: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1
  },
  bubbleTheirs: {
    backgroundColor: C.surfaceHi,
    borderColor: C.border,
    borderBottomLeftRadius: 4
  },
  bubbleMine: {
    backgroundColor: C.accent,
    borderColor: C.accent,
    borderBottomRightRadius: 4
  },
  senderName: {
    color: C.teal,
    fontSize: 11,
    fontFamily: FONT.bodyBold,
    marginBottom: 3
  },
  msgBody: {
    fontSize: 14,
    fontFamily: FONT.body
  },
  msgTheirText: { color: C.text },
  msgMineText: { color: C.white },
  msgTime: {
    marginTop: 3,
    color: C.textDim,
    fontSize: 10,
    fontFamily: FONT.body
  },
  inputBar: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.surface,
    paddingHorizontal: 12,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  attachBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center'
  },
  inputPill: {
    flex: 1,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceHi,
    minHeight: 38,
    justifyContent: 'center'
  },
  input: {
    color: C.text,
    fontSize: 14,
    fontFamily: FONT.body,
    paddingHorizontal: 14,
    paddingVertical: 9
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.full,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sendDisabled: {
    opacity: 0.5
  }
});
