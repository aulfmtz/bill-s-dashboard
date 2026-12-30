"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  Images,
  Link2,
  LogIn,
  MapPin,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  addAlbumEntry,
  deleteAlbumEntry,
  getAlbumEntries,
} from "@/lib/data-service";
import { formatDateShort } from "@/lib/format";
import { AlbumEntry } from "@/lib/types";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

export default function AlbumPage() {
  const { user, isAdmin, isMember } = useAuth();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<AlbumEntry[]>([]);

  // Create new album form
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [location, setLocation] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [imageUrlsText, setImageUrlsText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAlbumEntries();
      setEntries(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;
    setFiles((prev) => [...prev, ...picked]);
    setPreviewUrls((prev) => [
      ...prev,
      ...picked.map((f) => URL.createObjectURL(f)),
    ]);
    e.target.value = "";
  };

  const handleRemovePickedFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddEntry = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Judul momen / tempat wajib diisi.");
      return;
    }

    const manualUrls = imageUrlsText
      .split(/\n+/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (files.length === 0 && manualUrls.length === 0) {
      setFormError("Unggah minimal 1 foto/video atau masukkan tautan gambar.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await addAlbumEntry({
        title: title.trim(),
        caption: caption.trim() || undefined,
        event_date: eventDate || undefined,
        location: location.trim() || undefined,
        drive_url: driveUrl.trim() || null,
        imageUrls: manualUrls,
        files,
        uploaded_by_name: user?.name ?? "Member",
        uploaded_by_id: user?.id ?? null,
      });
      setEntries((prev) => [created, ...prev]);
      setTitle("");
      setCaption("");
      setEventDate("");
      setLocation("");
      setDriveUrl("");
      setImageUrlsText("");
      setFiles([]);
      setPreviewUrls([]);
      setShowAddForm(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan album."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAlbum = async (id: string) => {
    await deleteAlbumEntry(id);
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 rounded-[4px] bg-[var(--surface-elevated)]" />
        <div className="h-80 rounded-[4px] bg-[var(--surface-elevated)]" />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
            Shared Memory Archive
          </p>
          <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
            Album &amp; Rekap Main
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink-muted)]">
            Klik momen mana saja untuk membuka halaman galeri penuh bergaya
            Photos — bisa zoom in/out, tambah foto &amp; video, ganti cover, dan
            unduh bersama.
          </p>
        </div>

        {isMember ? (
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="luxe-btn-primary text-xs self-start sm:self-auto"
          >
            <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{showAddForm ? "Tutup Form" : "Buat Album Baru"}</span>
          </button>
        ) : (
          <Link
            href="/login"
            className="luxe-btn-ghost text-xs self-start sm:self-auto"
          >
            <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Masuk untuk Tambah Foto</span>
          </Link>
        )}
      </section>

      {/* Create New Album Form */}
      {showAddForm && isMember && (
        <form
          onSubmit={handleAddEntry}
          noValidate
          className="bg-[var(--surface)] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--ink)]">
              Buat Album Momen Baru
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Nama Tempat / Judul Momen
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Mis. A Little Fancy Brunch — De Flore"
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Tanggal Main
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Mis. De Flore, Bogor"
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Link Google Drive (Opsional)
              </label>
              <div className="relative mt-1.5">
                <input
                  type="url"
                  value={driveUrl}
                  onChange={(e) => setDriveUrl(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="luxe-input pl-9"
                />
                <Link2
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                  strokeWidth={1.75}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Unggah Foto / Video (Bisa pilih banyak sekaligus)
              </label>
              <label className="mt-1.5 flex items-center justify-center gap-2 rounded-[3px] border border-dashed border-[var(--border-gold)] bg-[var(--canvas)] px-4 py-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                <Upload
                  className="h-4 w-4 text-[var(--accent)]"
                  strokeWidth={1.75}
                />
                <span>
                  {files.length > 0
                    ? `${files.length} file dipilih — klik untuk tambah lagi`
                    : "Pilih 1 atau banyak foto/video dari perangkat"}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={handleFilesChange}
                  className="hidden"
                />
              </label>

              {previewUrls.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {previewUrls.map((src, i) => (
                    <div
                      key={i}
                      className="relative overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface-elevated)]"
                    >
                      <img
                        src={src}
                        alt={`Pratinjau ${i + 1}`}
                        className="aspect-square w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePickedFile(i)}
                        aria-label="Hapus pratinjau"
                        className="absolute right-1 top-1 rounded-full bg-[#231E1B]/75 p-1 text-white hover:bg-[#231E1B] cursor-pointer"
                      >
                        <X className="h-3 w-3" strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Atau Tautan Gambar Langsung (Opsional — 1 link per baris)
              </label>
              <textarea
                rows={2}
                value={imageUrlsText}
                onChange={(e) => setImageUrlsText(e.target.value)}
                placeholder={"https://...\nhttps://..."}
                className="luxe-input mt-1.5"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Cerita / Rekap Singkat
              </label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Ceritakan momen serunya..."
                className="luxe-input mt-1.5"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-[#8F2D2D]">{formError}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="luxe-btn-ghost text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="luxe-btn-primary text-xs"
            >
              {submitting ? "Mengunggah..." : "Simpan Album"}
            </button>
          </div>
        </form>
      )}

      {/* Full-Bleed Alternating Editorial Album List */}
      {entries.length === 0 ? (
        <div className="py-16 text-center text-sm text-[var(--ink-muted)]">
          Belum ada album foto. Jadilah yang pertama mengunggah rekap main kita.
        </div>
      ) : (
        <div className="relative left-1/2 -translate-x-1/2 w-screen space-y-12 sm:space-y-16">
          {entries.map((entry, idx) => {
            const photoCount = entry.photos?.length || 1;
            const canDelete =
              isAdmin || (user && entry.uploaded_by_id === user.id);
            const photoOnLeft = idx % 2 === 1;

            return (
              <article
                key={entry.id}
                className={`grid grid-cols-1 lg:grid-cols-12 min-h-[420px] lg:min-h-[520px] ${
                  photoOnLeft ? "bg-[var(--surface)]/70" : "bg-transparent"
                }`}
              >
                {/* Cover Photo Half -> navigates to /album/[id] */}
                <Link
                  href={`/album/${entry.id}`}
                  className={`group relative block min-h-[280px] sm:min-h-[380px] lg:min-h-full overflow-hidden bg-[var(--surface-elevated)] lg:col-span-7 ${
                    photoOnLeft ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <img
                    src={entry.image_url || entry.photos?.[0]}
                    alt={entry.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                  />
                </Link>

                {/* Editorial Story Half */}
                <div
                  className={`flex flex-col justify-center px-6 py-12 sm:px-10 lg:col-span-5 ${
                    photoOnLeft
                      ? "lg:order-2 lg:pl-12 lg:pr-[max(2rem,calc((100vw-72rem)/2+1.5rem))] lg:items-end lg:text-right"
                      : "lg:order-1 lg:pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))] lg:pr-12"
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)] ${
                      photoOnLeft ? "lg:justify-end" : ""
                    }`}
                  >
                    {entry.event_date && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays className="h-3 w-3" strokeWidth={1.75} />
                        {formatDateShort(entry.event_date)}
                      </span>
                    )}
                    {entry.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" strokeWidth={1.75} />
                        {entry.location}
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/album/${entry.id}`}
                    className={`mt-2 block ${
                      photoOnLeft ? "lg:text-right" : "text-left"
                    }`}
                  >
                    <h2 className="font-serif-display text-4xl sm:text-5xl leading-[1.06] text-[var(--ink)] hover:opacity-80 transition-opacity">
                      {entry.title}
                    </h2>
                  </Link>

                  {entry.caption && (
                    <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                      {entry.caption}
                    </p>
                  )}

                  <p className="mt-4 text-xs text-[var(--ink-muted)] tabular-nums">
                    {photoCount} item · Diunggah oleh{" "}
                    <span className="font-medium text-[var(--ink)]">
                      {entry.uploaded_by_name}
                    </span>
                  </p>

                  {/* Actions */}
                  <div
                    className={`mt-7 flex flex-wrap items-center gap-2.5 ${
                      photoOnLeft ? "lg:justify-end" : ""
                    }`}
                  >
                    <Link
                      href={`/album/${entry.id}`}
                      className="luxe-btn-primary text-xs py-2.5 px-5"
                    >
                      <Images className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Buka Galeri ({photoCount})</span>
                    </Link>

                    {entry.drive_url && (
                      <a
                        href={entry.drive_url}
                        target="_blank"
                        rel="noreferrer"
                        className="luxe-btn-ghost text-xs py-2 px-4"
                      >
                        <FolderOpen
                          className="h-3.5 w-3.5 text-[var(--accent)]"
                          strokeWidth={1.75}
                        />
                        <span>Google Drive</span>
                        <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                      </a>
                    )}
                  </div>

                  {canDelete && (
                    <div
                      className={`mt-4 flex flex-wrap items-center gap-2 ${
                        photoOnLeft ? "lg:justify-end" : ""
                      }`}
                    >
                      <HoldToConfirmButton
                        onConfirm={() => handleDeleteAlbum(entry.id)}
                        label="Hapus Album"
                        confirmTitle={`Hapus album "${entry.title}"?`}
                        confirmDescription="Seluruh foto dan cerita dalam album ini akan dihapus permanen. Tahan tombol merah di bawah untuk mengonfirmasi."
                        className="py-1 px-3"
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
