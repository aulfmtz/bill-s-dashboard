"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  addWishlistPlace,
  deleteHangout,
  deleteWishlistPlace,
  getAvailabilityVotes,
  getGroupPhotoUrl,
  getHangouts,
  getMembers,
  getNextTripPhotoUrl,
  getSavingsPayments,
  getSavingsPeriods,
  getWishlistPlaces,
  saveHangout,
  setAllHangoutsActive,
  toggleWishlistVisited,
  uploadGroupPhoto,
  uploadNextTripPhoto,
} from "@/lib/data-service";
import {
  computeTopDates,
  formatDateLong,
  formatDateShort,
  formatRupiah,
  getInitials,
} from "@/lib/format";
import {
  AvailabilityVote,
  Hangout,
  ItineraryItem,
  Member,
  SavingsPayment,
  SavingsPeriod,
  WishlistPlace,
} from "@/lib/types";
import { CopyButton } from "@/components/ui/CopyButton";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

const WISHLIST_CATEGORIES = [
  "Spiritual Trip",
  "International Trip",
  "Cafe",
  "Dining",
  "Staycation",
  "Activity",
  "Shopping",
  "Lainnya",
];

const DEFAULT_GROUP_PHOTO =
  "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1400&q=85";
const NEXT_TRIP_PHOTO =
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85";

