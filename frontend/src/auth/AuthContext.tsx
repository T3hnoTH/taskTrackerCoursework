import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { authApi } from '../api/api';
import { tokenStorage } from '../api/client';
import type { AuthResponse, User } from '../types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (login: string, password: string) => Promise<void>;
  register: (userName: string, email: string, password: string, displayName: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tokenStorage.get()) {
      setLoading(false);
      return;
    }

    authApi
      .me()
      .then(setUser)
      .catch(() => tokenStorage.clear())
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthState>(() => {
    const apply = (response: AuthResponse) => {
      tokenStorage.set(response.token);
      setUser(response.user);
    };

    return {
      user,
      loading,
      login: async (login, password) => apply(await authApi.login(login, password)),
      register: async (userName, email, password, displayName) =>
        apply(await authApi.register(userName, email, password, displayName)),
      refresh: async () => {
        const me = await authApi.me();
        setUser(me);
      },
      logout: () => {
        tokenStorage.clear();
        setUser(null);
      }
    };
  }, [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
