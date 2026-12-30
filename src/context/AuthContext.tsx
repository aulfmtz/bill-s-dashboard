"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { SessionUser } from "@/lib/types";

const LEGACY_SESSION_KEY = "bg_session_user_v1";

interface AuthContextValue {
  user: SessionUser | null;
  hydrated: boolean;
  isAdmin: boolean;
  isMember: boolean;
  isGuest: boolean;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  login: (
    username: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateSessionUser: (nextUser: SessionUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const hydrateFromCookie = async () => {
      try {
        // Bersihkan sisa sesi localStorage lama jika ada
        window.localStorage.removeItem(LEGACY_SESSION_KEY);

        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { user: SessionUser | null };
        if (active) {
          setUser(data.user ?? null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setHydrated(true);
      }
    };
    hydrateFromCookie();
    return () => {
      active = false;
    };
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as {
        user?: SessionUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        return {
          ok: false,
          error: data.error ?? "Username atau password tidak sesuai.",
        };
      }
      setUser(data.user);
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
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setUser(null);
    }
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
