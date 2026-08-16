import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { api } from '../utils/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  ADMIN: [
    'dashboard:view:all',
    'dashboard:view:group',
    'dashboard:view:self',
    'analytics:view',
    'orders:create',
    'orders:view:all',
    'orders:view:group',
    'orders:view:self',
    'orders:retry',
    'orders:delete',
    'orders:manage',
    'users:manage',
    'groups:manage',
    'api_logs:view',
    'sensitive:view_original',
  ],
  MANAGER: [
    'dashboard:view:group',
    'dashboard:view:self',
    'orders:create',
    'orders:view:group',
    'orders:view:self',
    'orders:retry',
    'api_logs:view',
  ],
  USER: [
    'dashboard:view:self',
    'orders:create',
    'orders:view:self',
  ],
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('nexora_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('nexora_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      api.get('/auth/profile')
        .then((res: any) => {
          if (res.data?.user) {
            setUser(res.data.user);
            localStorage.setItem('nexora_user', JSON.stringify(res.data.user));
          }
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  // Active session heartbeat: Check user profile every 5s to instantly catch disabled status or token invalidation
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(() => {
      api.get('/auth/profile').catch(() => {
        // Interceptor in api.ts automatically handles logout and redirect if session was disabled or superseded
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [token]);

  // Listen for storage events across browser tabs/pages for single active session enforcement
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'nexora_token') {
        const newToken = e.newValue;
        if (newToken && newToken !== token) {
          sessionStorage.setItem(
            'nexora_session_expired',
            'Your session was terminated because a new login was initiated on another page.'
          );
          setToken(null);
          setUser(null);
          window.location.href = '/login';
        } else if (!newToken) {
          setToken(null);
          setUser(null);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [token]);

  const login = async (email: string, pass: string) => {
    const res: any = await api.post('/auth/login', { email, password: pass });
    const { token: jwtToken, user: uData } = res.data;
    setToken(jwtToken);
    setUser(uData);
    localStorage.setItem('nexora_token', jwtToken);
    localStorage.setItem('nexora_user', JSON.stringify(uData));
  };

  const register = async (data: any) => {
    const res: any = await api.post('/auth/register', data);
    const { token: jwtToken, user: uData } = res.data;
    if (jwtToken && uData) {
      setToken(jwtToken);
      setUser(uData);
      localStorage.setItem('nexora_token', jwtToken);
      localStorage.setItem('nexora_user', JSON.stringify(uData));
    }
  };

  const logout = () => {
    if (token) {
      api.post('/auth/logout').catch(() => {});
    }
    setToken(null);
    setUser(null);
    localStorage.removeItem('nexora_token');
    localStorage.removeItem('nexora_user');
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    const permissions = ROLE_PERMISSIONS[user.role || 'USER'] || [];
    return permissions.includes(permission);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
