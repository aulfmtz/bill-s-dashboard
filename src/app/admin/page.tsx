"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Camera,
  Check,
  Crop,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getMembers, updateMemberProfile } from "@/lib/data-service";
import { getInitials } from "@/lib/format";
import { Member } from "@/lib/types";
import { AvatarCropper } from "@/components/ui/AvatarCropper";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

const ACCENT_OPTIONS = [
  "#231E1B",
  "#6E5D4F",
  "#9D6B53",
  "#7B6D8D",
  "#6B8E78",
  "#A85C68",
  "#8C7A5B",
  "#5D737E",
];

export default function AdminPage() {
  const { user, isAdmin, hydrated, updateSessionUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [adminMember, setAdminMember] = useState<Member | null>(null);

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [accentColor, setAccentColor] = useState("#231E1B");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getMembers();
      const found =
        list.find((m) => m.id === user?.id) ??
        list.find((m) => m.role === "admin") ??
        null;
      if (found) {
        setAdminMember(found);
        setName(found.name);
        setBio(found.bio ?? "");
        setAccentColor(found.accent_color || "#231E1B");
        setAvatarUrl(found.avatar_url ?? "");
        setAvatarPreview(found.avatar_url ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (hydrated && isAdmin) {
      loadAdmin();
    } else if (hydrated) {
      setLoading(false);
    }
  }, [hydrated, isAdmin, loadAdmin]);

  const handleAvatarFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    setCropSource(URL.createObjectURL(file));
    e.target.value = "";
  };

  const handleCropConfirm = (croppedFile: File, previewDataUrl: string) => {
    setAvatarFile(croppedFile);
    setAvatarPreview(previewDataUrl);
    setCropSource(null);
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarUrl("");
    setAvatarPreview(null);
    setCropSource(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminMember) return;
    setError(null);
    if (!name.trim()) {
      setError("Nama Admin tidak boleh kosong.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMemberProfile(
        adminMember.id,
        {
          name: name.trim(),
          bio: bio.trim() || null,
          accent_color: accentColor,
          avatar_url: avatarFile ? undefined : avatarUrl.trim() || null,
        },
        avatarFile
      );
      setAdminMember(updated);
      updateSessionUser(updated);
      setAvatarFile(null);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan profil Admin."
      );
    } finally {
      setSaving(false);
    }
  };

  if (!hydrated || loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 rounded-[3px] bg-[var(--surface-elevated)]" />
        <div className="h-64 rounded-[3px] bg-[var(--surface-elevated)]" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="py-16 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-elevated)] text-[var(--accent)]">
          <Lock className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <h1 className="font-serif-display text-3xl sm:text-4xl text-[var(--ink)]">
          Khusus Akses Admin
        </h1>
        <p className="mx-auto max-w-md text-sm text-[var(--ink-muted)]">
          Halaman ini hanya dapat diakses setelah masuk menggunakan akun Admin.
        </p>
        <div className="pt-2">
          <Link href="/login" className="luxe-btn-primary text-xs">
            Masuk sebagai Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Admin Workspace</span>
          </p>
          <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
            Profil &amp; Kontrol Admin
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink-muted)]">
            Perbarui foto dan detail akun Admin di sini. Akun Admin tidak
            ditampilkan di halaman Meet the Girls.
          </p>
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4EE] px-3.5 py-1.5 text-xs font-medium text-[#1D5C36] self-start sm:self-auto">
            <Check className="h-3.5 w-3.5" strokeWidth={2} />
            Profil Admin tersimpan
          </span>
        )}
      </section>

      {/* Admin Profile Editor */}
      <section className="bg-[var(--surface)] p-6 sm:p-10 space-y-6">
        <form onSubmit={handleSave} noValidate className="space-y-6">
          {cropSource ? (
            <AvatarCropper
              imageSrc={cropSource}
              onCancel={() => setCropSource(null)}
              onConfirm={handleCropConfirm}
            />
          ) : (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="shrink-0">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt={name || "Admin"}
                    className="h-24 w-24 rounded-full object-cover"
                  />
                ) : (
                  <span
                    className="flex h-24 w-24 items-center justify-center rounded-full text-2xl font-semibold text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    {getInitials(name || "Admin")}
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-2.5">
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  Foto Profil Admin
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="luxe-btn-ghost text-xs py-1.5 px-3.5 cursor-pointer">
                    <Camera
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      strokeWidth={1.75}
                    />
                    <span>{avatarPreview ? "Ganti Foto" : "Unggah Foto"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                    />
                  </label>
                  {avatarPreview && (
                    <>
                      <button
                        type="button"
                        onClick={() => setCropSource(avatarPreview)}
                        className="luxe-btn-ghost text-xs py-1.5 px-3.5"
                      >
                        <Crop className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Atur Zoom &amp; Posisi</span>
                      </button>
                      <HoldToConfirmButton
                        onConfirm={handleRemoveAvatar}
                        label="Hapus Foto"
                        confirmTitle="Hapus foto profil Admin?"
                        confirmDescription="Foto profil akan dikembalikan ke inisial nama. Tahan tombol merah di bawah untuk mengonfirmasi."
                        className="py-1.5 px-3"
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Nama Tampilan Admin
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Warna Aksen Avatar
              </label>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {ACCENT_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    aria-label={`Pilih warna ${hex}`}
                    className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                      accentColor === hex
                        ? "scale-110 ring-2 ring-[var(--ink)] ring-offset-2"
                        : ""
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Catatan / Deskripsi Singkat
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="luxe-input mt-1.5"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-[#8F2D2D]">{error}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || Boolean(cropSource)}
              className="luxe-btn-primary text-xs"
            >
              {saving ? "Menyimpan..." : "Simpan Profil Admin"}
            </button>
          </div>
        </form>
      </section>

      {/* Quick Admin Shortcuts */}
      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Pintasan Kelola Cepat
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              href: "/",
              title: "Dashboard & Itinerary",
              desc: "Edit jadwal utama, foto bersama, dresscode & wishlist.",
            },
            {
              href: "/tabungan",
              title: "Tabungan Kas",
              desc: "Tambah target menabung, edit iuran & ceklis lunas.",
            },
            {
              href: "/album",
              title: "Album Foto",
              desc: "Kelola momen, ubah cover, link Drive & foto.",
            },
            {
              href: "/profil",
              title: "Profil 7 Member",
              desc: "Edit biodata, hobi, dan foto seluruh member.",
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group bg-[var(--surface)] p-5 transition-colors hover:bg-[var(--surface-elevated)]/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif-display text-2xl text-[var(--ink)]">
                  {item.title}
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={1.75}
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                {item.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
