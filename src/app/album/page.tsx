"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  Images,
  Link2,
  LogIn,
  MapPin,
  Plus,
  Star,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  addAlbumEntry,
  appendAlbumPhotos,
  deleteAlbumEntry,
  getAlbumEntries,
  removePhotoFromAlbum,
  updateAlbumEntry,
} from "@/lib/data-service";
import { formatDateShort } from "@/lib/format";
import { AlbumEntry } from "@/lib/types";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

async function downloadPhoto(url: string, filename: string) {
  try {
    if (url.startsWith("data:")) {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("Fetch failed");
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export default function AlbumPage() {
  const { user, isAdmin, isMember } = useAuth();
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<AlbumEntry[]>([]);

  // Active Album Display Lightbox
  const [activeAlbumId, setActiveAlbumId] = useState<string | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [downloading, setDownloading] = useState(false);

  // Add more photos / edit Drive link inside an existing album
  const [addingMore, setAddingMore] = useState(false);
  const [moreFiles, setMoreFiles] = useState<File[]>([]);
  const [moreDriveUrl, setMoreDriveUrl] = useState("");
  const [savingMore, setSavingMore] = useState(false);

  // Edit album metadata & cover photo
  const [editingAlbum, setEditingAlbum] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editDriveUrl, setEditDriveUrl] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editCoverUrl, setEditCoverUrl] = useState("");
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);
  const [editCoverPreview, setEditCoverPreview] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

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

  const activeAlbum = activeAlbumId
    ? entries.find((e) => e.id === activeAlbumId) ?? null
    : null;

  const activePhotos = activeAlbum?.photos?.length
    ? activeAlbum.photos
    : activeAlbum?.image_url
    ? [activeAlbum.image_url]
    : [];

  const currentPhotoUrl = activePhotos[activePhotoIdx] ?? activePhotos[0] ?? "";

  // Keyboard navigation inside lightbox
  useEffect(() => {
    if (!activeAlbum) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveAlbumId(null);
        setAddingMore(false);
      } else if (e.key === "ArrowRight" && activePhotos.length > 1) {
        setActivePhotoIdx((i) => (i + 1) % activePhotos.length);
      } else if (e.key === "ArrowLeft" && activePhotos.length > 1) {
        setActivePhotoIdx(
          (i) => (i - 1 + activePhotos.length) % activePhotos.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeAlbum, activePhotos.length]);

  const openAlbumViewer = (entry: AlbumEntry, startInEdit = false) => {
    setActiveAlbumId(entry.id);
    setActivePhotoIdx(0);
    setAddingMore(false);
    setMoreFiles([]);
    setMoreDriveUrl(entry.drive_url ?? "");
    if (startInEdit) {
      openAlbumEditor(entry);
    } else {
      setEditingAlbum(false);
    }
  };

  const openAlbumEditor = (entry: AlbumEntry) => {
    setAddingMore(false);
    setEditTitle(entry.title);
    setEditDate(entry.event_date ?? "");
    setEditLocation(entry.location ?? "");
    setEditDriveUrl(entry.drive_url ?? "");
    setEditCaption(entry.caption ?? "");
    setEditCoverUrl(entry.image_url);
    setEditCoverFile(null);
    setEditCoverPreview(null);
    setEditingAlbum(true);
  };

  const handleSaveAlbumEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeAlbum || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const updated = await updateAlbumEntry(
        activeAlbum.id,
        {
          title: editTitle.trim(),
          event_date: editDate || null,
          location: editLocation.trim() || null,
          drive_url: editDriveUrl.trim() || null,
          caption: editCaption.trim() || null,
          image_url: editCoverFile ? undefined : editCoverUrl,
        },
        editCoverFile
      );
      setEntries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setEditingAlbum(false);
      setEditCoverFile(null);
      setEditCoverPreview(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSetCurrentAsCover = async () => {
    if (!activeAlbum || !currentPhotoUrl) return;
    const updated = await updateAlbumEntry(activeAlbum.id, {
      image_url: currentPhotoUrl,
    });
    setEntries((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;
    const nextFiles = [...files, ...picked];
    setFiles(nextFiles);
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
      setFormError("Unggah minimal 1 foto atau masukkan tautan gambar.");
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

  const handleAppendPhotos = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeAlbum) return;
    setSavingMore(true);
    try {
      const updated = await appendAlbumPhotos(
        activeAlbum.id,
        moreFiles,
        [],
        moreDriveUrl
      );
      setEntries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (moreFiles.length > 0) {
        setActivePhotoIdx(updated.photos.length - 1);
      }
      setMoreFiles([]);
      setAddingMore(false);
    } finally {
      setSavingMore(false);
    }
  };

  const handleRemoveSinglePhoto = async () => {
    if (!activeAlbum || activePhotos.length <= 1) return;
    const updated = await removePhotoFromAlbum(activeAlbum.id, activePhotoIdx);
    setEntries((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setActivePhotoIdx((idx) => Math.max(0, Math.min(idx, updated.photos.length - 1)));
  };

  const handleDeleteAlbum = async (id: string) => {
    await deleteAlbumEntry(id);
    setEntries((prev) => prev.filter((item) => item.id !== id));
    if (activeAlbumId === id) {
      setActiveAlbumId(null);
      setAddingMore(false);
    }
  };

  const handleDownloadCurrent = async () => {
    if (!activeAlbum || !currentPhotoUrl) return;
    setDownloading(true);
    const slug = activeAlbum.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    await downloadPhoto(
      currentPhotoUrl,
      `billionaire-girls-${slug || "photo"}-${activePhotoIdx + 1}.jpg`
    );
    setDownloading(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 rounded-[4px] bg-[var(--surface-elevated)]" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-80 rounded-[4px] bg-[var(--surface-elevated)]" />
          <div className="h-80 rounded-[4px] bg-[var(--surface-elevated)]" />
          <div className="h-80 rounded-[4px] bg-[var(--surface-elevated)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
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
            Setiap album tempat bisa menyimpan banyak foto sekaligus plus link
            Google Drive. Semua orang bisa melihat tampilan penuh dan mengunduh
            foto-fotonya.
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

      {/* Create New Multi-Photo Album Form */}
      {showAddForm && isMember && (
        <form
          onSubmit={handleAddEntry}
          noValidate
          className="luxe-card-gold p-6 sm:p-7 space-y-5"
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
                Unggah Foto (Bisa pilih banyak foto sekaligus)
              </label>
              <label className="mt-1.5 flex items-center justify-center gap-2 rounded-[3px] border border-dashed border-[var(--border-gold)] bg-[var(--canvas)] px-4 py-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                <Upload
                  className="h-4 w-4 text-[var(--accent)]"
                  strokeWidth={1.75}
                />
                <span>
                  {files.length > 0
                    ? `${files.length} foto dipilih — klik untuk tambah lagi`
                    : "Pilih 1 atau banyak foto dari perangkat"}
                </span>
                <input
                  type="file"
                  accept="image/*"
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

      {/* Full-Bleed Alternating Editorial Album Stories (No Boxes) */}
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
                {/* Photo Half */}
                <button
                  type="button"
                  onClick={() => openAlbumViewer(entry)}
                  className={`group relative block min-h-[280px] sm:min-h-[380px] lg:min-h-full overflow-hidden bg-[var(--surface-elevated)] cursor-pointer lg:col-span-7 ${
                    photoOnLeft ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <img
                    src={entry.image_url || entry.photos?.[0]}
                    alt={entry.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                  />
                </button>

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

                  <button
                    type="button"
                    onClick={() => openAlbumViewer(entry)}
                    className={`mt-2 block cursor-pointer ${
                      photoOnLeft ? "lg:text-right" : "text-left"
                    }`}
                  >
                    <h2 className="font-serif-display text-4xl sm:text-5xl leading-[1.06] text-[var(--ink)] hover:opacity-80 transition-opacity">
                      {entry.title}
                    </h2>
                  </button>

                  {entry.caption && (
                    <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                      {entry.caption}
                    </p>
                  )}

                  <p className="mt-4 text-xs text-[var(--ink-muted)] tabular-nums">
                    {photoCount} foto · Diunggah oleh{" "}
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
                    <button
                      type="button"
                      onClick={() => openAlbumViewer(entry)}
                      className="luxe-btn-primary text-xs py-2.5 px-5"
                    >
                      <Images className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Lihat &amp; Unduh ({photoCount})</span>
                    </button>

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
                      <button
                        type="button"
                        onClick={() => openAlbumViewer(entry, true)}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" strokeWidth={1.75} />
                        <span>Edit Album</span>
                      </button>
                      <HoldToConfirmButton
                        onConfirm={() => handleDeleteAlbum(entry.id)}
                        label="Hapus"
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

      {/* Full Album Display & Download Lightbox */}
      {activeAlbum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E1B]/75 px-3 py-4 sm:px-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setActiveAlbumId(null);
            setAddingMore(false);
          }}
        >
          <div
            className="luxe-card w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Main Photo Stage */}
            <div className="relative bg-[#1B1816]">
              <img
                src={currentPhotoUrl}
                alt={`${activeAlbum.title} — foto ${activePhotoIdx + 1}`}
                className="max-h-[58vh] w-full object-contain"
              />

              <button
                type="button"
                onClick={() => {
                  setActiveAlbumId(null);
                  setAddingMore(false);
                }}
                aria-label="Tutup tampilan album"
                className="absolute right-3 top-3 rounded-full bg-[#231E1B]/80 p-2 text-white hover:bg-[#231E1B] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>

              {activePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIdx(
                        (i) => (i - 1 + activePhotos.length) % activePhotos.length
                      )
                    }
                    aria-label="Foto sebelumnya"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-[#231E1B]/75 p-2 text-white hover:bg-[#231E1B] cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIdx((i) => (i + 1) % activePhotos.length)
                    }
                    aria-label="Foto berikutnya"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-[#231E1B]/75 p-2 text-white hover:bg-[#231E1B] cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Strip (if multiple photos) */}
            {activePhotos.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto border-b border-[var(--border)] bg-[var(--canvas)] px-5 py-3">
                {activePhotos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-[3px] border-2 transition-opacity cursor-pointer ${
                      idx === activePhotoIdx
                        ? "border-[var(--ink)] opacity-100"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={src}
                      alt={`Thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Metadata, Download, Drive Link & Add More Photos */}
            <div className="p-6 space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)] tabular-nums">
                    <span>
                      Foto {activePhotoIdx + 1} dari {activePhotos.length}
                    </span>
                    {activeAlbum.event_date && (
                      <span>· {formatDateShort(activeAlbum.event_date)}</span>
                    )}
                    {activeAlbum.location && <span>· {activeAlbum.location}</span>}
                  </div>
                  <h3 className="font-serif-display mt-1.5 text-3xl text-[var(--ink)]">
                    {activeAlbum.title}
                  </h3>
                  {activeAlbum.caption && (
                    <p className="mt-2 text-sm text-[var(--ink-muted)] leading-relaxed">
                      {activeAlbum.caption}
                    </p>
                  )}
                </div>

                {/* Action Buttons: Download (everyone) + Google Drive (everyone) + Add More (members) */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadCurrent}
                    disabled={downloading}
                    className="luxe-btn-primary text-xs py-2 px-4"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{downloading ? "Mengunduh..." : "Download Foto"}</span>
                  </button>

                  {activeAlbum.drive_url && (
                    <a
                      href={activeAlbum.drive_url}
                      target="_blank"
                      rel="noreferrer"
                      className="luxe-btn-ghost text-xs py-2 px-4"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                      <span>Buka Google Drive</span>
                      <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                    </a>
                  )}
                </div>
              </div>

              {/* Member & Admin Controls inside Lightbox */}
              {isMember && (
                <div className="border-t border-[var(--border)] pt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAlbum(false);
                          setAddingMore((v) => !v);
                        }}
                        className="luxe-btn-ghost text-xs py-1.5 px-3.5"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>
                          {addingMore
                            ? "Tutup Panel Tambah"
                            : "Tambah Foto / Link Drive"}
                        </span>
                      </button>

                      {(isAdmin || user?.id === activeAlbum.uploaded_by_id) && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              editingAlbum
                                ? setEditingAlbum(false)
                                : openAlbumEditor(activeAlbum)
                            }
                            className="luxe-btn-ghost text-xs py-1.5 px-3.5"
                          >
                            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>
                              {editingAlbum ? "Tutup Edit" : "Edit Album & Cover"}
                            </span>
                          </button>

                          {currentPhotoUrl !== activeAlbum.image_url ? (
                            <button
                              type="button"
                              onClick={handleSetCurrentAsCover}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
                            >
                              <Star className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                              <span>Jadikan Cover</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] px-3 py-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                              <Check className="h-3 w-3 text-[var(--accent)]" strokeWidth={2} />
                              <span>Cover Album</span>
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {(isAdmin || user?.id === activeAlbum.uploaded_by_id) &&
                      activePhotos.length > 1 && (
                        <HoldToConfirmButton
                          onConfirm={handleRemoveSinglePhoto}
                          label="Hapus Foto Ini"
                          confirmTitle={`Hapus foto ke-${activePhotoIdx + 1} dari album ini?`}
                          confirmDescription="Foto yang sedang ditampilkan akan dihapus dari album. Tahan tombol merah di bawah untuk mengonfirmasi."
                          className="py-1.5 px-3"
                        />
                      )}
                  </div>

                  {/* Edit Album & Cover Form */}
                  {editingAlbum && (
                    <form
                      onSubmit={handleSaveAlbumEdit}
                      noValidate
                      className="rounded-[4px] border border-[var(--border-gold)] bg-[var(--canvas)] p-5 space-y-4"
                    >
                      <h4 className="font-serif-display text-2xl text-[var(--ink)]">
                        Edit Detail &amp; Cover Album
                      </h4>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-[var(--ink-muted)]">
                            Judul Album
                          </label>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="luxe-input mt-1"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--ink-muted)]">
                            Tanggal Main
                          </label>
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="luxe-input mt-1"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--ink-muted)]">
                            Lokasi
                          </label>
                          <input
                            type="text"
                            value={editLocation}
                            onChange={(e) => setEditLocation(e.target.value)}
                            className="luxe-input mt-1"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--ink-muted)]">
                            Link Google Drive
                          </label>
                          <input
                            type="url"
                            value={editDriveUrl}
                            onChange={(e) => setEditDriveUrl(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            className="luxe-input mt-1"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[var(--ink-muted)]">
                            Cerita / Rekap Singkat
                          </label>
                          <textarea
                            rows={2}
                            value={editCaption}
                            onChange={(e) => setEditCaption(e.target.value)}
                            className="luxe-input mt-1"
                          />
                        </div>
                      </div>

                      {/* Cover Photo Picker */}
                      <div className="space-y-2.5 pt-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-medium text-[var(--ink-muted)]">
                            Pilih Cover Album (pilih dari foto album atau unggah baru)
                          </label>
                          <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                            <Upload className="h-3 w-3 text-[var(--accent)]" strokeWidth={1.75} />
                            <span>
                              {editCoverFile ? editCoverFile.name : "Unggah Cover Baru"}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0] ?? null;
                                setEditCoverFile(f);
                                setEditCoverPreview(f ? URL.createObjectURL(f) : null);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>

                        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                          {editCoverPreview && (
                            <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-[3px] border-2 border-[var(--ink)]">
                              <img
                                src={editCoverPreview}
                                alt="Cover baru"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          )}
                          {activePhotos.map((src, i) => {
                            const selected = !editCoverFile && editCoverUrl === src;
                            return (
                              <button
                                key={i}
                                type="button"
                                onClick={() => {
                                  setEditCoverFile(null);
                                  setEditCoverPreview(null);
                                  setEditCoverUrl(src);
                                }}
                                className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-[3px] border-2 transition-opacity cursor-pointer ${
                                  selected
                                    ? "border-[var(--ink)] opacity-100"
                                    : "border-transparent opacity-60 hover:opacity-100"
                                }`}
                              >
                                <img
                                  src={src}
                                  alt={`Pilih cover ${i + 1}`}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingAlbum(false)}
                          className="luxe-btn-ghost text-xs py-1.5 px-3.5"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={savingEdit}
                          className="luxe-btn-primary text-xs py-1.5 px-4"
                        >
                          {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                        </button>
                      </div>
                    </form>
                  )}

                  {addingMore && (
                    <form
                      onSubmit={handleAppendPhotos}
                      className="rounded-[4px] border border-[var(--border)] bg-[var(--canvas)] p-4 space-y-4"
                    >
                      <div>
                        <label className="block text-xs font-medium text-[var(--ink-muted)]">
                          Tambah Foto Baru (bisa pilih banyak)
                        </label>
                        <label className="mt-1.5 flex items-center justify-center gap-2 rounded-[3px] border border-dashed border-[var(--border-gold)] bg-[var(--surface)] px-3 py-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                          <Upload className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                          <span>
                            {moreFiles.length > 0
                              ? `${moreFiles.length} foto siap ditambahkan`
                              : "Pilih foto dari perangkat"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) =>
                              setMoreFiles(Array.from(e.target.files ?? []))
                            }
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[var(--ink-muted)]">
                          Link Google Drive (Opsional)
                        </label>
                        <input
                          type="url"
                          value={moreDriveUrl}
                          onChange={(e) => setMoreDriveUrl(e.target.value)}
                          placeholder="https://drive.google.com/drive/folders/..."
                          className="luxe-input mt-1.5"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAddingMore(false)}
                          className="luxe-btn-ghost text-xs py-1.5 px-3.5"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={savingMore}
                          className="luxe-btn-primary text-xs py-1.5 px-4"
                        >
                          {savingMore ? "Menyimpan..." : "Simpan ke Album"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
