"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Cake,
  Camera,
  Check,
  Crop,
  Edit3,
  Heart,
  LogIn,
  MapPin,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getMembers, updateMemberProfile } from "@/lib/data-service";
import { formatDateShort, getInitials } from "@/lib/format";
import { Member } from "@/lib/types";
import { AvatarCropper } from "@/components/ui/AvatarCropper";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

const ACCENT_OPTIONS = [
  "#6E5D4F",
  "#231E1B",
  "#9D6B53",
  "#7B6D8D",
  "#6B8E78",
  "#A85C68",
  "#8C7A5B",
  "#5D737E",
];

export default function ProfilPage() {
  const { user, isAdmin, updateSessionUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);

  // Active member being edited
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [hobby, setHobby] = useState("");
  const [domicile, setDomicile] = useState("");
  const [birthday, setBirthday] = useState("");
  const [instagram, setInstagram] = useState("");
  const [accentColor, setAccentColor] = useState("#6E5D4F");
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getMembers();
      setMembers(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const myProfile = user
    ? members.find((m) => m.id === user.id) ?? user
    : null;

  const girlMembers = members.filter((m) => m.role === "member");

  const openEditorFor = useCallback((target: Member) => {
    setEditingMember(target);
    setName(target.name);
    setBio(target.bio ?? "");
    setHobby(target.hobby ?? "");
    setDomicile(target.domicile ?? "");
    setBirthday(target.birthday ?? "");
    setInstagram(target.instagram ?? "");
    setAccentColor(target.accent_color || "#6E5D4F");
    setAvatarUrl(target.avatar_url ?? "");
    setAvatarFile(null);
    setAvatarPreview(target.avatar_url ?? null);
    setCropSource(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Buka otomatis editor profil sendiri saat klik chip nama di pojok kanan atas (?edit=me)
  useEffect(() => {
    if (loading || !myProfile || isAdmin) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("edit") === "me") {
      openEditorFor(myProfile);
      window.history.replaceState(null, "", "/profil");
    }
  }, [loading, myProfile, isAdmin, openEditorFor]);

  useEffect(() => {
    const onOpenMyEditor = () => {
      if (myProfile && !isAdmin) {
        openEditorFor(myProfile);
      }
    };
    window.addEventListener("bg:open-my-profile-editor", onOpenMyEditor);
    return () =>
      window.removeEventListener("bg:open-my-profile-editor", onOpenMyEditor);
  }, [myProfile, isAdmin, openEditorFor]);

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

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setError(null);

    if (!name.trim()) {
      setError("Nama tampilan tidak boleh kosong.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMemberProfile(
        editingMember.id,
        {
          name: name.trim(),
          bio: bio.trim() || null,
          hobby: hobby.trim() || null,
          domicile: domicile.trim() || null,
          birthday: birthday || null,
          instagram: instagram.trim().replace(/^@/, "") || null,
          accent_color: accentColor,
          avatar_url: avatarFile ? undefined : avatarUrl.trim() || null,
        },
        avatarFile
      );

      setMembers((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
      if (user && updated.id === user.id) {
        updateSessionUser(updated);
      }
      setEditingMember(null);
      setCropSource(null);
      setSavedNotice(`Profil ${updated.name} berhasil diperbarui.`);
      window.setTimeout(() => setSavedNotice(null), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan profil."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="h-12 w-64 rounded-[3px] bg-[var(--surface-elevated)]" />
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <div className="aspect-[4/5] bg-[var(--surface-elevated)]" />
          <div className="aspect-[4/5] bg-[var(--surface-elevated)]" />
          <div className="aspect-[4/5] bg-[var(--surface-elevated)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-14">
      {/* Open Editorial Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
            Billionaire Girlies
          </p>
          <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
            Meet the Girls
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[var(--ink-muted)]">
            {isAdmin
              ? "Sebagai Admin, kamu bisa mengedit biodata, hobi, dan foto profil seluruh anggota Billionaire Girls."
              : "Kenali setiap Billionaire Girliess beserta biodata dan hobinya."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4EE] px-3.5 py-1.5 text-xs font-medium text-[#1D5C36]">
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
              {savedNotice}
            </span>
          )}
          {myProfile && !isAdmin && !editingMember && (
            <button
              type="button"
              onClick={() => openEditorFor(myProfile)}
              className="luxe-btn-primary text-xs"
            >
              <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Edit Profil Saya</span>
            </button>
          )}
          {isAdmin && (
            <Link href="/admin" className="luxe-btn-ghost text-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              <span>Halaman Admin</span>
            </Link>
          )}
          {!user && (
            <Link href="/login" className="luxe-btn-primary text-xs">
              <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Masuk untuk Edit Profil</span>
            </Link>
          )}
        </div>
      </section>

      {/* Active Profile Editor Panel (Open & Clean Surface) */}
      {editingMember && (
        <section className="bg-[var(--surface)] p-6 sm:p-10 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
                {user?.id === editingMember.id ? "Profil Saya" : "Admin Edit Profil"}
              </p>
              <h2 className="font-serif-display mt-1 text-3xl text-[var(--ink)]">
                Edit Profil {editingMember.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMember(null);
                setCropSource(null);
              }}
              aria-label="Tutup editor profil"
              className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <form onSubmit={handleSaveProfile} noValidate className="space-y-6">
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
                      alt="Pratinjau foto profil"
                      className="h-24 w-24 rounded-full object-cover"
                    />
                  ) : (
                    <span
                      className="flex h-24 w-24 items-center justify-center rounded-full text-2xl font-semibold text-white"
                      style={{ backgroundColor: accentColor }}
                    >
                      {getInitials(name || editingMember.name)}
                    </span>
                  )}
                </div>

                <div className="flex-1 space-y-2.5">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">
                    Foto Profil (bisa atur zoom &amp; posisi kanan-kiri)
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
                          confirmTitle="Hapus foto profil?"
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
                  Nama Tampilan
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
                  Domisili / Kota
                </label>
                <input
                  type="text"
                  value={domicile}
                  onChange={(e) => setDomicile(e.target.value)}
                  placeholder="Mis. Bogor / Jakarta"
                  className="luxe-input mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Hobi
                </label>
                <input
                  type="text"
                  value={hobby}
                  onChange={(e) => setHobby(e.target.value)}
                  placeholder="Mis. Matcha hopping, fotografi, baca buku"
                  className="luxe-input mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Tanggal Lahir
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="luxe-input mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Instagram (tanpa @)
                </label>
                <input
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="Mis. billionairegirls"
                  className="luxe-input mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Warna Aksen Avatar
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {ACCENT_OPTIONS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAccentColor(hex)}
                      aria-label={`Pilih warna ${hex}`}
                      className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${accentColor === hex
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
                  Bio Singkat
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Ceritakan sedikit tentang dirimu..."
                  className="luxe-input mt-1.5"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-[#8F2D2D]">{error}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingMember(null);
                  setCropSource(null);
                }}
                className="luxe-btn-ghost text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || Boolean(cropSource)}
                className="luxe-btn-primary text-xs"
              >
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Editorial Lookbook Member Grid — Only the 7 Billionaire Girls */}
      <section className="grid grid-cols-1 gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {girlMembers.map((m) => {
          const canEditThis = isAdmin || user?.id === m.id;
          return (
            <article key={m.id} className="group flex flex-col">
              {/* Large Crisp Square Portrait Photo / Monogram Tile (1:1 matches crop) */}
              <div className="relative aspect-square w-full overflow-hidden rounded-[3px] bg-[var(--surface-elevated)]">
                {m.avatar_url ? (
                  <img
                    src={m.avatar_url}
                    alt={m.name}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-white"
                    style={{ backgroundColor: m.accent_color || "#6E5D4F" }}
                  >
                    <span className="font-serif-display text-6xl sm:text-7xl tracking-tight opacity-90">
                      {getInitials(m.name)}
                    </span>
                  </div>
                )}
              </div>

              {/* Clean Editorial Biodata Underneath */}
              <div className="mt-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif-display text-3xl leading-none text-[var(--ink)]">
                        {m.name}
                      </h2>
                      {m.role === "admin" && (
                        <ShieldCheck
                          className="h-4 w-4 text-[var(--accent)]"
                          strokeWidth={1.75}
                          aria-label="Admin"
                        />
                      )}
                    </div>
                    <p className="mt-1 text-xs tracking-wide text-[var(--ink-muted)]">
                      @{m.username}
                    </p>
                  </div>

                  {canEditThis && (
                    <button
                      type="button"
                      onClick={() => openEditorFor(m)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {m.bio && (
                  <p className="text-sm leading-relaxed text-[var(--ink)]/85">
                    {m.bio}
                  </p>
                )}

                {/* Prominent Biodata List */}
                <dl className="space-y-1.5 pt-1 text-xs text-[var(--ink-muted)]">
                  {m.hobby && (
                    <div className="flex items-start gap-2">
                      <Heart
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        strokeWidth={1.75}
                      />
                      <div>
                        <dt className="inline font-medium text-[var(--ink)]">
                          Hobi:{" "}
                        </dt>
                        <dd className="inline">{m.hobby}</dd>
                      </div>
                    </div>
                  )}

                  {m.domicile && (
                    <div className="flex items-start gap-2">
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        strokeWidth={1.75}
                      />
                      <div>
                        <dt className="inline font-medium text-[var(--ink)]">
                          Domisili:{" "}
                        </dt>
                        <dd className="inline">{m.domicile}</dd>
                      </div>
                    </div>
                  )}

                  {m.birthday && (
                    <div className="flex items-start gap-2">
                      <Cake
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        strokeWidth={1.75}
                      />
                      <div className="tabular-nums">
                        <dt className="inline font-medium text-[var(--ink)]">
                          Ulang Tahun:{" "}
                        </dt>
                        <dd className="inline">{formatDateShort(m.birthday)}</dd>
                      </div>
                    </div>
                  )}

                  {m.instagram && (
                    <div className="pt-0.5">
                      <a
                        href={`https://instagram.com/${m.instagram}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-[var(--ink)] underline underline-offset-4 hover:text-[var(--accent)]"
                      >
                        Instagram @{m.instagram}
                      </a>
                    </div>
                  )}
                </dl>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
