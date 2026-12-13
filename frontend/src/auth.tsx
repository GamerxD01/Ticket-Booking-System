import { createContext, ReactNode, useContext, useState } from 'react';
import { api, User } from './api';

interface AuthState { user: User | null; login(email: string, password: string): Promise<void>; register(name: string, email: string, password: string): Promise<void>; logout(): void }
const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => JSON.parse(localStorage.getItem('user') ?? 'null'));
  const login = async (email: string, password: string) => {
    const res = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } });
    localStorage.setItem('token', res.token);
    localStorage.setItem('user', JSON.stringify(res.user));
    setUser(res.user);
  };
  const register = async (name: string, email: string, password: string) => {
    await api('/auth/register', { method: 'POST', body: { name, email, password } });
    await login(email, password);
  };
  const logout = () => { localStorage.clear(); setUser(null); };
  return <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
