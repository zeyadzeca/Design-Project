import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: Record<string, unknown>) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  hasPermission: (...permissions: string[]) => boolean;
  hasRole: (...roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const token = localStorage.getItem('crs_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const response = await api.get('/auth/me');
      setUser(response.data.data);
    } catch {
      localStorage.removeItem('crs_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    async login(email, password) {
      const response = await api.post('/auth/login', { email, password });
      localStorage.setItem('crs_token', response.data.data.token);
      setUser(response.data.data.user);
    },
    async register(payload) {
      const response = await api.post('/auth/register', payload);
      localStorage.setItem('crs_token', response.data.data.token);
      setUser(response.data.data.user);
    },
    logout() {
      localStorage.removeItem('crs_token');
      setUser(null);
    },
    refresh,
    hasPermission: (...permissions) => Boolean(user && (user.roles.includes('ADMIN') || permissions.some((p) => user.permissions.includes(p)))),
    hasRole: (...roles) => Boolean(user && roles.some((role) => user.roles.includes(role)))
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