export default function DashboardPage() {
  const { user, isAdmin, isMember } = useAuth();
  const [loading, setLoading] = useState(true);
  const [hangouts, setHangouts] = useState<Hangout[]>([]);
  const [selectedHangoutId, setSelectedHangoutId] = useState<string>("");
  const [wishlist, setWishlist] = useState<WishlistPlace[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [votes, setVotes] = useState<AvailabilityVote[]>([]);
  const [latestPeriod, setLatestPeriod] = useState<SavingsPeriod | null>(null);
  const [periodPayments, setPeriodPayments] = useState<SavingsPayment[]>([]);
  const [groupPhoto, setGroupPhoto] = useState<string>(DEFAULT_GROUP_PHOTO);
  const [uploadingGroupPhoto, setUploadingGroupPhoto] = useState(false);
  const [nextTripPhoto, setNextTripPhoto] = useState<string>(NEXT_TRIP_PHOTO);
  const [uploadingNextTripPhoto, setUploadingNextTripPhoto] = useState(false);

  // Auto-scrolling + user-scrollable Member Marquee
  const marqueeRef = useRef<HTMLDivElement | null>(null);
  const marqueePauseUntilRef = useRef<number>(0);
  const marqueeDraggingRef = useRef<{ startX: number; startScroll: number; moved: boolean } | null>(null);

  // Admin Hangout Editor State
  const [editingHangout, setEditingHangout] = useState(false);
  const [editingHangoutId, setEditingHangoutId] = useState<string | undefined>(
    undefined
  );
  const [formTitle, setFormTitle] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formTime, setFormTime] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formMapsUrl, setFormMapsUrl] = useState("");
  const [formDresscode, setFormDresscode] = useState("");
  const [formPalette, setFormPalette] = useState("#FAF8F4, #EAD5D8, #C5A880, #6E2335");
  const [formNotes, setFormNotes] = useState("");
  const [formItinerary, setFormItinerary] = useState<ItineraryItem[]>([]);
  const [savingHangout, setSavingHangout] = useState(false);

  // Add Wishlist State
  const [addingWishlist, setAddingWishlist] = useState(false);
  const [wlName, setWlName] = useState("");
  const [wlCategory, setWlCategory] = useState("International Trip");
  const [wlLocation, setWlLocation] = useState("");
  const [wlBudget, setWlBudget] = useState("");
  const [wlNotes, setWlNotes] = useState("");
  const [wlError, setWlError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hList, w, m, v, periods, heroUrl, nextUrl] = await Promise.all([
        getHangouts(),
        getWishlistPlaces(),
        getMembers(),
        getAvailabilityVotes(),
        getSavingsPeriods(),
        getGroupPhotoUrl(DEFAULT_GROUP_PHOTO),
        getNextTripPhotoUrl(NEXT_TRIP_PHOTO),
      ]);
      setGroupPhoto(heroUrl);
      setNextTripPhoto(nextUrl);
      setHangouts(hList);
      const firstActive = hList.find((h) => h.is_active) ?? hList[0];
      if (firstActive) {
        setSelectedHangoutId((prev) =>
          hList.some((x) => x.id === prev) ? prev : firstActive.id
        );
      }
      setWishlist(w);
      setMembers(m);
      setVotes(v);
      const currentPeriod = periods[0] ?? null;
      setLatestPeriod(currentPeriod);
      if (currentPeriod) {
        const pays = await getSavingsPayments(currentPeriod.id);
        setPeriodPayments(pays);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGroupPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingGroupPhoto(true);
    try {
      const savedUrl = await uploadGroupPhoto(file);
      setGroupPhoto(savedUrl);
    } finally {
      setUploadingGroupPhoto(false);
      e.target.value = "";
    }
  };

  const handleNextTripPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingNextTripPhoto(true);
    try {
      const savedUrl = await uploadNextTripPhoto(file);
      setNextTripPhoto(savedUrl);
    } finally {
      setUploadingNextTripPhoto(false);
      e.target.value = "";
    }
  };

  const activeHangouts = useMemo(
    () => hangouts.filter((h) => h.is_active),
    [hangouts]
  );

  const currentHangout = useMemo(
    () =>
      activeHangouts.find((h) => h.id === selectedHangoutId) ??
      activeHangouts[0] ??
      null,
    [activeHangouts, selectedHangoutId]
  );

  const openHangoutEditor = (target?: Hangout | null) => {
    setEditingHangoutId(target?.id);
    setFormTitle(target?.title ?? "");
    setFormDate(target?.event_date ?? "2026-12-27");
    setFormTime(target?.event_time ?? "09.00 AM WIB");
    setFormLocation(target?.location ?? "");
    setFormMapsUrl(target?.maps_url ?? "");
    setFormDresscode(target?.dresscode ?? "");
    setFormPalette(
      target?.dresscode_palette?.join(", ") || "#FAF8F4, #EAD5D8, #C5A880, #6E2335"
    );
    setFormNotes(target?.notes ?? "");
    setFormItinerary(
      target?.itinerary?.length
        ? target.itinerary
        : [{ time: "09.00", activity: "Kumpul & Brunch", note: "" }]
    );
    setEditingHangout(true);
  };

  const handleSaveHangout = async (e: FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formLocation.trim() || !formDate) return;
    setSavingHangout(true);
    try {
      const palette = formPalette
        .split(",")
        .map((c) => c.trim())
        .filter((c) => /^#[0-9a-fA-F]{3,8}$/.test(c));

      const cleanItinerary = formItinerary.filter(
        (item) => item.time.trim() || item.activity.trim()
      );

      const saved = await saveHangout({
        id: editingHangoutId,
        title: formTitle.trim(),
        event_date: formDate,
        event_time: formTime.trim(),
        location: formLocation.trim(),
        maps_url: formMapsUrl.trim() || undefined,
        dresscode: formDresscode.trim(),
        dresscode_palette: palette.length
          ? palette
          : ["#FAF8F4", "#C5A880", "#231E1B"],
        itinerary: cleanItinerary,
        notes: formNotes.trim() || undefined,
        is_active: true,
      });

      setHangouts((prev) => {
        const exists = prev.some((h) => h.id === saved.id);
        const next = exists
          ? prev.map((h) => (h.id === saved.id ? saved : h))
          : [...prev, saved];
        return next.sort((a, b) => a.event_date.localeCompare(b.event_date));
      });
      setSelectedHangoutId(saved.id);
      setEditingHangout(false);
    } finally {
      setSavingHangout(false);
    }
  };

  const handleToggleHangoutsMode = async () => {
    const nextActive = activeHangouts.length === 0;
    const updated = await setAllHangoutsActive(nextActive);
    setHangouts(updated);
    if (nextActive && updated[0]) {
      setSelectedHangoutId(updated[0].id);
    }
  };

  const handleDeleteHangout = async (id: string) => {
    await deleteHangout(id);
    setHangouts((prev) => {
      const next = prev.filter((h) => h.id !== id);
      if (selectedHangoutId === id && next[0]) {
        setSelectedHangoutId(next[0].id);
      }
      return next;
    });
  };

  const handleAddWishlist = async (e: FormEvent) => {
    e.preventDefault();
    setWlError(null);
    if (!wlName.trim() || !wlLocation.trim()) {
      setWlError("Nama tempat dan lokasi wajib diisi.");
      return;
    }
    const created = await addWishlistPlace({
      name: wlName.trim(),
      category: wlCategory,
      location: wlLocation.trim(),
      estimated_budget: wlBudget.trim() || "Menyesuaikan",
      notes: wlNotes.trim() || undefined,
      suggested_by: user?.name ?? "Member",
    });
    setWishlist((prev) => [created, ...prev]);
    setWlName("");
    setWlLocation("");
    setWlBudget("");
    setWlNotes("");
    setAddingWishlist(false);
  };

  const handleToggleVisited = async (item: WishlistPlace) => {
    await toggleWishlistVisited(item.id, !item.visited);
    setWishlist((prev) =>
      prev.map((w) => (w.id === item.id ? { ...w, visited: !w.visited } : w))
    );
  };

  const handleDeleteWishlist = async (id: string) => {
    await deleteWishlistPlace(id);
    setWishlist((prev) => prev.filter((w) => w.id !== id));
  };

  const topDate = useMemo(
    () => computeTopDates(votes, members)[0] ?? null,
    [votes, members]
  );

  const regularMembers = useMemo(
    () => members.filter((m) => m.role === "member"),
    [members]
  );

  // Delta-time smooth auto-scroll (consistent on 60Hz & 120Hz displays) + native manual scroll/drag
  useEffect(() => {
    if (loading || regularMembers.length === 0) return;
    const el = marqueeRef.current;
    if (!el) return;

    let rafId = 0;
    let lastTime = performance.now();
    let floatScroll = el.scrollLeft;
    const SPEED_PX_PER_SEC = 58;

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastTime) / 1000;
      lastTime = now;

      const isPaused =
        Boolean(marqueeDraggingRef.current) ||
        now < marqueePauseUntilRef.current;

      if (isPaused) {
        floatScroll = el.scrollLeft;
      } else {
        floatScroll += SPEED_PX_PER_SEC * dt;
        const half = el.scrollWidth / 2;
        if (half > 0 && floatScroll >= half) {
          floatScroll -= half;
        }
        el.scrollLeft = floatScroll;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [loading, regularMembers.length]);

  const savingsSummary = useMemo(() => {
    if (!latestPeriod) return null;
    const totalTarget = regularMembers.length * latestPeriod.target_amount;
    const totalPaid = periodPayments.reduce((sum, p) => sum + p.paid_amount, 0);
    const paidCount = regularMembers.filter((m) => {
      const p = periodPayments.find((pay) => pay.member_id === m.id);
      return p && p.paid_amount >= latestPeriod.target_amount;
    }).length;
    return { totalTarget, totalPaid, paidCount };
  }, [latestPeriod, periodPayments, regularMembers]);

  const itineraryCopyText = useMemo(() => {
    if (!currentHangout) return "";
    const lines = [
      `Billionaire Girls — ${currentHangout.title}`,
      `Tanggal: ${formatDateLong(currentHangout.event_date)} (${currentHangout.event_time})`,
      `Lokasi: ${currentHangout.location}`,
      currentHangout.maps_url ? `Maps: ${currentHangout.maps_url}` : "",
      `Dresscode: ${currentHangout.dresscode}`,
      "",
      "Itinerary:",
      ...currentHangout.itinerary.map(
        (it) => `- ${it.time} | ${it.activity}${it.note ? ` (${it.note})` : ""}`
      ),
    ].filter(Boolean);
    if (currentHangout.notes) lines.push("", `Catatan: ${currentHangout.notes}`);
    return lines.join("\n");
  }, [currentHangout]);

  const hasActiveHangout = Boolean(currentHangout);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-72 rounded-[4px] bg-[var(--surface-elevated)]" />
        <div className="h-52 rounded-[4px] bg-[var(--surface-elevated)]" />
      </div>
    );
  }

  return (
    <div className="space-y-16">
      {/* ====================================================================
          SECTION 1: FULL-PAGE "ABOUT US" (Tanpa Box & Tanpa Garis)
          ==================================================================== */}
      <section className="relative left-1/2 -translate-x-1/2 w-screen -mt-6 md:-mt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px] lg:min-h-[540px]">
          <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-10 lg:pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))] lg:pr-12">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Our Circle
            </p>
            <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
              About Us
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
              We are Billionaire Girls — a close-knit circle of seven friends who
              turn ordinary weekends into timeless memories. From spontaneous
              morning walks and dressed-up fancy brunches to saving together for
              our dream destinations, this is our private home to plan, celebrate,
              and stay connected.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/profil"
                className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--ink)]/25 px-5 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
              >
                <span>Meet the Girls</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>

              {isAdmin && (
                <label className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {uploadingGroupPhoto ? "Mengunggah..." : "Ganti Foto Bersama"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleGroupPhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[280px] sm:min-h-[380px] lg:min-h-full bg-[var(--surface-elevated)]">
            <img
              src={groupPhoto}
              alt="Billionaire Girls bersama"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 2: AUTO-SCROLLING + USER-SCROLLABLE MEMBER MARQUEE
          ==================================================================== */}
      {regularMembers.length > 0 && (
        <section
          aria-label="Anggota Billionaire Girls"
          className="relative left-1/2 -translate-x-1/2 w-screen py-4"
        >
          <div
            ref={marqueeRef}
            onWheel={() => {
              marqueePauseUntilRef.current = performance.now() + 1200;
            }}
            onTouchStart={() => {
              marqueePauseUntilRef.current = performance.now() + 60000;
            }}
            onTouchEnd={() => {
              marqueePauseUntilRef.current = performance.now() + 1000;
            }}
            onMouseDown={(e) => {
              const el = marqueeRef.current;
              if (!el) return;
              marqueeDraggingRef.current = {
                startX: e.clientX,
                startScroll: el.scrollLeft,
                moved: false,
              };
            }}
            onMouseMove={(e) => {
              const drag = marqueeDraggingRef.current;
              const el = marqueeRef.current;
              if (!drag || !el) return;
              const dx = e.clientX - drag.startX;
              if (Math.abs(dx) > 4) drag.moved = true;
              el.scrollLeft = drag.startScroll - dx;
            }}
            onMouseUp={() => {
              marqueePauseUntilRef.current = performance.now() + 800;
              window.setTimeout(() => {
                marqueeDraggingRef.current = null;
              }, 0);
            }}
            onMouseLeave={() => {
              if (marqueeDraggingRef.current) {
                marqueePauseUntilRef.current = performance.now() + 800;
                marqueeDraggingRef.current = null;
              }
            }}
            className="no-scrollbar flex items-center gap-12 sm:gap-16 overflow-x-auto px-6 sm:px-10 select-none cursor-grab active:cursor-grabbing"
          >
            {[
              ...regularMembers,
              ...regularMembers,
              ...regularMembers,
              ...regularMembers,
            ].map((m, idx) => (
              <Link
                key={`${m.id}-${idx}`}
                href="/profil"
                draggable={false}
                onClick={(e) => {
                  if (marqueeDraggingRef.current?.moved) {
                    e.preventDefault();
                  }
                }}
                className="group flex flex-col items-center gap-2.5 shrink-0"
              >
                {m.avatar_url ? (
                  <img
                    src={m.avatar_url}
                    alt={m.name}
                    draggable={false}
                    className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover transition-transform duration-150 group-hover:scale-105"
                  />
                ) : (
                  <span
                    className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full text-xl sm:text-2xl font-semibold text-white transition-transform duration-150 group-hover:scale-105"
                    style={{ backgroundColor: m.accent_color || "#6E5D4F" }}
                  >
                    {getInitials(m.name)}
                  </span>
                )}
                <p className="font-serif-display text-xl sm:text-2xl leading-none text-[var(--ink)]">
                  {m.name}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          SECTION 3: FULL-PAGE "READY FOR THE NEXT TRIP?" (Tanpa Box & Tanpa Garis)
          ==================================================================== */}
      <section className="relative left-1/2 -translate-x-1/2 w-screen">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[360px] lg:min-h-[420px]">
          <div className="lg:col-span-6 min-h-[240px] sm:min-h-[320px] lg:min-h-full bg-[var(--surface-elevated)]">
            <img
              src={nextTripPhoto}
              alt="Destinasi perjalanan Billionaire Girls"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center px-6 py-12 sm:px-10 lg:pl-12 lg:pr-[max(2rem,calc((100vw-72rem)/2+1.5rem))] lg:items-end lg:text-right">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Next Chapter
            </p>
            <h2 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
              Ready for the Next Trip?
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
              Cek itinerary &amp; dresscode agenda terdekat kita di bawah, atau
              tandai tanggal kosongmu agar kita bisa segera mengunci perjalanan
              berikutnya bersama-sama.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5 lg:justify-end">
              <a
                href="#agenda"
                className="luxe-btn-primary text-xs py-2.5 px-5"
              >
                <span>{hasActiveHangout ? "Lihat Itinerary" : "Lihat Wishlist"}</span>
              </a>
              <Link
                href="/jadwal"
                className="luxe-btn-ghost text-xs py-2.5 px-5"
              >
                <span>Atur Jadwal</span>
              </Link>
              {isAdmin && (
                <label className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer">
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {uploadingNextTripPhoto ? "Mengunggah..." : "Ganti Foto"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleNextTripPhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          AGENDA / ITINERARY SECTION
          ==================================================================== */}
      <section id="agenda" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              {hasActiveHangout ? "Upcoming Schedule" : "No Fixed Schedule Yet"}
            </p>
            <h2 className="font-serif-display mt-1 text-3xl sm:text-4xl leading-[1.08] text-[var(--ink)]">
              {hasActiveHangout ? "Agenda Terdekat" : "Rencana Berikutnya"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => openHangoutEditor(null)}
                  className="luxe-btn-gold text-xs"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Tambah Jadwal</span>
                </button>
                {currentHangout && (
                  <button
                    type="button"
                    onClick={() => openHangoutEditor(currentHangout)}
                    className="luxe-btn-primary text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Edit Jadwal Ini</span>
                  </button>
                )}
                {hangouts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleHangoutsMode}
                    className="luxe-btn-ghost text-xs"
                  >
                    {hasActiveHangout ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Mode Wishlist</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Aktifkan Jadwal</span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Switcher Tabs when there are multiple active hangouts */}
        {activeHangouts.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeHangouts.map((h) => {
              const isSelected = h.id === currentHangout?.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedHangoutId(h.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--ink)] text-[#F6F5F2]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)]"
                  }`}
                >
                  <span className="tabular-nums opacity-80">
                    {formatDateShort(h.event_date)}
                  </span>
                  <span>·</span>
                  <span className="truncate max-w-[200px] sm:max-w-none">
                    {h.location}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active Hangout: Full-Bleed Editorial Split (Itinerary Left + Dresscode Right) */}
        {hasActiveHangout && currentHangout ? (
          <div className="relative left-1/2 -translate-x-1/2 w-screen">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Left 7 cols: Hangout Hero + Aligned Itinerary Timeline */}
              <div className="lg:col-span-7 px-6 py-10 sm:px-10 lg:pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))] lg:pr-12 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
                    Next Gathering
                  </span>
                  <div className="flex items-center gap-2">
                    <CopyButton
                      text={itineraryCopyText}
                      label="Salin Detail"
                      copiedLabel="Detail Tersalin"
                    />
                    {isAdmin && (
                      <HoldToConfirmButton
                        onConfirm={() => handleDeleteHangout(currentHangout.id)}
                        label="Hapus Jadwal"
                        confirmTitle={`Hapus jadwal "${currentHangout.title}"?`}
                        confirmDescription="Jadwal dan seluruh rundown itinerary di dalamnya akan dihapus permanen. Tahan tombol merah di bawah untuk mengonfirmasi."
                        className="py-1.5 px-3"
                      />
                    )}
                  </div>
                </div>

                <h3 className="font-serif-display mt-3 text-3xl sm:text-4xl leading-tight text-[var(--ink)]">
                  {currentHangout.title}
                </h3>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5 text-sm">
                    <CalendarDays
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      strokeWidth={1.75}
                    />
                    <div>
                      <p className="font-medium text-[var(--ink)]">
                        {formatDateLong(currentHangout.event_date)}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {currentHangout.event_time}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 text-sm">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      strokeWidth={1.75}
                    />
                    <div>
                      <p className="font-medium text-[var(--ink)]">
                        {currentHangout.location}
                      </p>
                      {currentHangout.maps_url && (
                        <a
                          href={currentHangout.maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          <span>Buka Google Maps</span>
                          <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Strictly Aligned Rundown & Itinerary Timeline */}
                <div className="mt-9">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Rundown &amp; Itinerary
                  </h4>
                  <ol className="mt-5">
                    {currentHangout.itinerary.map((item, idx) => {
                      const isLast = idx === currentHangout.itinerary.length - 1;
                      return (
                        <li key={idx} className="flex items-stretch gap-3 sm:gap-4">
                          <div className="w-24 sm:w-28 shrink-0 pt-0.5 text-right text-xs font-semibold text-[var(--ink)] tabular-nums">
                            {item.time}
                          </div>

                          <div className="relative flex w-4 shrink-0 flex-col items-center">
                            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[var(--accent)] bg-[var(--canvas)]" />
                            {!isLast && (
                              <span
                                aria-hidden="true"
                                className="mt-1 w-px flex-1 bg-[var(--border-gold)]"
                              />
                            )}
                          </div>

                          <div className={`flex-1 min-w-0 ${isLast ? "pb-1" : "pb-5"}`}>
                            <p className="text-sm font-semibold leading-snug text-[var(--ink)]">
                              {item.activity}
                            </p>
                            {item.note && (
                              <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>

              {currentHangout.notes && (
                <div className="mt-7 bg-[var(--surface)] px-5 py-4 text-xs leading-relaxed text-[var(--ink-muted)]">
                  <span className="font-semibold text-[var(--ink)]">Catatan: </span>
                  {currentHangout.notes}
                </div>
              )}
            </div>

              {/* Right 5 cols: Full-Height Tonal Dresscode Column */}
              <div className="lg:col-span-5 bg-[var(--surface)]/80 px-6 py-10 sm:px-10 lg:pl-12 lg:pr-[max(2rem,calc((100vw-72rem)/2+1.5rem))] flex flex-col justify-center">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  <Sparkles
                    className="h-3.5 w-3.5 text-[var(--accent)]"
                    strokeWidth={1.75}
                  />
                  <span>Dresscode &amp; Palette</span>
                </div>
                <p className="font-serif-display mt-4 text-3xl sm:text-4xl leading-snug text-[var(--ink)]">
                  {currentHangout.dresscode}
                </p>

                {currentHangout.dresscode_palette &&
                  currentHangout.dresscode_palette.length > 0 && (
                    <div className="mt-7 flex flex-wrap items-center gap-4">
                      {currentHangout.dresscode_palette.map((hex, i) => (
                        <div key={i} className="flex flex-col items-center gap-1.5">
                          <span
                            className="h-12 w-12 rounded-full border border-[var(--border)]"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                          <span className="text-[10px] font-medium uppercase text-[var(--ink-muted)] tabular-nums">
                            {hex}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            </div>
          </div>
        ) : (
          /* NO ACTIVE HANGOUT: Clean open banner + Opsi Tanggal Terkuat & Kas */
          <div className="space-y-8">
            <div className="bg-[var(--surface)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <Compass
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]"
                  strokeWidth={1.75}
                />
                <div>
                  <h3 className="font-serif-display text-2xl text-[var(--ink)]">
                    Belum ada jadwal itinerary yang dikunci
                  </h3>
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    Sambil menentukan tanggal main berikutnya, lihat opsi tanggal
                    terkuat, progres kas, dan bucket list kita di bawah.
                  </p>
                </div>
              </div>
              <Link href="/jadwal" className="luxe-btn-gold text-xs shrink-0">
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Isi Tanggal Kosong</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div className="bg-[var(--surface)] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Opsi Tanggal Terkuat
                  </span>
                  <Link
                    href="/jadwal"
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Lihat Jadwal
                  </Link>
                </div>
                {topDate ? (
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
                    <p className="font-serif-display text-2xl text-[var(--ink)]">
                      {formatDateLong(topDate.date)}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        topDate.allAvailable
                          ? "bg-[#EBF4EE] text-[#1D5C36]"
                          : "bg-[#FBF3E2] text-[#8A5A00]"
                      }`}
                    >
                      {topDate.statusLabel}
                    </span>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    Belum ada suara tanggal masuk.
                  </p>
                )}
              </div>

              <div className="bg-[var(--surface)] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    Kas {latestPeriod?.label ?? "Bulan Ini"}
                  </span>
                  <Link
                    href="/tabungan"
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Detail Kas
                  </Link>
                </div>
                {savingsSummary && latestPeriod ? (
                  <div className="mt-3 space-y-2.5">
                    <ProgressMeter
                      label={`${savingsSummary.paidCount} dari ${regularMembers.length} member lunas`}
                      value={savingsSummary.totalPaid}
                      max={savingsSummary.totalTarget}
                      valueLabel={`${formatRupiah(savingsSummary.totalPaid)} / ${formatRupiah(savingsSummary.totalTarget)}`}
                    />
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    Belum ada target tabungan yang ditentukan.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ====================================================================
          BUCKET LIST & WISHLIST SECTION
          ==================================================================== */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Dream Destinations
            </p>
            <h2 className="font-serif-display mt-0.5 text-3xl text-[var(--ink)]">
              Bucket List &amp; Wishlist Places
            </h2>
          </div>

          {isMember ? (
            <button
              type="button"
              onClick={() => setAddingWishlist((v) => !v)}
              className="luxe-btn-ghost text-xs self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{addingWishlist ? "Tutup Form" : "Tambah Wishlist"}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="luxe-btn-ghost text-xs self-start sm:self-auto"
            >
              Masuk untuk tambah wishlist
            </Link>
          )}
        </div>

        {addingWishlist && (
          <form
            onSubmit={handleAddWishlist}
            noValidate
            className="luxe-card p-6 grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Nama Tempat / Destinasi
              </label>
              <input
                type="text"
                value={wlName}
                onChange={(e) => setWlName(e.target.value)}
                placeholder="Mis. Tokyo, Jepang"
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Kategori
              </label>
              <select
                value={wlCategory}
                onChange={(e) => setWlCategory(e.target.value)}
                className="luxe-input mt-1.5"
              >
                {WISHLIST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Lokasi / Negara
              </label>
              <input
                type="text"
                value={wlLocation}
                onChange={(e) => setWlLocation(e.target.value)}
                placeholder="Mis. Tokyo, Jepang"
                className="luxe-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Estimasi / Keterangan Budget
              </label>
              <input
                type="text"
                value={wlBudget}
                onChange={(e) => setWlBudget(e.target.value)}
                placeholder="Mis. Dream Trip"
                className="luxe-input mt-1.5"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Catatan Singkat
              </label>
              <input
                type="text"
                value={wlNotes}
                onChange={(e) => setWlNotes(e.target.value)}
                placeholder="Aktivitas yang ingin dilakukan di sana"
                className="luxe-input mt-1.5"
              />
            </div>

            {wlError && (
              <p className="sm:col-span-2 text-xs font-medium text-[#8F2D2D]">
                {wlError}
              </p>
            )}

            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingWishlist(false)}
                className="luxe-btn-ghost text-xs"
              >
                Batal
              </button>
              <button type="submit" className="luxe-btn-primary text-xs">
                Simpan ke Wishlist
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2">
          {wishlist.map((place) => (
            <article
              key={place.id}
              className={`bg-[var(--surface)]/75 p-6 flex flex-col justify-between gap-5 transition-colors ${
                place.visited ? "opacity-65" : ""
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
                      {place.category}
                    </span>
                    <h3
                      className={`font-serif-display mt-0.5 text-2xl sm:text-3xl text-[var(--ink)] ${
                        place.visited ? "line-through" : ""
                      }`}
                    >
                      {place.name}
                    </h3>
                  </div>
                  {place.visited && (
                    <span className="rounded-full bg-[#EBF4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#1D5C36]">
                      Sudah dikunjungi
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {place.location}
                  </span>
                  <span className="tabular-nums">{place.estimated_budget}</span>
                </div>

                {place.notes && (
                  <p className="mt-3 text-sm text-[var(--ink-muted)] leading-relaxed">
                    {place.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <span className="text-xs text-[var(--ink-muted)]">
                  Requested by{" "}
                  <span className="font-medium text-[var(--ink)]">
                    {place.suggested_by}
                  </span>
                </span>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleVisited(place)}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        strokeWidth={1.75}
                      />
                      <span>{place.visited ? "Batal Selesai" : "Tandai Selesai"}</span>
                    </button>
                    <HoldToConfirmButton
                      onConfirm={() => handleDeleteWishlist(place.id)}
                      label="Hapus"
                      confirmTitle={`Hapus "${place.name}" dari wishlist?`}
                      confirmDescription="Destinasi ini akan dihapus dari daftar Bucket List. Tahan tombol merah di bawah untuk mengonfirmasi."
                      className="py-1 px-3"
                    />
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Admin Edit / Create Hangout Modal */}
      {editingHangout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E1B]/45 px-4 py-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="luxe-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
                  Admin Control
                </p>
                <h2 className="font-serif-display mt-1 text-3xl text-[var(--ink)]">
                  {editingHangoutId
                    ? "Edit Jadwal & Itinerary"
                    : "Tambah Jadwal Baru"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingHangout(false)}
                className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSaveHangout} noValidate className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Judul Acara / Tema Main
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="luxe-input mt-1.5"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-muted)]">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="luxe-input mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-muted)]">
                    Jam Kumpul
                  </label>
                  <input
                    type="text"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="luxe-input mt-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-muted)]">
                    Tempat / Lokasi
                  </label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    className="luxe-input mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-muted)]">
                    Link Google Maps (Opsional)
                  </label>
                  <input
                    type="url"
                    value={formMapsUrl}
                    onChange={(e) => setFormMapsUrl(e.target.value)}
                    className="luxe-input mt-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-muted)]">
                    Dresscode
                  </label>
                  <input
                    type="text"
                    value={formDresscode}
                    onChange={(e) => setFormDresscode(e.target.value)}
                    className="luxe-input mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-muted)]">
                    Palet Warna Hex (pisahkan koma)
                  </label>
                  <input
                    type="text"
                    value={formPalette}
                    onChange={(e) => setFormPalette(e.target.value)}
                    className="luxe-input mt-1.5 tabular-nums"
                  />
                </div>
              </div>

              {/* Dynamic Itinerary Editor */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Daftar Itinerary</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormItinerary((prev) => [
                        ...prev,
                        { time: "", activity: "", note: "" },
                      ])
                    }
                    className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    + Tambah Baris
                  </button>
                </div>

                {formItinerary.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-[3px] border border-[var(--border)] bg-[var(--canvas)] p-3 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      value={row.time}
                      onChange={(e) =>
                        setFormItinerary((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, time: e.target.value } : it
                          )
                        )
                      }
                      placeholder="09.00"
                      className="luxe-input sm:col-span-3 tabular-nums"
                    />
                    <input
                      type="text"
                      value={row.activity}
                      onChange={(e) =>
                        setFormItinerary((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, activity: e.target.value } : it
                          )
                        )
                      }
                      placeholder="Kegiatan"
                      className="luxe-input sm:col-span-4"
                    />
                    <input
                      type="text"
                      value={row.note ?? ""}
                      onChange={(e) =>
                        setFormItinerary((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, note: e.target.value } : it
                          )
                        )
                      }
                      placeholder="Catatan singkat"
                      className="luxe-input sm:col-span-4"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormItinerary((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Hapus baris itinerary"
                      className="flex items-center justify-center rounded-[3px] p-2 text-[var(--ink-muted)] hover:text-[#8F2D2D] sm:col-span-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Catatan Tambahan
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="luxe-input mt-1.5"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingHangout(false)}
                  className="luxe-btn-ghost text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingHangout}
                  className="luxe-btn-primary text-xs"
                >
                  {savingHangout ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
