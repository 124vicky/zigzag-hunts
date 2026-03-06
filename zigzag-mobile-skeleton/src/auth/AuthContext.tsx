import AsyncStorage from '@react-native-async-storage/async-storage';
import { PropsWithChildren, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AuthSession, authApi } from '../api/auth';
import { setRefreshHandler, setSessionTokens } from '../api/session';

type Credentials = {
  email: string;
  password: string;
};

type SignUpPayload = Credentials & {
  displayName: string;
};

type AuthContextValue = {
  isHydrating: boolean;
  session: AuthSession | null;
  signIn: (payload: Credentials) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<void>;
  signOut: () => Promise<void>;
};

const SESSION_KEY = 'zz_session_v1';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const sessionRef = useRef<AuthSession | null>(null);

  const persistSession = async (nextSession: AuthSession | null) => {
    setSession(nextSession);
    sessionRef.current = nextSession;
    setSessionTokens(nextSession ? { token: nextSession.token, refreshToken: nextSession.refreshToken } : null);

    if (nextSession) {
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } else {
      await AsyncStorage.removeItem(SESSION_KEY);
    }
  };

  useEffect(() => {
    setRefreshHandler(async () => {
      const activeSession = sessionRef.current;
      if (!activeSession?.refreshToken) {
        return null;
      }

      try {
        const refreshed = await authApi.refresh(activeSession.refreshToken);
        const nextSession: AuthSession = {
          token: refreshed.token,
          refreshToken: refreshed.refreshToken,
          user: refreshed.user
        };
        await persistSession(nextSession);
        return refreshed.token;
      } catch {
        await persistSession(null);
        return null;
      }
    });

    return () => {
      setRefreshHandler(null);
      setSessionTokens(null);
    };
  }, []);

  useEffect(() => {
    const hydrate = async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (!raw) return;

        const parsed = JSON.parse(raw) as AuthSession;
        if (!parsed?.token) return;

        try {
          const user = await authApi.me(parsed.token);
          await persistSession({ token: parsed.token, refreshToken: parsed.refreshToken, user });
        } catch {
          if (parsed.refreshToken) {
            try {
              const refreshed = await authApi.refresh(parsed.refreshToken);
              await persistSession({
                token: refreshed.token,
                refreshToken: refreshed.refreshToken,
                user: refreshed.user
              });
              return;
            } catch {
              // no-op: clear below
            }
          }

          await persistSession(null);
        }
      } finally {
        setIsHydrating(false);
      }
    };

    void hydrate();
  }, []);

  const signIn = async (payload: Credentials) => {
    const result = await authApi.signIn(payload);
    await persistSession({
      token: result.token,
      refreshToken: result.refreshToken,
      user: result.user
    });
  };

  const signUp = async (payload: SignUpPayload) => {
    const result = await authApi.signUp(payload);
    await persistSession({
      token: result.token,
      refreshToken: result.refreshToken,
      user: result.user
    });
  };

  const signOut = async () => {
    const activeSession = sessionRef.current;

    if (activeSession?.token) {
      try {
        await authApi.logout(activeSession.token);
      } catch {
        // logout should clear local session even if network request fails
      }
    }

    await persistSession(null);
  };

  const value = useMemo(
    () => ({ isHydrating, session, signIn, signUp, signOut }),
    [isHydrating, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
