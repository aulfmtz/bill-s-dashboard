"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  UserCircle2,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getInitials } from "@/lib/format";
import { LiveChatSidebar } from "@/components/LiveChatSidebar";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jadwal", label: "Jadwal", icon: CalendarDays },
  { href: "/tabungan", label: "Tabungan", icon: Wallet },
  { href: "/album", label: "Album", icon: Camera },
  { href: "/profil", label: "Profil", icon: UserCircle2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isAdmin, logout } = useAuth();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [logoutToastVisible, setLogoutToastVisible] = useState(false);

  const isLoginPage = pathname === "/login";

  const handleConfirmLogout = async () => {
    await logout();
    setConfirmLogoutOpen(false);
    setLogoutToastVisible(true);
    window.setTimeout(() => setLogoutToastVisible(false), 3800);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)] overflow-x-clip">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-16 border-b border-[var(--border)] bg-[var(--canvas)]/95">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Wordmark */}
          <Link href="/" className="flex items-baseline gap-2.5 min-w-0">
            <span className="font-serif-display text-2xl sm:text-[26px] leading-none text-[var(--ink)] truncate">
              Billionaire Girls
            </span>
            <span className="hidden lg:inline-block text-[10px] uppercase tracking-[0.18em] text-[var(--accent)]">
              Dashboard
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[var(--ink)] text-[#FAF8F4]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Account Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href={isAdmin ? "/admin" : "/profil?edit=me"}
                  onClick={() => {
                    if (!isAdmin && typeof window !== "undefined") {
                      window.dispatchEvent(
                        new CustomEvent("bg:open-my-profile-editor")
                      );
                    }
                  }}
                  title={isAdmin ? "Buka Halaman Admin" : "Edit Profil Saya"}
                  className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1 pl-1.5 pr-3 transition-colors hover:bg-[var(--surface-elevated)]"
                >
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                      style={{ backgroundColor: user.accent_color || "#B69121" }}
                    >
                      {getInitials(user.name)}
                    </span>
                  )}
                  <span className="text-xs font-medium text-[var(--ink)]">
                    {user.name}
                  </span>
                  {isAdmin && (
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      strokeWidth={1.75}
                      aria-label="Admin"
                    />
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="luxe-btn-primary text-xs py-2 px-4"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Masuk</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      {isLoginPage ? (
        <main className="w-full flex-1 min-w-0">{children}</main>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 min-w-0 px-4 pt-6 pb-24 sm:px-6 md:pt-10 md:pb-16">
          {children}
        </main>
      )}

      {/* Mobile Bottom Navigation (hidden on dedicated login page) */}
      {!isLoginPage && (
        <nav
          aria-label="Navigasi mobile"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 px-2 py-2 md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-1 rounded-[8px] py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--surface-elevated)] text-[var(--ink)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[var(--accent)]" : ""}`}
                    strokeWidth={1.75}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* Live Chat Sidebar (hanya muncul untuk Member & Admin yang login, tidak di /login) */}
      {!isLoginPage && <LiveChatSidebar />}

      {/* Logout Confirmation Dialog */}
      {confirmLogoutOpen && user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#191614]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={() => setConfirmLogoutOpen(false)}
        >
          <div
            className="luxe-card w-full max-w-sm p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Konfirmasi Keluar
            </p>
            <h2
              id="logout-confirm-title"
              className="font-serif-display mt-1 text-2xl text-[var(--ink)]"
            >
              Keluar dari akun {user.name}?
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Kamu tetap bisa melihat seluruh halaman dalam mode tamu setelah
              keluar.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(false)}
                className="luxe-btn-ghost text-xs py-2 px-4"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="luxe-btn-primary text-xs py-2 px-4"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Ya, Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Success Toast Notification */}
      {logoutToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-20 z-50 -translate-x-1/2 flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-lg"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-[#1D5C36]"
            strokeWidth={2}
          />
          <span className="text-xs font-medium text-[var(--ink)]">
            Anda sudah berhasil logout.
          </span>
          <button
            type="button"
            onClick={() => setLogoutToastVisible(false)}
            aria-label="Tutup pemberitahuan"
            className="ml-1 rounded-full p-0.5 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
