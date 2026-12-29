"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  getAvailabilityVotes,
  getMembers,
  toggleAvailabilityVote,
} from "@/lib/data-service";
import { computeTopDates, formatDateLong } from "@/lib/format";
import { AvailabilityVote, Member } from "@/lib/types";
import { CopyButton } from "@/components/ui/CopyButton";

const DAY_HEADERS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function JadwalPage() {
  const { user, isAdmin, isMember } = useAuth();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [votes, setVotes] = useState<AvailabilityVote[]>([]);
  const [viewYear, setViewYear] = useState(2027);
  const [viewMonth, setViewMonth] = useState(0); // Januari 2027 (sesuai seed awal)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>("2027-01-10");
  const [adminTargetMemberId, setAdminTargetMemberId] = useState<string>("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [m, v] = await Promise.all([getMembers(), getAvailabilityVotes()]);
      setMembers(m);
      setVotes(v);
      const firstRegular = m.find((x) => x.role === "member");
      if (firstRegular) {
        setAdminTargetMemberId((prev) => prev || firstRegular.id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const regularMembers = useMemo(
    () => members.filter((m) => m.role === "member"),
    [members]
  );

  const activeVoterId = isAdmin ? adminTargetMemberId : user?.id ?? null;

  const topDates = useMemo(
    () => computeTopDates(votes, members),
    [votes, members]
  );

  const votesByDate = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const v of votes) {
      if (!map.has(v.available_date)) map.set(v.available_date, new Set());
      map.get(v.available_date)!.add(v.member_id);
    }
    return map;
  }, [votes]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
    }).format(new Date(viewYear, viewMonth, 1));
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDateClick = async (dateKey: string) => {
    setSelectedDate(dateKey);
    if (!isMember || !activeVoterId) return;

    // Optimistic UI update
    const already = votes.some(
      (v) => v.member_id === activeVoterId && v.available_date === dateKey
    );
    if (already) {
      setVotes((prev) =>
        prev.filter(
          (v) => !(v.member_id === activeVoterId && v.available_date === dateKey)
        )
      );
    } else {
      setVotes((prev) => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          member_id: activeVoterId,
          available_date: dateKey,
        },
      ]);
    }

    await toggleAvailabilityVote(activeVoterId, dateKey);
  };

  const selectedDetail = useMemo(() => {
    const ids = votesByDate.get(selectedDate) ?? new Set<string>();
    const available = regularMembers.filter((m) => ids.has(m.id));
    const unavailable = regularMembers.filter((m) => !ids.has(m.id));
    return { available, unavailable };
  }, [selectedDate, votesByDate, regularMembers]);

  const topDatesCopyText = useMemo(() => {
    if (!topDates.length) return "Belum ada rekomendasi tanggal.";
    return [
      "Top 3 Opsi Tanggal Main — Billionaire Girls",
      ...topDates.map(
        (t, idx) =>
          `${idx + 1}. ${formatDateLong(t.date)} — ${t.statusLabel} (${t.availableMembers.length}/${regularMembers.length})`
      ),
    ].join("\n");
  }, [topDates, regularMembers.length]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 rounded-[6px] bg-[var(--surface-elevated)]" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="h-40 rounded-[10px] bg-[var(--surface-elevated)]" />
          <div className="h-40 rounded-[10px] bg-[var(--surface-elevated)]" />
          <div className="h-40 rounded-[10px] bg-[var(--surface-elevated)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
            Availability & Date Finder
          </p>
          <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
            Jadwal Kumpul
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink-muted)]">
            Tandai tanggal kosongmu di kalender. Sistem otomatis merekomendasikan 3
            tanggal terbaik dengan peserta terbanyak.
          </p>
        </div>

        <CopyButton
          text={topDatesCopyText}
          label="Salin Top 3 Tanggal"
          copiedLabel="Tersalin ke Clipboard"
        />
      </section>

      {/* Top 3 Recommendations — Full-Bleed Editorial Band */}
      <section className="relative left-1/2 -translate-x-1/2 w-screen bg-[var(--surface)]/80 py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Rekomendasi 3 Tanggal Terbaik
            </h2>
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              Total {regularMembers.length} member
            </span>
          </div>

          {topDates.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">
              Belum ada tanggal yang dipilih. Klik tanggal di kalender untuk mulai
              mengisi jadwal kosong.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {topDates.map((item, idx) => (
                <button
                  key={item.date}
                  type="button"
                  onClick={() => {
                    setSelectedDate(item.date);
                    const [y, m] = item.date.split("-").map(Number);
                    setViewYear(y);
                    setViewMonth((m || 1) - 1);
                  }}
                  className={`text-left py-2 transition-opacity cursor-pointer ${
                    selectedDate === item.date
                      ? "opacity-100"
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)] tabular-nums">
                      Opsi {idx + 1}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        item.allAvailable
                          ? "bg-[#EBF4EE] text-[#1D5C36]"
                          : "bg-[#FBF3E2] text-[#8A5A00]"
                      }`}
                    >
                      {item.statusLabel}
                    </span>
                  </div>

                  <p className="font-serif-display mt-3 text-3xl text-[var(--ink)]">
                    {formatDateLong(item.date)}
                  </p>

                  <p className="mt-2 text-xs text-[var(--ink-muted)] tabular-nums">
                    {item.availableMembers.length} dari {regularMembers.length} orang
                    bisa hadir
                  </p>

                  {item.unavailableMembers.length > 0 && (
                    <p className="mt-1.5 text-xs text-[#8A5A00]">
                      Berhalangan:{" "}
                      {item.unavailableMembers.map((m) => m.name).join(", ")}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Calendar + Selected Date Inspector — Full-Bleed 50/50 Editorial Split */}
      <section className="relative left-1/2 -translate-x-1/2 w-screen">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Calendar Left Half */}
          <div className="lg:col-span-7 px-6 py-10 sm:px-10 lg:pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))] lg:pr-12">
          <div className="relative flex flex-wrap items-center justify-between gap-3 pb-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="rounded-full border border-[var(--border)] p-1.5 text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                aria-expanded={pickerOpen}
                className="inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1 font-serif-display min-w-[165px] text-2xl text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <span>{monthLabel}</span>
                <ChevronDown
                  className={`h-4 w-4 text-[var(--ink-muted)] transition-transform duration-150 ${
                    pickerOpen ? "rotate-180" : ""
                  }`}
                  strokeWidth={1.75}
                />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="rounded-full border border-[var(--border)] p-1.5 text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--ink-muted)]">Isi atas nama:</span>
                <select
                  value={adminTargetMemberId}
                  onChange={(e) => setAdminTargetMemberId(e.target.value)}
                  className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink)]"
                >
                  {regularMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Month & Year Picker Popover */}
            {pickerOpen && (
              <div className="absolute left-0 top-full z-20 mt-2 w-72 luxe-card p-4 shadow-lg">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y - 1)}
                    aria-label="Tahun sebelumnya"
                    className="rounded-full border border-[var(--border)] p-1 text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  <select
                    value={viewYear}
                    onChange={(e) => setViewYear(Number(e.target.value))}
                    aria-label="Pilih tahun"
                    className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)] tabular-nums"
                  >
                    {[2025, 2026, 2027, 2028, 2029, 2030, 2031].map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => y + 1)}
                    aria-label="Tahun berikutnya"
                    className="rounded-full border border-[var(--border)] p-1 text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {MONTHS_SHORT.map((mName, idx) => {
                    const isCurrent = idx === viewMonth;
                    return (
                      <button
                        key={mName}
                        type="button"
                        onClick={() => {
                          setViewMonth(idx);
                          setPickerOpen(false);
                        }}
                        className={`rounded-[3px] py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          isCurrent
                            ? "bg-[var(--ink)] text-[#F6F5F2]"
                            : "text-[var(--ink)] hover:bg-[var(--surface-elevated)]"
                        }`}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {!isMember && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[6px] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--ink-muted)]">
              <span>
                Kamu sedang melihat sebagai Tamu. Masuk untuk menandai tanggal
                kosongmu.
              </span>
              <Link
                href="/login"
                className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] underline"
              >
                <LogIn className="h-3 w-3" strokeWidth={1.75} />
                <span>Masuk</span>
              </Link>
            </div>
          )}

          {/* Day Headers */}
          <div className="mt-5 grid grid-cols-7 gap-1.5 text-center">
            {DAY_HEADERS.map((d) => (
              <span
                key={d}
                className="py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--ink-muted)]"
              >
                {d}
              </span>
            ))}
          </div>

          {/* Smooth Borderless Days Grid */}
          <div className="mt-1.5 grid grid-cols-7 gap-1.5">
            {calendarDays.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} />;
              const dateKey = toDateKey(viewYear, viewMonth, day);
              const voters = votesByDate.get(dateKey);
              const count = voters ? voters.size : 0;
              const isMine = activeVoterId
                ? Boolean(voters?.has(activeVoterId))
                : false;
              const isSelected = selectedDate === dateKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => handleDateClick(dateKey)}
                  className={`relative flex flex-col items-center justify-center rounded-[6px] py-2.5 sm:py-3 transition-colors cursor-pointer ${
                    isMine
                      ? "bg-[var(--accent-soft)] text-[var(--ink)]"
                      : count > 0
                      ? "bg-[var(--surface-elevated)]/70 text-[var(--ink)] hover:bg-[var(--surface-elevated)]"
                      : "bg-[var(--surface)]/70 text-[var(--ink)] hover:bg-[var(--surface-elevated)]/60"
                  } ${isSelected ? "ring-1 ring-[var(--ink)]/40" : ""}`}
                >
                  <span className="text-sm font-medium tabular-nums">{day}</span>
                  <span className="mt-1 text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {count > 0 ? `${count}/${regularMembers.length}` : "\u00a0"}
                  </span>
                  {isMine && (
                    <span
                      aria-label="Kamu bisa di tanggal ini"
                      className="absolute right-1.5 top-1.5 text-[var(--accent)]"
                    >
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-[var(--ink-muted)]">
            {isMember
              ? "Klik tanggal untuk menandai atau membatalkan ketersediaanmu. Perubahan tersimpan otomatis."
              : "Klik tanggal mana saja untuk melihat daftar siapa yang bisa ikut."}
          </p>
        </div>

          {/* Right Half: Selected Date Breakdown */}
          <div className="bg-[var(--surface)]/80 lg:col-span-5 px-6 py-10 sm:px-10 lg:pl-12 lg:pr-[max(2rem,calc((100vw-72rem)/2+1.5rem))] flex flex-col justify-between gap-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              <CalendarCheck2 className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} />
              <span>Detail Tanggal</span>
            </div>

            <h3 className="font-serif-display mt-2 text-3xl text-[var(--ink)]">
              {formatDateLong(selectedDate)}
            </h3>

            <div className="mt-5 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#1D5C36] flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Bisa Ikut ({selectedDetail.available.length})</span>
                </p>
                {selectedDetail.available.length === 0 ? (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    Belum ada yang menandai tanggal ini.
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {selectedDetail.available.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF4EE] px-3 py-1 text-xs font-medium text-[#1D5C36]"
                      >
                        <Check className="h-3 w-3" strokeWidth={2} />
                        {m.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  Belum / Tidak Bisa ({selectedDetail.unavailable.length})
                </p>
                {selectedDetail.unavailable.length === 0 ? (
                  <p className="mt-2 text-xs font-medium text-[#1D5C36]">
                    Semua orang bisa ikut di tanggal ini.
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {selectedDetail.unavailable.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--canvas)] px-3 py-1 text-xs text-[var(--ink-muted)]"
                      >
                        {m.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {isMember && activeVoterId && (
            <button
              type="button"
              onClick={() => handleDateClick(selectedDate)}
              className="luxe-btn-primary w-full text-xs"
            >
              {votesByDate.get(selectedDate)?.has(activeVoterId)
                ? "Batalkan Ketersediaan di Tanggal Ini"
                : "Tandai Bisa Ikut di Tanggal Ini"}
            </button>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
