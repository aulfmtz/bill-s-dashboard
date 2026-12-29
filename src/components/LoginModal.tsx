"use client";

import { FormEvent, useRef, useState } from "react";
import { Lock, ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DEMO_ACCOUNTS } from "@/lib/mock-data";

export function LoginModal() {
  const { loginModalOpen, closeLoginModal, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  if (!loginModalOpen) return null;

  const handleSelectProfile = (selectedUsername: string) => {
    setUsername(selectedUsername);
    setError(null);
    window.setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 30);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError("Mohon isi username dan password terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    const result = await login(username, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Username atau password tidak sesuai.");
    } else {
      setUsername("");
      setPassword("");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191614]/45 px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="luxe-card w-full max-w-md p-6 sm:p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Member & Admin Access
            </p>
            <h2
              id="login-modal-title"
              className="font-serif-display mt-1 text-3xl text-[var(--ink)]"
            >
              Masuk ke Billionaire Girls
            </h2>
          </div>
          <button
            type="button"
            onClick={closeLoginModal}
            aria-label="Tutup jendela login"
            className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Quick Name Picker */}
        <div className="mt-5">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Pilih namamu untuk isi username otomatis:
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const selected =
                username.trim().toLowerCase() === acc.username.toLowerCase();
              const isAdminChip = acc.role === "admin";
              return (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => handleSelectProfile(acc.username)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    selected
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[#FAF8F4]"
                      : isAdminChip
                      ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--ink)] hover:border-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-elevated)]"
                  }`}
                >
                  {isAdminChip && (
                    <ShieldCheck
                      className={`h-3.5 w-3.5 ${
                        selected ? "text-[#FAF8F4]" : "text-[var(--accent)]"
                      }`}
                      strokeWidth={1.75}
                    />
                  )}
                  <span>{acc.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]"
            >
              Username
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="luxe-input mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]"
            >
              Password
            </label>
            <input
              ref={passwordInputRef}
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="luxe-input mt-1.5"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-[6px] bg-[#F9EBEB] px-3.5 py-2.5 text-xs font-medium text-[#8F2D2D]"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="luxe-btn-primary w-full"
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{submitting ? "Memeriksa..." : "Masuk"}</span>
            </button>
            <button
              type="button"
              onClick={closeLoginModal}
              className="luxe-btn-ghost w-full text-xs"
            >
              Lanjut sebagai Tamu (Tanpa Login)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
