"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DEMO_ACCOUNTS } from "@/lib/mock-data";

export default function LoginPage() {
  const router = useRouter();
  const { user, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSelectProfile = (selectedUsername: string, selectedPassword: string) => {
    setUsername(selectedUsername);
    setPassword(selectedPassword);
    setError(null);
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
      router.push("/");
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid grid-cols-1 lg:grid-cols-2">
      {/* Left Half: Large Editorial Photo */}
      <div className="relative min-h-[320px] lg:min-h-[calc(100vh-4rem)] overflow-hidden bg-[var(--surface-elevated)] border-b lg:border-b-0 lg:border-r border-[var(--border)]">
        <img
          src="/images/login-hero.jpg"
          alt="Billionaire Girls di De Flore, Bogor"
          className="h-full w-full object-cover object-[center_68%]"
        />
      </div>

      {/* Right Half: Login Form */}
      <div className="flex items-center justify-center px-6 py-10 sm:px-10 lg:px-16 bg-[var(--canvas)]">
        <div className="w-full max-w-md space-y-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Billionaire Girlies
            </p>
            <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
              Exclusive Access to Billionaire Girls
            </h1>
            <p className="mt-2.5 text-sm text-[var(--ink-muted)]">
              Pilih namamu di bawah untuk mengisi username dan password secara
              otomatis, atau lanjutkan tanpa login.
            </p>
          </div>

          {user && (
            <div className="rounded-[8px] border border-[var(--border-gold)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink)] flex items-center justify-between gap-3">
              <span>
                Saat ini kamu masuk sebagai{" "}
                <strong className="font-semibold">{user.name}</strong>.
              </span>
              <Link
                href="/"
                className="font-semibold text-[var(--accent)] hover:underline shrink-0"
              >
                Ke Dashboard
              </Link>
            </div>
          )}

          {/* Quick User Selector (Auto-fills Username + Password) */}
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Pilih profil:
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
                    onClick={() => handleSelectProfile(acc.username, acc.password)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[#FAF8F4]"
                        : isAdminChip
                        ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--ink)] hover:border-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-elevated)]"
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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="page-login-username"
                className="block text-xs font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]"
              >
                Username
              </label>
              <input
                id="page-login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label
                htmlFor="page-login-password"
                className="block text-xs font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="page-login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="luxe-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Lihat password"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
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
              <Link href="/" className="luxe-btn-ghost w-full text-xs">
                Lanjut tanpa login
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
