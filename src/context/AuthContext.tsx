"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getMembers, loginMember } from "@/lib/data-service";
import { isSupabaseConfigured } from "@/lib/supabase";
import { SessionUser } from "@/lib/types";

const SESSION_KEY = "bg_session_user_v1";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AuthContextValue {
  user: SessionUser | null;
  hydrated: boolean;
  isAdmin: boolean;
  isMember: boolean;
  isGuest: boolean;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  updateSessionUser: (nextUser: SessionUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const raw = window.localStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as SessionUser;

        // Jika berpindah dari Mode Demo (id "m-admin") ke Supabase (UUID),
        // otomatis sinkronkan sesi ke UUID asli di Supabase berdasarkan username.
        if (isSupabaseConfigured && parsed?.id && !UUID_RE.test(parsed.id)) {
          const allMembers = await getMembers();
          const matched = allMembers.find(
            (m) => m.username.toLowerCase() === parsed.username.toLowerCase()
          );
          if (!active) return;
          if (matched) {
            setUser(matched);
            window.localStorage.setItem(SESSION_KEY, JSON.stringify(matched));
          } else {
            window.localStorage.removeItem(SESSION_KEY);
            setUser(null);
          }
          return;
        }

        if (active) setUser(parsed);
      } catch {
        // ignore corrupted session
      } finally {
        if (active) setHydrated(true);
      }
    };
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const logged = await loginMember(username, password);
      if (!logged) {
        return { ok: false, error: "Username atau password tidak sesuai." };
      }
      setUser(logged);
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(logged));
      setLoginModalOpen(false);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal masuk ke akun.",
      };
    }
  };

  const updateSessionUser = (nextUser: SessionUser) => {
    setUser(nextUser);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
  };

  const logout = () => {
    setUser(null);
    window.localStorage.removeItem(SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        hydrated,
        isAdmin: user?.role === "admin",
        isMember: user?.role === "member" || user?.role === "admin",
        isGuest: !user,
        loginModalOpen,
        openLoginModal: () => setLoginModalOpen(true),
        closeLoginModal: () => setLoginModalOpen(false),
        login,
        updateSessionUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
