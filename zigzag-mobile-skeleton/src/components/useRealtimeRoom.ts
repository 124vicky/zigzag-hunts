import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { getSocketBaseUrl, isRealtimeEnabled } from '../api/config';

type RealtimeRoomEvent = {
  eventType: string;
  fromUserId: string;
  sentAtUnix: number;
  payload: unknown;
};

type Params = {
  userId?: string;
  token?: string;
  roomId?: string;
};

export function useRealtimeRoom({ userId, token, roomId }: Params) {
  const enabled = useMemo(() => isRealtimeEnabled(), []);
  const socketBase = useMemo(() => getSocketBaseUrl(), []);
  const socketRef = useRef<Socket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptsRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<RealtimeRoomEvent[]>([]);

  const clearTimers = () => {
    if (reconnectRef.current) {
      clearTimeout(reconnectRef.current);
      reconnectRef.current = null;
    }
  };

  const closeSocket = () => {
    if (socketRef.current) {
      try {
        socketRef.current.disconnect();
      } catch {
        // ignore close errors
      }
      socketRef.current = null;
    }
  };

  const connect = useCallback(() => {
    if (!userId || !token || !roomId) {
      setConnected(false);
      clearTimers();
      closeSocket();
      return;
    }
    if (!enabled) {
      setConnected(false);
      clearTimers();
      closeSocket();
      return;
    }

    closeSocket();
    const socket = io(socketBase, {
      transports: ['websocket'],
      auth: { token }
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      attemptsRef.current = 0;
      setConnected(true);
      socket.emit('stream:join', { streamId: roomId });
    });

    socket.on(
      'stream:event',
      (msg: { streamId: string; eventType: string; fromUserId: string; sentAtUnix: number; payload: unknown }) => {
        if (msg?.streamId !== roomId) {
          return;
        }

        setEvents((prev) =>
          [
            {
              eventType: msg.eventType,
              fromUserId: msg.fromUserId,
              sentAtUnix: msg.sentAtUnix,
              payload: msg.payload
            },
            ...prev
          ].slice(0, 20)
        );
      }
    );

    socket.on('connect_error', () => {
      setConnected(false);
    });

    socket.on('disconnect', () => {
      setConnected(false);
      clearTimers();
      if (!userId || !token || !roomId) {
        return;
      }
      const attempts = attemptsRef.current + 1;
      attemptsRef.current = attempts;
      const backoffMs = Math.min(10000, 1000 * attempts);
      reconnectRef.current = setTimeout(() => {
        connect();
      }, backoffMs);
    });
  }, [roomId, token, userId, socketBase, enabled]);

  useEffect(() => {
    connect();
    return () => {
      clearTimers();
      closeSocket();
    };
  }, [connect]);

  return { connected, events };
}
