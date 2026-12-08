'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '@/types';
import authService from '@/services/authService';
import { canEditWebsite, isClientUser, isStaffUser } from '@/lib/permissions';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => void;
  updateProfile: (data: Partial<User>) => Promise<void>;
  toggleFavorite: (placeId: string) => Promise<void>;
  isAuthenticated: boolean;
  /** The super admin. */
  isAdmin: boolean;
  /** A client account registered by the super admin. */
  isClient: boolean;
  /** The super admin or a client: may use the dashboard. */
  isStaff: boolean;
  /** The super admin or a client with full website access. */
  canEditWebsite: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
      hydrateFavorites();
    }
    setLoading(false);
  }, []);

  const hydrateFavorites = async () => {
    try {
      const response = await authService.getProfile();
      if (response.success && response.data) {
        const p = response.data as any;
        const favorites = p.favorites || [];
        setUser((prev) => {
          if (!prev) return prev;
          // Fresh role and access, so a change the super admin made applies on the next page load.
          const updated = {
            ...prev, favorites, name: p.name ?? prev.name, role: p.role ?? prev.role,
            ...(p.role === 'client' ? { access: p.access, status: p.status, username: p.username, companyName: p.companyName, logo: p.brand?.logo ?? '' } : {}),
          };
          localStorage.setItem('user', JSON.stringify(updated));
          return updated;
        });
      }
    } catch {
      // ignore — favorites will still work once toggled
    }
  };

  const login = async (email: string, password: string) => {
    const response = await authService.login({ email, password });
    if (response.success && response.data) {
      const { token: newToken, ...userData } = response.data as any;
      setToken(newToken);
      setUser(userData);
      localStorage.setItem('token', newToken);
      localStorage.setItem('user', JSON.stringify(userData));
      await hydrateFavorites();
    } else {
      throw new Error(response.message || 'Login failed');
    }
  };

  const register = async (name: string, email: string, password: string, phone?: string) => {
    const response = await authService.register({ name, email, password, phone });
    if (response.success && response.data) {
      const { token: newToken, ...userData } = response.data as any;
      setToken(newToken);
      setUser(userData);
      localStorage.setItem('token', newToken);
      localStorage.setItem('user', JSON.stringify(userData));
      await hydrateFavorites();
    } else {
      throw new Error(response.message || 'Registration failed');
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  const updateProfile = async (data: Partial<User>) => {
    const response = await authService.updateProfile(data);
    if (response.success && response.data) {
      const { token: newToken, ...userData } = response.data as any;
      // A password change signs out older tokens, so keep the fresh one.
      if (newToken) {
        setToken(newToken);
        localStorage.setItem('token', newToken);
      }
      setUser((prev) => {
        const next = { ...prev, ...userData };
        localStorage.setItem('user', JSON.stringify(next));
        return next;
      });
    }
  };

  const toggleFavorite = async (placeId: string) => {
    const response = await authService.toggleFavorite(placeId);
    if (response.success && user) {
      setUser({ ...user, favorites: response.data as string[] });
      localStorage.setItem('user', JSON.stringify({ ...user, favorites: response.data }));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        updateProfile,
        toggleFavorite,
        isAuthenticated: !!token,
        isAdmin: user?.role === 'admin',
        isClient: isClientUser(user),
        isStaff: isStaffUser(user),
        canEditWebsite: canEditWebsite(user),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
