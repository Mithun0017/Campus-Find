import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getCachedUser, getToken, setCachedUser, setToken } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCachedUser());
  const [ready, setReady] = useState(() => !getToken());

  useEffect(() => {
    let cancelled = false;
    if (!getToken()) {
      setReady(true);
      return () => {
        cancelled = true;
      };
    }
    api
      .get('/api/auth/me')
      .then((data) => {
        if (!cancelled) {
          setUser(data.user);
          setCachedUser(data.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setToken(null);
          setCachedUser(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((payload) => {
    setToken(payload.token);
    setCachedUser(payload.user);
    setUser(payload.user);
    return payload.user;
  }, []);

  const login = useCallback(
    async (email, password) => persist(await api.post('/api/auth/login', { email, password })),
    [persist],
  );

  const register = useCallback(
    async (payload) => persist(await api.post('/api/auth/register', payload)),
    [persist],
  );

  const logout = useCallback(() => {
    setToken(null);
    setCachedUser(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await api.patch('/api/auth/me', payload);
    setCachedUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, ready, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
