import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth';
import { setUnauthorizedHandler, tokenStorage } from '../api/client';
import { AuthResult, LoginInput, SignupInput, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => void;
}

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  // Only wait for /auth/me when there is a saved token to check
  const [loading, setLoading] = useState(() => tokenStorage.load() !== null);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  const saveSession = useCallback((result: AuthResult) => {
    tokenStorage.set(result.token);
    setUser(result.user);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (!tokenStorage.get()) {
      return;
    }
    let active = true;
    authApi
      .getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        // A rejected token is cleared by the unauthorized handler. Any other failure
        // (server down) leaves the token in place and shows the login page for now.
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback((input: LoginInput) => authApi.login(input).then(saveSession), [saveSession]);

  const signup = useCallback((input: SignupInput) => authApi.signup(input).then(saveSession), [saveSession]);

  // The server call only records the logout, so the session is cleared locally either way
  const logout = useCallback(() => {
    authApi.logout().then(clearSession, clearSession);
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, loading, login, signup, logout }),
    [user, loading, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
