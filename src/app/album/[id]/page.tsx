"use client";

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  FolderOpen,
  Link2,
  Loader2,
  MapPin,
  Play,
  Plus,
  Star,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  appendAlbumPhotos,
  deleteAlbumEntry,
  getAlbumEntryById,
  removePhotoFromAlbum,
  updateAlbumEntry,
} from "@/lib/data-service";
import { formatDateShort, isVideoUrl } from "@/lib/format";
import { AlbumEntry } from "@/lib/types";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

// Zoom density steps: smaller number = zoomed IN (bigger photos), larger = zoomed OUT (more photos)
const ZOOM_LEVELS = [1, 2, 4, 6, 8] as const;

async function downloadMedia(url: string, filename: string) {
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
    if (!res.ok) throw new Error("fetch failed");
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

export default function AlbumDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, isAdmin, isMember } = useAuth();

  const [loading, setLoading] = useState(true);
  const [album, setAlbum] = useState<AlbumEntry | null>(null);

  // Gallery zoom level index into ZOOM_LEVELS (default index 2 => 4 columns)
  const [zoomIdx, setZoomIdx] = useState<number>(2);
  const cols = ZOOM_LEVELS[zoomIdx];

  // Native non-passive pinch-to-zoom (mobile + MacBook trackpad) & Cmd+/Cmd- ref
  const galleryRef = useRef<HTMLElement | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchTriggeredRef = useRef(false);
  const lastWheelZoomRef = useRef<number>(0);

  // Uploading new photos/videos from first grid tile
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  // Inline Google Drive Link Editor (right below album heading)
  const [editingDrive, setEditingDrive] = useState(false);
  const [driveInput, setDriveInput] = useState("");
  const [savingDrive, setSavingDrive] = useState(false);

  // Edit Album Details & Cover Modal (accessible by ALL logged-in members)
  const [editingAlbum, setEditingAlbum] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editCoverUrl, setEditCoverUrl] = useState("");
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);
  const [editCoverPreview, setEditCoverPreview] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Full-screen Lightbox for single photo/video + 60fps GPU swipe track (zero re-render on touchmove)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const slideTrackRef = useRef<HTMLDivElement | null>(null);
  const thumbStripRef = useRef<HTMLDivElement | null>(null);
  const thumbProgrammaticUntilRef = useRef<number>(0);
  const thumbScrollRafRef = useRef<number | null>(null);
  const thumbDraggingRef = useRef(false);
  const swipeStateRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    lastDx: number;
    lockedAxis: "x" | "y" | null;
    active: boolean;
  } | null>(null);
  const lastLightboxWheelRef = useRef<number>(0);

  const loadAlbum = useCallback(async () => {
    if (!params?.id) return;
    setLoading(true);
    try {
      const data = await getAlbumEntryById(params.id);
      setAlbum(data);
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  useEffect(() => {
    loadAlbum();
  }, [loadAlbum]);

  const photos = album?.photos?.length
    ? album.photos
    : album?.image_url
    ? [album.image_url]
    : [];

  const goPrevLightbox = useCallback(() => {
    if (photos.length <= 1) return;
    setLightboxIdx((i) =>
      i === null ? 0 : (i - 1 + photos.length) % photos.length
    );
  }, [photos.length]);

  const goNextLightbox = useCallback(() => {
    if (photos.length <= 1) return;
    setLightboxIdx((i) => (i === null ? 0 : (i + 1) % photos.length));
  }, [photos.length]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      else if (e.key === "ArrowRight") goNextLightbox();
      else if (e.key === "ArrowLeft") goPrevLightbox();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, goNextLightbox, goPrevLightbox]);

  // Auto-center active thumbnail in bottom filmstrip when lightboxIdx changes from swipe/click/open
  useEffect(() => {
    if (lightboxIdx === null || !thumbStripRef.current) return;
    if (thumbDraggingRef.current) return;
    const strip = thumbStripRef.current;
    const activeEl = strip.querySelector<HTMLElement>(
      `[data-thumb-idx="${lightboxIdx}"]`
    );
    if (activeEl) {
      thumbProgrammaticUntilRef.current = performance.now() + 420;
      const targetLeft =
        activeEl.offsetLeft - strip.clientWidth / 2 + activeEl.clientWidth / 2;
      strip.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: "smooth",
      });
    }
  }, [lightboxIdx]);

  const handleThumbStripScroll = useCallback(() => {
    if (performance.now() < thumbProgrammaticUntilRef.current) return;
    if (thumbScrollRafRef.current !== null) return;

    thumbScrollRafRef.current = requestAnimationFrame(() => {
      thumbScrollRafRef.current = null;
      const strip = thumbStripRef.current;
      if (!strip) return;

      const stripCenter = strip.scrollLeft + strip.clientWidth / 2;
      const buttons = strip.querySelectorAll<HTMLElement>("[data-thumb-idx]");
      let closestIdx: number | null = null;
      let minDist = Infinity;

      buttons.forEach((btn) => {
        const btnCenter = btn.offsetLeft + btn.clientWidth / 2;
        const dist = Math.abs(btnCenter - stripCenter);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = Number(btn.dataset.thumbIdx);
        }
      });

      if (closestIdx !== null && !Number.isNaN(closestIdx)) {
        setLightboxIdx((prev) => (prev === closestIdx ? prev : closestIdx));
      }
    });
  }, []);

  const animateGridSettle = useCallback((direction: "in" | "out") => {
    const el = galleryRef.current;
    if (!el) return;
    el.style.transition = "none";
    el.style.opacity = "0.78";
    el.style.transform = direction === "out" ? "scale(1.04)" : "scale(0.96)";
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!galleryRef.current) return;
        galleryRef.current.style.transition =
          "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out";
        galleryRef.current.style.opacity = "1";
        galleryRef.current.style.transform = "scale(1)";
      });
    });
  }, []);

  const zoomIn = useCallback(() => {
    setZoomIdx((i) => {
      const next = Math.max(0, i - 1);
      if (next !== i) animateGridSettle("in");
      return next;
    });
  }, [animateGridSettle]);

  const zoomOut = useCallback(() => {
    setZoomIdx((i) => {
      const next = Math.min(ZOOM_LEVELS.length - 1, i + 1);
      if (next !== i) animateGridSettle("out");
      return next;
    });
  }, [animateGridSettle]);

  // Intercept Cmd+/Cmd-/Cmd0 keyboard shortcuts to zoom gallery instead of browser page
  useEffect(() => {
    if (lightboxIdx !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomIn();
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        zoomOut();
      } else if (e.key === "0") {
        e.preventDefault();
        setZoomIdx(2); // Reset ke 4 kolom
      }
    };
    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, zoomIn, zoomOut]);

  // Native non-passive touch pinch (mobile) + trackpad pinch (ctrlKey wheel) on gallery
  useEffect(() => {
    const el = galleryRef.current;
    if (!el || lightboxIdx !== null) return;

    const onTouchStart = (e: globalThis.TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.hypot(dx, dy);
        pinchTriggeredRef.current = false;
        el.style.transition = "none";
        el.style.willChange = "transform";
      }
    };

    const onTouchMove = (e: globalThis.TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const currentDist = Math.hypot(dx, dy);
        const ratio = currentDist / pinchStartDistRef.current;

        // Live 60fps GPU scale feedback directly on DOM (zero React re-render)
        const clampedScale = Math.max(0.84, Math.min(1.18, ratio));
        el.style.transform = `scale(${clampedScale})`;

        if (!pinchTriggeredRef.current) {
          if (ratio > 1.16) {
            pinchTriggeredRef.current = true;
            zoomIn();
          } else if (ratio < 0.85) {
            pinchTriggeredRef.current = true;
            zoomOut();
          }
        }
      }
    };

    const onTouchEnd = () => {
      if (pinchStartDistRef.current !== null && !pinchTriggeredRef.current) {
        el.style.transition = "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "scale(1)";
      }
      el.style.willChange = "auto";
      pinchStartDistRef.current = null;
      pinchTriggeredRef.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      // MacBook trackpad pinch fires wheel with ctrlKey=true
      if (!e.ctrlKey) return;
      e.preventDefault();
      const now = Date.now();
      if (now - lastWheelZoomRef.current < 260) return;
      if (e.deltaY < -2) {
        lastWheelZoomRef.current = now;
        zoomIn();
      } else if (e.deltaY > 2) {
        lastWheelZoomRef.current = now;
        zoomOut();
      }
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", preventGesture, { passive: false });
    el.addEventListener("gesturechange", preventGesture, { passive: false });

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", preventGesture);
      el.removeEventListener("gesturechange", preventGesture);
    };
  }, [lightboxIdx, zoomIn, zoomOut, loading]);

  const handleUploadMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!album || picked.length === 0) return;

    setUploadingMedia(true);
    setUploadNotice(null);
    try {
      const updated = await appendAlbumPhotos(album.id, picked, []);
      setAlbum(updated);
      setUploadNotice(`${picked.length} file berhasil ditambahkan ke album.`);
      window.setTimeout(() => setUploadNotice(null), 3000);
    } catch (err) {
      setUploadNotice(
        err instanceof Error ? err.message : "Gagal mengunggah foto/video."
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveDriveLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!album) return;
    setSavingDrive(true);
    try {
      const updated = await updateAlbumEntry(album.id, {
        drive_url: driveInput.trim() || null,
      });
      setAlbum(updated);
      setEditingDrive(false);
    } finally {
      setSavingDrive(false);
    }
  };

  const openAlbumEditor = () => {
    if (!album) return;
    setEditTitle(album.title);
    setEditDate(album.event_date ?? "");
    setEditLocation(album.location ?? "");
    setEditCaption(album.caption ?? "");
    setEditCoverUrl(album.image_url);
    setEditCoverFile(null);
    setEditCoverPreview(null);
    setEditingAlbum(true);
  };

  const handleSaveAlbumEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!album || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const updated = await updateAlbumEntry(
        album.id,
        {
          title: editTitle.trim(),
          event_date: editDate || null,
          location: editLocation.trim() || null,
          caption: editCaption.trim() || null,
          image_url: editCoverFile ? undefined : editCoverUrl,
        },
        editCoverFile
      );
      setAlbum(updated);
      setEditingAlbum(false);
      setEditCoverFile(null);
      setEditCoverPreview(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSetAsCover = async (mediaUrl: string) => {
    if (!album || !isMember || isVideoUrl(mediaUrl)) return;
    const updated = await updateAlbumEntry(album.id, {
      image_url: mediaUrl,
    });
    setAlbum(updated);
  };

  const handleRemoveMedia = async (idx: number) => {
    if (!album || photos.length <= 1) return;
    const updated = await removePhotoFromAlbum(album.id, idx);
    setAlbum(updated);
    setLightboxIdx((prev) =>
      prev === null ? null : Math.max(0, Math.min(prev, updated.photos.length - 1))
    );
  };

  const handleDeleteAlbum = async () => {
    if (!album) return;
    await deleteAlbumEntry(album.id);
    router.push("/album");
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-36 rounded-[3px] bg-[var(--surface-elevated)]" />
        <div className="h-12 w-72 rounded-[3px] bg-[var(--surface-elevated)]" />
        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square bg-[var(--surface-elevated)]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="py-16 text-center space-y-4">
        <h1 className="font-serif-display text-3xl text-[var(--ink)]">
          Album tidak ditemukan
        </h1>
        <Link href="/album" className="luxe-btn-ghost text-xs">
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Kembali ke Daftar Album</span>
        </Link>
      </div>
    );
  }

  const canDeleteAlbum = isAdmin || (user && album.uploaded_by_id === user.id);
  const gridGapClass =
    cols >= 6
      ? "gap-1"
      : cols === 4
      ? "gap-1.5 sm:gap-2"
      : cols === 2
      ? "gap-3 sm:gap-4"
      : "gap-6";

  const activeLightboxUrl =
    lightboxIdx !== null ? photos[lightboxIdx] ?? null : null;

  return (
    <div className="space-y-8">
      {/* Top Back Link & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/album"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Semua Album</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {isMember && (
            <button
              type="button"
              onClick={openAlbumEditor}
              className="luxe-btn-ghost py-1.5 px-3.5 text-xs"
            >
              <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Edit Album &amp; Cover</span>
            </button>
          )}
          {canDeleteAlbum && (
            <HoldToConfirmButton
              onConfirm={handleDeleteAlbum}
              label="Hapus Album"
              confirmTitle={`Hapus album "${album.title}"?`}
              confirmDescription="Seluruh foto dan video di dalam album ini akan dihapus permanen. Tahan tombol merah di bawah untuk mengonfirmasi."
              className="py-1.5 px-3"
            />
          )}
        </div>
      </div>

      {/* Album Heading + Google Drive Link right below heading */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
          {album.event_date && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <CalendarDays className="h-3 w-3" strokeWidth={1.75} />
              {formatDateShort(album.event_date)}
            </span>
          )}
          {album.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" strokeWidth={1.75} />
              {album.location}
            </span>
          )}
          <span className="tabular-nums text-[var(--ink-muted)]">
            {photos.length} item · Oleh {album.uploaded_by_name}
          </span>
        </div>

        <h1 className="font-serif-display text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
          {album.title}
        </h1>

        {album.caption && (
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)]">
            {album.caption}
          </p>
        )}

        {/* Google Drive Link Row — directly below Album Heading */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {album.drive_url && (
            <a
              href={album.drive_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
            >
              <FolderOpen
                className="h-3.5 w-3.5 text-[var(--accent)]"
                strokeWidth={1.75}
              />
              <span>Buka Google Drive</span>
              <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
            </a>
          )}

          {isMember && !editingDrive && (
            <button
              type="button"
              onClick={() => {
                setDriveInput(album.drive_url ?? "");
                setEditingDrive(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>
                {album.drive_url ? "Ubah Link Drive" : "Tambah Link Google Drive"}
              </span>
            </button>
          )}
        </div>

        {/* Inline Drive Link Form */}
        {editingDrive && isMember && (
          <form
            onSubmit={handleSaveDriveLink}
            className="flex flex-col gap-2 sm:flex-row sm:items-center max-w-xl pt-1"
          >
            <input
              type="url"
              value={driveInput}
              onChange={(e) => setDriveInput(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="luxe-input flex-1"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingDrive}
                className="luxe-btn-primary py-2 px-4 text-xs"
              >
                {savingDrive ? "Menyimpan..." : "Simpan"}
              </button>
              <button
                type="button"
                onClick={() => setEditingDrive(false)}
                className="luxe-btn-ghost py-2 px-3.5 text-xs"
              >
                Batal
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Edit Album & Cover Panel (All Members) */}
      {editingAlbum && isMember && (
        <form
          onSubmit={handleSaveAlbumEdit}
          noValidate
          className="bg-[var(--surface)] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--ink)]">
              Edit Detail &amp; Cover Album
            </h2>
            <button
              type="button"
              onClick={() => setEditingAlbum(false)}
              className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Nama Album
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="luxe-input mt-1.5"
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
                className="luxe-input mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Lokasi
              </label>
              <input
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="luxe-input mt-1.5"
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
                className="luxe-input mt-1.5"
              />
            </div>
          </div>

          {/* Cover Selector (Available for all members) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[var(--ink-muted)]">
                Cover Album (pilih dari foto di album atau unggah baru)
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--canvas)] px-3 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
                <span>{editCoverFile ? editCoverFile.name : "Unggah Cover Baru"}</span>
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

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {editCoverPreview && (
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[3px] border-2 border-[var(--ink)]">
                  <img
                    src={editCoverPreview}
                    alt="Cover baru"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              {photos
                .filter((src) => !isVideoUrl(src))
                .map((src, i) => {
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
                      className={`h-16 w-16 shrink-0 overflow-hidden rounded-[3px] border-2 transition-opacity cursor-pointer ${
                        selected
                          ? "border-[var(--ink)] opacity-100"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={src}
                        alt={`Cover ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingAlbum(false)}
              className="luxe-btn-ghost py-2 px-4 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="luxe-btn-primary py-2 px-5 text-xs"
            >
              {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      )}

      {/* iPhone Photos Style Zoom Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <p className="text-xs text-[var(--ink-muted)]">
          {uploadNotice ? (
            <span className="font-medium text-[#1D5C36]">{uploadNotice}</span>
          ) : (
            <span>
              Cubitan 2 jari di HP atau gunakan tombol zoom untuk atur ukuran galeri
            </span>
          )}
        </p>

        <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoomIdx === ZOOM_LEVELS.length - 1}
            aria-label="Zoom out tampilkan lebih banyak foto"
            title="Zoom Out (lebih banyak foto)"
            className="rounded-full p-1.5 text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)] disabled:opacity-35 cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>

          <span className="min-w-[68px] text-center text-[11px] font-medium text-[var(--ink)] tabular-nums">
            {cols} kolom
          </span>

          <button
            type="button"
            onClick={zoomIn}
            disabled={zoomIdx === 0}
            aria-label="Zoom in perbesar foto"
            title="Zoom In (foto lebih besar)"
            className="rounded-full p-1.5 text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)] disabled:opacity-35 cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* iPhone Photos Gallery Grid (GPU 60fps Pinch-to-Zoom + Trackpad Pinch + Cmd+/-) */}
      <section
        ref={galleryRef}
        className={`grid ${gridGapClass} touch-pan-y origin-top`}
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        }}
      >
        {/* First Tile (Kiri Atas Paling Awal): Add Photo / Video button for Members */}
        {isMember && (
          <label
            className={`group flex flex-col items-center justify-center gap-1.5 border border-dashed border-[var(--border-gold)] bg-[var(--surface)]/75 text-center transition-colors hover:bg-[var(--surface-elevated)] cursor-pointer ${
              cols === 1 ? "min-h-[140px] py-8" : "aspect-square p-2"
            }`}
          >
            {uploadingMedia ? (
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
            ) : (
              <Plus
                className={`${
                  cols >= 6 ? "h-4 w-4" : "h-6 w-6"
                } text-[var(--accent)] transition-transform group-hover:scale-110`}
                strokeWidth={1.75}
              />
            )}
            {cols <= 4 && (
              <span className="text-[11px] font-medium text-[var(--ink)] leading-tight">
                {uploadingMedia ? "Mengunggah..." : "Tambah Foto / Video"}
              </span>
            )}
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              disabled={uploadingMedia}
              onChange={handleUploadMedia}
              className="hidden"
            />
          </label>
        )}

        {/* Photos & Videos */}
        {photos.map((src, idx) => {
          const isVid = isVideoUrl(src);
          const isCover = src === album.image_url;

          return (
            <button
              key={`${idx}-${src.slice(-16)}`}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className={`group relative overflow-hidden bg-[var(--surface-elevated)] cursor-pointer ${
                cols === 1 ? "w-full" : "aspect-square w-full"
              }`}
            >
              {isVid ? (
                <div className="relative h-full w-full bg-[#1B1816]">
                  <video
                    src={src}
                    muted
                    playsInline
                    preload="metadata"
                    className={`${
                      cols === 1 ? "max-h-[75vh] w-full object-contain" : "h-full w-full object-cover"
                    }`}
                  />
                  <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#1B1816]/75 text-white">
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </span>
                </div>
              ) : (
                <img
                  src={src}
                  alt={`${album.title} ${idx + 1}`}
                  loading="lazy"
                  className={
                    cols === 1
                      ? "max-h-[80vh] w-full object-contain bg-[var(--surface)]"
                      : "h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  }
                />
              )}

              {isCover && cols <= 4 && (
                <span
                  title="Cover Album"
                  className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#231E1B]/75 px-2 py-0.5 text-[10px] font-medium text-white"
                >
                  <Star className="h-2.5 w-2.5 fill-current" />
                  {cols <= 2 && <span>Cover</span>}
                </span>
              )}
            </button>
          );
        })}
      </section>

      {/* Full-Screen Media Lightbox */}
      {lightboxIdx !== null && activeLightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#1B1816]/95 text-white"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIdx(null)}
        >
          {/* Lightbox Top Bar — Judul Album + Tanggal + Counter (Apple Photos Style) */}
          <div
            className="flex min-h-[60px] shrink-0 items-center justify-between gap-3 px-4 py-2 sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-9 shrink-0" />
            <div className="min-w-0 text-center">
              <p className="truncate text-sm font-medium text-white">
                {album.title}
              </p>
              <p className="mt-0.5 text-[11px] text-white/65 tabular-nums">
                {album.event_date ? `${formatDateShort(album.event_date)} · ` : ""}
                {lightboxIdx + 1} / {photos.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Tutup tampilan penuh"
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Media Stage — 60fps 3-Slide GPU Swipe Track (Zero React re-render while swiping) */}
          <div
            className={`relative flex flex-1 items-center overflow-hidden select-none touch-pan-y ${
              photos.length > 1 ? "justify-start" : "justify-center"
            }`}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              if (e.touches.length !== 1 || photos.length <= 1) return;
              const track = slideTrackRef.current;
              if (track) track.style.transition = "none";
              swipeStateRef.current = {
                startX: e.touches[0].clientX,
                startY: e.touches[0].clientY,
                startTime: performance.now(),
                lastDx: 0,
                lockedAxis: null,
                active: true,
              };
            }}
            onTouchMove={(e) => {
              const st = swipeStateRef.current;
              const track = slideTrackRef.current;
              if (!st || !st.active || !track || e.touches.length !== 1) return;
              const dx = e.touches[0].clientX - st.startX;
              const dy = e.touches[0].clientY - st.startY;
              if (!st.lockedAxis) {
                if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
                  st.lockedAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
                }
              }
              if (st.lockedAxis === "x") {
                st.lastDx = dx;
                track.style.transform = `translate3d(calc(-33.3333% + ${dx}px), 0, 0)`;
              }
            }}
            onTouchEnd={() => {
              const st = swipeStateRef.current;
              const track = slideTrackRef.current;
              swipeStateRef.current = null;
              if (!st || !track) return;

              const elapsed = Math.max(1, performance.now() - st.startTime);
              const velocity = st.lastDx / elapsed; // px/ms
              const goNext = st.lastDx < -50 || velocity < -0.35;
              const goPrev = st.lastDx > 50 || velocity > 0.35;

              track.style.transition =
                "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";

              if (goNext) {
                track.style.transform = "translate3d(-66.6667%, 0, 0)";
                window.setTimeout(() => {
                  if (slideTrackRef.current) {
                    slideTrackRef.current.style.transition = "none";
                    slideTrackRef.current.style.transform =
                      "translate3d(-33.3333%, 0, 0)";
                  }
                  goNextLightbox();
                }, 220);
              } else if (goPrev) {
                track.style.transform = "translate3d(0%, 0, 0)";
                window.setTimeout(() => {
                  if (slideTrackRef.current) {
                    slideTrackRef.current.style.transition = "none";
                    slideTrackRef.current.style.transform =
                      "translate3d(-33.3333%, 0, 0)";
                  }
                  goPrevLightbox();
                }, 220);
              } else {
                track.style.transform = "translate3d(-33.3333%, 0, 0)";
              }
            }}
            onMouseDown={(e) => {
              if (photos.length <= 1) return;
              const track = slideTrackRef.current;
              if (track) track.style.transition = "none";
              swipeStateRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                startTime: performance.now(),
                lastDx: 0,
                lockedAxis: "x",
                active: true,
              };
            }}
            onMouseMove={(e) => {
              const st = swipeStateRef.current;
              const track = slideTrackRef.current;
              if (!st || !st.active || !track) return;
              const dx = e.clientX - st.startX;
              st.lastDx = dx;
              track.style.transform = `translate3d(calc(-33.3333% + ${dx}px), 0, 0)`;
            }}
            onMouseUp={() => {
              const st = swipeStateRef.current;
              const track = slideTrackRef.current;
              swipeStateRef.current = null;
              if (!st || !track) return;
              track.style.transition =
                "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)";
              if (st.lastDx < -55) {
                track.style.transform = "translate3d(-66.6667%, 0, 0)";
                window.setTimeout(() => {
                  if (slideTrackRef.current) {
                    slideTrackRef.current.style.transition = "none";
                    slideTrackRef.current.style.transform =
                      "translate3d(-33.3333%, 0, 0)";
                  }
                  goNextLightbox();
                }, 200);
              } else if (st.lastDx > 55) {
                track.style.transform = "translate3d(0%, 0, 0)";
                window.setTimeout(() => {
                  if (slideTrackRef.current) {
                    slideTrackRef.current.style.transition = "none";
                    slideTrackRef.current.style.transform =
                      "translate3d(-33.3333%, 0, 0)";
                  }
                  goPrevLightbox();
                }, 200);
              } else {
                track.style.transform = "translate3d(-33.3333%, 0, 0)";
              }
            }}
            onMouseLeave={() => {
              if (swipeStateRef.current && slideTrackRef.current) {
                swipeStateRef.current = null;
                slideTrackRef.current.style.transition =
                  "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)";
                slideTrackRef.current.style.transform =
                  "translate3d(-33.3333%, 0, 0)";
              }
            }}
            onWheel={(e) => {
              if (photos.length <= 1) return;
              if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 28) {
                const now = Date.now();
                if (now - lastLightboxWheelRef.current < 320) return;
                lastLightboxWheelRef.current = now;
                if (e.deltaX > 0) goNextLightbox();
                else goPrevLightbox();
              }
            }}
          >
            {(() => {
              const prevUrl =
                photos[(lightboxIdx - 1 + photos.length) % photos.length];
              const nextUrl = photos[(lightboxIdx + 1) % photos.length];

              const renderSlide = (url: string, isCurrent: boolean, key: string) => (
                <div
                  key={key}
                  className="flex h-full w-1/3 shrink-0 items-center justify-center px-4"
                >
                  {isVideoUrl(url) ? (
                    <video
                      src={url}
                      controls={isCurrent}
                      autoPlay={isCurrent}
                      muted={!isCurrent}
                      playsInline
                      className="max-h-[75vh] max-w-full rounded-[4px]"
                    />
                  ) : (
                    <img
                      src={url}
                      alt={album.title}
                      draggable={false}
                      className="max-h-[75vh] max-w-full object-contain pointer-events-none"
                    />
                  )}
                </div>
              );

              if (photos.length <= 1) {
                return (
                  <div className="flex h-full w-full items-center justify-center px-4">
                    {isVideoUrl(activeLightboxUrl) ? (
                      <video
                        src={activeLightboxUrl}
                        controls
                        autoPlay
                        playsInline
                        className="max-h-[75vh] max-w-full rounded-[4px]"
                      />
                    ) : (
                      <img
                        src={activeLightboxUrl}
                        alt={album.title}
                        draggable={false}
                        className="max-h-[75vh] max-w-full object-contain"
                      />
                    )}
                  </div>
                );
              }

              return (
                <div
                  ref={slideTrackRef}
                  className="flex h-full w-[300%] shrink-0 items-center will-change-transform"
                  style={{ transform: "translate3d(-33.3333%, 0, 0)" }}
                >
                  {renderSlide(prevUrl, false, `prev-${lightboxIdx}`)}
                  {renderSlide(activeLightboxUrl, true, `curr-${lightboxIdx}`)}
                  {renderSlide(nextUrl, false, `next-${lightboxIdx}`)}
                </div>
              );
            })()}

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrevLightbox}
                  aria-label="Sebelumnya"
                  className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={goNextLightbox}
                  aria-label="Berikutnya"
                  className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </>
            )}
          </div>

          {/* iPhone Photos Bottom Thumbnail Scrubber Strip — Foto di Tengah Otomatis Tampil */}
          {photos.length > 1 && (
            <div
              className="relative shrink-0 pt-2 pb-1"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Subtle center tick indicator */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-auto mb-1 h-1 w-5 rounded-full bg-white/40"
              />
              <div
                ref={thumbStripRef}
                onScroll={handleThumbStripScroll}
                onTouchStart={() => {
                  thumbDraggingRef.current = true;
                  thumbProgrammaticUntilRef.current = 0;
                }}
                onTouchEnd={() => {
                  window.setTimeout(() => {
                    thumbDraggingRef.current = false;
                  }, 150);
                }}
                onWheel={() => {
                  thumbProgrammaticUntilRef.current = 0;
                }}
                className="no-scrollbar relative mx-auto flex max-w-2xl items-center gap-1.5 overflow-x-auto px-[calc(50%-24px)] py-1"
              >
                {photos.map((src, idx) => {
                  const isActive = idx === lightboxIdx;
                  const isVid = isVideoUrl(src);
                  return (
                    <button
                      key={`thumb-${idx}`}
                      type="button"
                      data-thumb-idx={idx}
                      onClick={() => {
                        thumbDraggingRef.current = false;
                        setLightboxIdx(idx);
                      }}
                      aria-label={`Lihat item ${idx + 1}`}
                      className={`relative shrink-0 overflow-hidden rounded-[3px] transition-[width,margin,opacity] duration-150 cursor-pointer ${
                        isActive
                          ? "mx-1.5 h-12 w-12 ring-2 ring-white opacity-100"
                          : "h-10 w-7 opacity-55 hover:opacity-90"
                      }`}
                    >
                      {isVid ? (
                        <video
                          src={src}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover pointer-events-none"
                        />
                      ) : (
                        <img
                          src={src}
                          alt={`Preview ${idx + 1}`}
                          loading="lazy"
                          draggable={false}
                          className="h-full w-full object-cover pointer-events-none"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lightbox Action Footer */}
          <div
            className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={downloading}
              onClick={async () => {
                setDownloading(true);
                const ext = isVideoUrl(activeLightboxUrl) ? "mp4" : "jpg";
                await downloadMedia(
                  activeLightboxUrl,
                  `billionaire-girls-${lightboxIdx + 1}.${ext}`
                );
                setDownloading(false);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#231E1B] hover:bg-white/90 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{downloading ? "Mengunduh..." : "Download"}</span>
            </button>

            {/* Jadikan Cover — Available for ALL logged-in members */}
            {isMember && !isVideoUrl(activeLightboxUrl) && (
              activeLightboxUrl === album.image_url ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-xs font-medium text-white/90">
                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>Cover Album</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetAsCover(activeLightboxUrl)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                >
                  <Star className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Jadikan Cover</span>
                </button>
              )
            )}

            {canDeleteAlbum && photos.length > 1 && (
              <HoldToConfirmButton
                onConfirm={() => handleRemoveMedia(lightboxIdx)}
                label="Hapus Item"
                confirmTitle={`Hapus item ke-${lightboxIdx + 1} dari album ini?`}
                confirmDescription="Foto atau video ini akan dihapus permanen dari album. Tahan tombol merah di bawah untuk mengonfirmasi."
                className="border-white/30 text-white hover:bg-white/15 py-2 px-4"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
