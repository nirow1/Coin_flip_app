import { createContext, useState, ReactNode, useEffect } from 'react';
import { login as apiLogin, register as apiRegister, RegisterData, getMe as apiGetMe, logout as apiLogout } from '../Api/auth';
import { setOnAuthExpired } from '../Api/client';

interface User {
  email: string;
}

interface AuthContextType {
  user: User | null;
  /** True while restoring session from cookie on app start. */
  isInitializing: boolean;
  /** True while login/register request is in flight. */
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  getMe: () => Promise<void>;
  register: (data: RegisterData) => Promise<AuthResult>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export type AuthResult =
  | { ok: true }
  | { ok: false; error: string; status?: number };

function apiFailure(err: unknown): Extract<AuthResult, { ok: false }> {
  const res = (err as { response?: { status?: number; data?: { detail?: unknown } } })
    ?.response;
  const detail = res?.data?.detail;
  return {
    ok: false,
    error: typeof detail === "string" ? detail : "Something went wrong",
    status: res?.status,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const login = async (email: string, password: string): Promise<AuthResult> => {
    setIsLoading(true);
    try {
      const res = await apiLogin(email, password);

      if (res.data.ok) {
        setUser({ email });
        return { ok: true };
      }

      return { ok: false, error: "Login failed" };
    } catch (err) {
      console.error("Login failed:", err);
      return apiFailure(err);
    } finally {
      setIsLoading(false);
    }
  };

  const getMe = async () => {
    setIsInitializing(true);
    try {
      const res = await apiGetMe();
      setUser({ email: res.data.email });
    } catch (err) {
      console.error("Get me failed:", err);
      setUser(null);
    } finally {
      setIsInitializing(false);
    }
  };

  useEffect(() => {
    getMe();
  }, []);

  useEffect(() => {
    setOnAuthExpired(() => setUser(null));
  }, []);

  const register = async (data: RegisterData): Promise<AuthResult> => {
    setIsLoading(true);
    try {
      const res = await apiRegister(data);
      return { ok: true };
    } catch (err) {
      console.error("Register failed:", err);
      return apiFailure(err);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await apiLogout();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, isInitializing, isLoading, login, getMe, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
