"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Check,
  CheckCircle2,
  CreditCard,
  Edit3,
  Plus,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  createSavingsPeriodsBatch,
  DEFAULT_PAYMENT_INFO,
  deleteSavingsPeriod,
  getMembers,
  getPaymentInfo,
  getSavingsPayments,
  getSavingsPeriods,
  PaymentInfo,
  savePaymentInfo,
  updateSavingsPeriodTarget,
  upsertSavingsPayment,
} from "@/lib/data-service";
import { formatRupiah, getInitials } from "@/lib/format";
import { Member, SavingsPayment, SavingsPeriod } from "@/lib/types";
import { CopyButton } from "@/components/ui/CopyButton";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function buildMonthlyPeriods(
  startYear: number,
  startMonthIdx: number,
  durationMonths: number,
  perPersonAmount: number
) {
  const result: { period_key: string; label: string; target_amount: number }[] = [];
  for (let i = 0; i < durationMonths; i++) {
    const totalMonth = startMonthIdx + i;
    const year = startYear + Math.floor(totalMonth / 12);
    const monthIdx = totalMonth % 12;
    const key = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
    const label = `${MONTH_NAMES_ID[monthIdx]} ${year}`;
    result.push({
      period_key: key,
      label,
      target_amount: perPersonAmount,
    });
  }
  return result;
}

export default function TabunganPage() {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [periods, setPeriods] = useState<SavingsPeriod[]>([]);
  const [activePeriodId, setActivePeriodId] = useState<string>("");
  const [payments, setPayments] = useState<SavingsPayment[]>([]);

  // Admin: "Tambah Tabungan" 2-way calculator
  const [addingPlan, setAddingPlan] = useState(false);
  const [startMonth, setStartMonth] = useState(1); // Februari (0-indexed)
  const [startYear, setStartYear] = useState(2027);
  const [durationMonths, setDurationMonths] = useState(3);
  const [perPersonInput, setPerPersonInput] = useState("35000");
  const [totalGoalInput, setTotalGoalInput] = useState("735000");
  const [calcMode, setCalcMode] = useState<"per_person" | "total_goal">("per_person");
  const [creatingPlan, setCreatingPlan] = useState(false);

  // Admin: inline partial edit
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");

  // Admin: edit target iuran per orang
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState("");
  const [savingTarget, setSavingTarget] = useState(false);

  // Payment / Bank Account Info
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>(DEFAULT_PAYMENT_INFO);
  const [editingPayment, setEditingPayment] = useState(false);
  const [bankNameInput, setBankNameInput] = useState("");
  const [accountNumberInput, setAccountNumberInput] = useState("");
  const [accountHolderInput, setAccountHolderInput] = useState("");
  const [paymentNoteInput, setPaymentNoteInput] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [m, p, payInfo] = await Promise.all([
        getMembers(),
        getSavingsPeriods(),
        getPaymentInfo(),
      ]);
      setMembers(m);
      setPeriods(p);
      setPaymentInfo(payInfo);
      if (p.length > 0) {
        setActivePeriodId((prev) =>
          p.some((item) => item.id === prev) ? prev : p[0].id
        );
      } else {
        setActivePeriodId("");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (!activePeriodId) {
      setPayments([]);
      return;
    }
    getSavingsPayments(activePeriodId).then(setPayments);
  }, [activePeriodId]);

  const regularMembers = useMemo(
    () => members.filter((m) => m.role === "member"),
    [members]
  );

  const memberCount = regularMembers.length || 7;

  // Keep 2-way calculator synced when duration or memberCount changes
  const handlePerPersonChange = (raw: string) => {
    setCalcMode("per_person");
    setPerPersonInput(raw);
    const num = Number(raw.replace(/[^\d]/g, "")) || 0;
    const total = num * memberCount * Math.max(1, durationMonths);
    setTotalGoalInput(String(total));
  };

  const handleTotalGoalChange = (raw: string) => {
    setCalcMode("total_goal");
    setTotalGoalInput(raw);
    const total = Number(raw.replace(/[^\d]/g, "")) || 0;
    const divisor = memberCount * Math.max(1, durationMonths);
    const perPerson = divisor > 0 ? Math.ceil(total / divisor) : 0;
    setPerPersonInput(String(perPerson));
  };

  const handleDurationChange = (months: number) => {
    const safeMonths = Math.max(1, Math.min(36, months));
    setDurationMonths(safeMonths);
    if (calcMode === "per_person") {
      const perPerson = Number(perPersonInput.replace(/[^\d]/g, "")) || 0;
      setTotalGoalInput(String(perPerson * memberCount * safeMonths));
    } else {
      const total = Number(totalGoalInput.replace(/[^\d]/g, "")) || 0;
      const perPerson = Math.ceil(total / (memberCount * safeMonths));
      setPerPersonInput(String(perPerson));
    }
  };

  const calculatedPerPerson = Number(perPersonInput.replace(/[^\d]/g, "")) || 0;
  const calculatedTotalGroup =
    calculatedPerPerson * memberCount * Math.max(1, durationMonths);
  const calculatedPerPersonTotal =
    calculatedPerPerson * Math.max(1, durationMonths);

  const activePeriod = useMemo(
    () => periods.find((p) => p.id === activePeriodId) ?? null,
    [periods, activePeriodId]
  );

  const rows = useMemo(() => {
    const target = activePeriod?.target_amount ?? 0;
    return regularMembers.map((member) => {
      const pay = payments.find((p) => p.member_id === member.id);
      const paid = pay?.paid_amount ?? 0;
      const shortfall = Math.max(0, target - paid);
      const isPaid = target > 0 && paid >= target;
      const status: "lunas" | "sebagian" | "belum" = isPaid
        ? "lunas"
        : paid > 0
        ? "sebagian"
        : "belum";
      return {
        member,
        paid,
        shortfall,
        isPaid,
        status,
        note: pay?.note ?? "",
      };
    });
  }, [regularMembers, payments, activePeriod]);

  const summary = useMemo(() => {
    const targetPerPerson = activePeriod?.target_amount ?? 0;
    const totalTarget = regularMembers.length * targetPerPerson;
    const totalPaid = rows.reduce((sum, r) => sum + r.paid, 0);
    const totalShortfall = Math.max(0, totalTarget - totalPaid);
    const lunasCount = rows.filter((r) => r.isPaid).length;
    return { targetPerPerson, totalTarget, totalPaid, totalShortfall, lunasCount };
  }, [rows, regularMembers.length, activePeriod]);

  const handleToggleLunas = async (memberId: string, currentlyPaid: boolean) => {
    if (!isAdmin || !activePeriod) return;
    const nextAmount = currentlyPaid ? 0 : activePeriod.target_amount;
    const updated = await upsertSavingsPayment(
      activePeriod.id,
      memberId,
      nextAmount,
      activePeriod.target_amount
    );
    setPayments((prev) => {
      const exists = prev.some((p) => p.member_id === memberId);
      return exists
        ? prev.map((p) => (p.member_id === memberId ? updated : p))
        : [...prev, updated];
    });
  };

  const openPartialEdit = (
    memberId: string,
    currentPaid: number,
    currentNote: string
  ) => {
    setEditingMemberId(memberId);
    setEditAmount(String(currentPaid));
    setEditNote(currentNote);
  };

  const handleSavePartial = async (memberId: string) => {
    if (!isAdmin || !activePeriod) return;
    const numeric = Number(editAmount.replace(/[^\d]/g, "")) || 0;
    const updated = await upsertSavingsPayment(
      activePeriod.id,
      memberId,
      numeric,
      activePeriod.target_amount,
      editNote.trim() || undefined
    );
    setPayments((prev) => {
      const exists = prev.some((p) => p.member_id === memberId);
      return exists
        ? prev.map((p) => (p.member_id === memberId ? updated : p))
        : [...prev, updated];
    });
    setEditingMemberId(null);
  };

  const handleCreateSavingsPlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || calculatedPerPerson < 1000) return;
    setCreatingPlan(true);
    try {
      const items = buildMonthlyPeriods(
        startYear,
        startMonth,
        durationMonths,
        calculatedPerPerson
      );
      const created = await createSavingsPeriodsBatch(items);
      const allPeriods = await getSavingsPeriods();
      setPeriods(allPeriods);
      if (created[0]) {
        setActivePeriodId(created[0].id);
      } else if (allPeriods[0]) {
        setActivePeriodId(allPeriods[0].id);
      }
      setAddingPlan(false);
    } finally {
      setCreatingPlan(false);
    }
  };

  const handleDeleteCurrentPeriod = async () => {
    if (!isAdmin || !activePeriod) return;
    await deleteSavingsPeriod(activePeriod.id);
    const remaining = periods.filter((p) => p.id !== activePeriod.id);
    setPeriods(remaining);
    setActivePeriodId(remaining[0]?.id ?? "");
  };

  const openTargetEditor = () => {
    if (!activePeriod) return;
    setTargetInput(String(activePeriod.target_amount));
    setEditingTarget(true);
  };

  const handleSaveTarget = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !activePeriod) return;
    const numeric = Number(targetInput.replace(/[^\d]/g, ""));
    if (!numeric || numeric < 1000) return;
    setSavingTarget(true);
    try {
      const updated = await updateSavingsPeriodTarget(activePeriod.id, numeric);
      setPeriods((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      setEditingTarget(false);
    } finally {
      setSavingTarget(false);
    }
  };

  const openPaymentEditor = () => {
    setBankNameInput(paymentInfo.bankName);
    setAccountNumberInput(paymentInfo.accountNumber);
    setAccountHolderInput(paymentInfo.accountHolder);
    setPaymentNoteInput(paymentInfo.note ?? "");
    setEditingPayment(true);
  };

  const handleSavePaymentInfo = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !accountNumberInput.trim()) return;
    setSavingPayment(true);
    try {
      const saved = await savePaymentInfo({
        bankName: bankNameInput.trim() || "Rekening Kas",
        accountNumber: accountNumberInput.trim(),
        accountHolder: accountHolderInput.trim() || "Billionaire Girls",
        note: paymentNoteInput.trim() || undefined,
      });
      setPaymentInfo(saved);
      setEditingPayment(false);
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 rounded-[4px] bg-[var(--surface-elevated)]" />
        <div className="h-32 rounded-[4px] bg-[var(--surface-elevated)]" />
        <div className="h-80 rounded-[4px] bg-[var(--surface-elevated)]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
            Monthly Circle Treasury
          </p>
          <h1 className="font-serif-display mt-1 text-4xl sm:text-5xl leading-[1.05] text-[var(--ink)]">
            Tabungan Kas Bulanan
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink-muted)]">
            Pantau status kas bulanan Billionaire Girls secara transparan — siapa
            yang sudah lunas, siapa yang belum, dan berapa nominal kekurangannya.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setAddingPlan((v) => !v)}
            className="luxe-btn-primary text-xs self-start sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{addingPlan ? "Tutup Form" : "Tambah Tabungan"}</span>
          </button>
        )}
      </section>

      {/* Admin "Tambah Tabungan" 2-Way Calculator Form */}
      {addingPlan && isAdmin && (
        <form
          onSubmit={handleCreateSavingsPlan}
          noValidate
          className="luxe-card-gold p-6 sm:p-7 space-y-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)] flex items-center gap-1.5">
                <Calculator className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Perencana Tabungan Otomatis</span>
              </p>
              <h2 className="font-serif-display mt-1 text-3xl text-[var(--ink)]">
                Tambah Target Tabungan
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Isi dari <strong>Iuran per Orang</strong> untuk melihat total
                terkumpul, atau isi langsung dari{" "}
                <strong>Total Terkumpul yang Diinginkan</strong> agar iuran per
                orang terhitung otomatis ({memberCount} member).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddingPlan(false)}
              aria-label="Tutup form tambah tabungan"
              className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Mulai Bulan
              </label>
              <select
                value={startMonth}
                onChange={(e) => setStartMonth(Number(e.target.value))}
                className="luxe-input mt-1.5"
              >
                {MONTH_NAMES_ID.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Tahun Mulai
              </label>
              <select
                value={startYear}
                onChange={(e) => setStartYear(Number(e.target.value))}
                className="luxe-input mt-1.5 tabular-nums"
              >
                {[2026, 2027, 2028, 2029, 2030].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)]">
                Lama Menabung (Bulan)
              </label>
              <input
                type="number"
                min={1}
                max={36}
                value={durationMonths}
                onChange={(e) => handleDurationChange(Number(e.target.value))}
                className="luxe-input mt-1.5 tabular-nums"
              />
            </div>
          </div>

          {/* 2-Way Synchronized Inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[4px] border border-[var(--border)] bg-[var(--canvas)] p-4">
              <label className="block text-xs font-semibold text-[var(--ink)]">
                Iuran per Orang / Bulan (Rp)
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={perPersonInput}
                onChange={(e) => handlePerPersonChange(e.target.value)}
                className="luxe-input mt-2 text-base font-semibold tabular-nums"
              />
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                Total per orang selama {durationMonths} bulan:{" "}
                <strong className="text-[var(--ink)]">
                  {formatRupiah(calculatedPerPersonTotal)}
                </strong>
              </p>
            </div>

            <div className="rounded-[4px] border border-[var(--border-gold)] bg-[var(--canvas)] p-4">
              <label className="block text-xs font-semibold text-[var(--ink)]">
                Total Terkumpul Grup yang Diinginkan (Rp)
              </label>
              <input
                type="number"
                min={1000}
                step={10000}
                value={totalGoalInput}
                onChange={(e) => handleTotalGoalChange(e.target.value)}
                className="luxe-input mt-2 text-base font-semibold tabular-nums"
              />
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                Otomatis dibagi {memberCount} member × {durationMonths} bulan ={" "}
                <strong className="text-[var(--ink)]">
                  {formatRupiah(calculatedPerPerson)} / orang / bulan
                </strong>
              </p>
            </div>
          </div>

          {/* Live Summary Strip */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-[var(--border)] pt-4">
            <div className="text-xs text-[var(--ink-muted)] tabular-nums">
              Akan membuat{" "}
              <strong className="text-[var(--ink)]">
                {durationMonths} periode bulanan
              </strong>{" "}
              mulai{" "}
              <strong className="text-[var(--ink)]">
                {MONTH_NAMES_ID[startMonth]} {startYear}
              </strong>{" "}
              · Estimasi total kas:{" "}
              <strong className="text-[var(--ink)]">
                {formatRupiah(calculatedTotalGroup)}
              </strong>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setAddingPlan(false)}
                className="luxe-btn-ghost text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={creatingPlan || calculatedPerPerson < 1000}
                className="luxe-btn-primary text-xs"
              >
                {creatingPlan ? "Menyimpan..." : "Simpan Target Tabungan"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* EMPTY STATE when there are no savings periods / targets yet */}
      {periods.length === 0 ? (
        <section className="luxe-card-gold p-10 sm:p-14 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-elevated)] text-[var(--accent)]">
            <Wallet className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="mx-auto max-w-md space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              Belum Ada Target Menabung
            </p>
            <h2 className="font-serif-display text-3xl text-[var(--ink)]">
              Tabungan Belum Dimulai
            </h2>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              Nominal iuran per orang dan bulan mulai menabung belum ditetapkan.
              {isAdmin
                ? " Klik tombol di bawah untuk mulai menyusun target tabungan pertama Billionaire Girls."
                : " Tunggu Admin menetapkan nominal iuran serta jadwal mulai menabungnya ya."}
            </p>
          </div>
          {isAdmin && !addingPlan && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setAddingPlan(true)}
                className="luxe-btn-primary text-xs"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Tambah Tabungan Pertama</span>
              </button>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Period Switcher Tabs + Delete Current Period for Admin */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {periods.map((period) => {
                const active = period.id === activePeriodId;
                return (
                  <button
                    key={period.id}
                    type="button"
                    onClick={() => setActivePeriodId(period.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--ink)] text-[#F6F5F2]"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {period.label}
                  </button>
                );
              })}
            </div>

            {isAdmin && activePeriod && (
              <HoldToConfirmButton
                onConfirm={handleDeleteCurrentPeriod}
                label="Hapus Bulan Ini"
                confirmTitle={`Hapus periode ${activePeriod.label}?`}
                confirmDescription="Seluruh catatan pembayaran kas pada bulan ini akan dihapus permanen. Tahan tombol merah di bawah untuk mengonfirmasi."
                className="py-1.5 px-3"
              />
            )}
          </div>

          {/* Full-Bleed Editorial Metric Band */}
          <section className="relative left-1/2 -translate-x-1/2 w-screen bg-[var(--surface)]/85 py-10">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
              <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
                <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                    Iuran / Orang
                  </p>
                  {isAdmin && activePeriod && !editingTarget && (
                    <button
                      type="button"
                      onClick={openTargetEditor}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" strokeWidth={1.75} />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
                {editingTarget && isAdmin ? (
                  <form onSubmit={handleSaveTarget} className="mt-2 space-y-2">
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      aria-label="Nominal iuran per orang"
                      className="luxe-input py-1.5 text-sm tabular-nums"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        disabled={savingTarget}
                        className="luxe-btn-primary py-1 px-3 text-[11px]"
                      >
                        {savingTarget ? "..." : "Simpan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTarget(false)}
                        className="luxe-btn-ghost py-1 px-2.5 text-[11px]"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="font-serif-display mt-1.5 text-3xl text-[var(--ink)] tabular-nums">
                    {formatRupiah(summary.targetPerPerson)}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Terkumpul
                </p>
                <p className="font-serif-display mt-1.5 text-3xl text-[#1D5C36] tabular-nums">
                  {formatRupiah(summary.totalPaid)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Kurang
                </p>
                <p className="font-serif-display mt-1.5 text-3xl text-[#8F2D2D] tabular-nums">
                  {formatRupiah(summary.totalShortfall)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Status Lunas
                </p>
                <p className="font-serif-display mt-1.5 text-3xl text-[var(--ink)] tabular-nums">
                  {summary.lunasCount} / {regularMembers.length}
                </p>
              </div>
            </div>
              <div className="pt-2">
                <ProgressMeter
                  label={`Progres kas ${activePeriod?.label ?? ""}`}
                  value={summary.totalPaid}
                  max={summary.totalTarget}
                  valueLabel={`${Math.round((summary.totalPaid / (summary.totalTarget || 1)) * 100)}%`}
                  tone={summary.totalShortfall === 0 ? "emerald" : "gold"}
                />
              </div>
            </div>
          </section>

          {/* Open Full-Width Desktop Ledger (Directly on Canvas) */}
          <section className="hidden md:block">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  <th className="px-6 py-3.5">Member</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Sudah Bayar</th>
                  <th className="px-6 py-3.5 text-right">Kurang</th>
                  <th className="px-6 py-3.5">Catatan</th>
                  {isAdmin && <th className="px-6 py-3.5 text-right">Aksi Admin</th>}
                </tr>
              </thead>
              <tbody className="text-sm">
                {rows.map((row) => {
                  const isEditing = editingMemberId === row.member.id;
                  return (
                    <tr key={row.member.id} className="hover:bg-[var(--canvas)]/40">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {row.member.avatar_url ? (
                            <img
                              src={row.member.avatar_url}
                              alt={row.member.name}
                              className="h-8 w-8 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <span
                              className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white shrink-0"
                              style={{ backgroundColor: row.member.accent_color }}
                            >
                              {getInitials(row.member.name)}
                            </span>
                          )}
                          <span className="font-medium text-[var(--ink)]">
                            {row.member.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        {row.status === "lunas" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4EE] px-2.5 py-0.5 text-xs font-medium text-[#1D5C36]">
                            <Check className="h-3 w-3" strokeWidth={2.25} />
                            Lunas
                          </span>
                        )}
                        {row.status === "sebagian" && (
                          <span className="inline-flex items-center rounded-full bg-[#FBF3E2] px-2.5 py-0.5 text-xs font-medium text-[#8A5A00]">
                            Cicil / Sebagian
                          </span>
                        )}
                        {row.status === "belum" && (
                          <span className="inline-flex items-center rounded-full bg-[#F9EBEB] px-2.5 py-0.5 text-xs font-medium text-[#8F2D2D]">
                            Belum Bayar
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right font-medium text-[var(--ink)] tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="luxe-input w-28 py-1 text-right tabular-nums"
                          />
                        ) : (
                          formatRupiah(row.paid)
                        )}
                      </td>

                      <td className="px-6 py-4 text-right font-medium tabular-nums">
                        <span
                          className={
                            row.shortfall === 0
                              ? "text-[var(--ink-muted)]"
                              : "text-[#8F2D2D]"
                          }
                        >
                          {formatRupiah(row.shortfall)}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-xs text-[var(--ink-muted)]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Catatan opsional"
                            className="luxe-input py-1 text-xs"
                          />
                        ) : (
                          row.note || "—"
                        )}
                      </td>

                      {isAdmin && (
                        <td className="px-6 py-4 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSavePartial(row.member.id)}
                                className="luxe-btn-primary py-1.5 px-3 text-xs"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="luxe-btn-ghost py-1.5 px-3 text-xs"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleLunas(row.member.id, row.isPaid)
                                }
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                  row.isPaid
                                    ? "border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                                    : "bg-[#1D5C36] text-white hover:bg-[#164A2B]"
                                }`}
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                <span>
                                  {row.isPaid ? "Batal Lunas" : "Ceklis Lunas"}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openPartialEdit(row.member.id, row.paid, row.note)
                                }
                                aria-label={`Ubah nominal ${row.member.name}`}
                                className="rounded-full border border-[var(--border)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Open Mobile Card View */}
          <section className="space-y-4 md:hidden">
            {rows.map((row) => {
              const isEditing = editingMemberId === row.member.id;
              return (
                <div key={row.member.id} className="bg-[var(--surface)] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {row.member.avatar_url ? (
                        <img
                          src={row.member.avatar_url}
                          alt={row.member.name}
                          className="h-8 w-8 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                          style={{ backgroundColor: row.member.accent_color }}
                        >
                          {getInitials(row.member.name)}
                        </span>
                      )}
                      <span className="font-medium text-[var(--ink)]">
                        {row.member.name}
                      </span>
                    </div>

                    {row.status === "lunas" && (
                      <span className="rounded-full bg-[#EBF4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#1D5C36]">
                        Lunas
                      </span>
                    )}
                    {row.status === "sebagian" && (
                      <span className="rounded-full bg-[#FBF3E2] px-2.5 py-0.5 text-[11px] font-medium text-[#8A5A00]">
                        Sebagian
                      </span>
                    )}
                    {row.status === "belum" && (
                      <span className="rounded-full bg-[#F9EBEB] px-2.5 py-0.5 text-[11px] font-medium text-[#8F2D2D]">
                        Belum Bayar
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-[3px] bg-[var(--canvas)] p-3 text-xs">
                    <div>
                      <span className="text-[var(--ink-muted)]">Sudah Bayar</span>
                      <p className="mt-0.5 font-semibold text-[var(--ink)] tabular-nums">
                        {formatRupiah(row.paid)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[var(--ink-muted)]">Kurang</span>
                      <p
                        className={`mt-0.5 font-semibold tabular-nums ${
                          row.shortfall === 0
                            ? "text-[var(--ink-muted)]"
                            : "text-[#8F2D2D]"
                        }`}
                      >
                        {formatRupiah(row.shortfall)}
                      </p>
                    </div>
                  </div>

                  {row.note && !isEditing && (
                    <p className="text-xs text-[var(--ink-muted)]">{row.note}</p>
                  )}

                  {isAdmin && (
                    <div className="pt-1">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            placeholder="Nominal sudah dibayar"
                            className="luxe-input text-xs tabular-nums"
                          />
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Catatan opsional"
                            className="luxe-input text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSavePartial(row.member.id)}
                              className="luxe-btn-primary flex-1 text-xs py-2"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMemberId(null)}
                              className="luxe-btn-ghost flex-1 text-xs py-2"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleLunas(row.member.id, row.isPaid)
                            }
                            className={`w-full rounded-full py-2 text-xs font-medium cursor-pointer ${
                              row.isPaid
                                ? "border border-[var(--border)] text-[var(--ink-muted)]"
                                : "bg-[#1D5C36] text-white"
                            }`}
                          >
                            {row.isPaid ? "Batal Ceklis Lunas" : "Ceklis Lunas"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openPartialEdit(row.member.id, row.paid, row.note)
                            }
                            className="luxe-btn-ghost w-full py-1.5 text-xs"
                          >
                            Ubah Nominal / Cicilan
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {!isAdmin && (
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Wallet
                className="h-3.5 w-3.5 text-[var(--accent)]"
                strokeWidth={1.75}
              />
              <span>
                Status lunas dan pencatatan cicilan diperbarui langsung oleh Admin
                kas.
              </span>
            </div>
          )}
        </>
      )}

      {/* Info Pembayaran / Rekening Kas (Always visible for easy transfer) */}
      <section className="relative left-1/2 -translate-x-1/2 w-screen bg-[var(--surface)]/85 py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)] flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Info Pembayaran Kas</span>
              </p>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-serif-display text-3xl sm:text-4xl text-[var(--ink)] tabular-nums tracking-wide">
                  {paymentInfo.accountNumber}
                </h2>
                <span className="text-sm font-medium text-[var(--ink-muted)]">
                  {paymentInfo.bankName} · a.n. {paymentInfo.accountHolder}
                </span>
              </div>
              {paymentInfo.note && (
                <p className="max-w-xl text-xs leading-relaxed text-[var(--ink-muted)]">
                  {paymentInfo.note}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center shrink-0">
              <CopyButton
                text={paymentInfo.accountNumber}
                label="Salin No. Rekening"
                copiedLabel="Rekening Tersalin"
              />
              {isAdmin && !editingPayment && (
                <button
                  type="button"
                  onClick={openPaymentEditor}
                  className="luxe-btn-ghost text-xs py-1.5 px-3.5"
                >
                  <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Edit Rekening</span>
                </button>
              )}
            </div>
          </div>

          {editingPayment && isAdmin && (
            <form
              onSubmit={handleSavePaymentInfo}
              noValidate
              className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 pt-6 border-t border-[var(--border)]"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Nama Bank / E-Wallet
                </label>
                <input
                  type="text"
                  value={bankNameInput}
                  onChange={(e) => setBankNameInput(e.target.value)}
                  className="luxe-input mt-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Nomor Rekening
                </label>
                <input
                  type="text"
                  value={accountNumberInput}
                  onChange={(e) => setAccountNumberInput(e.target.value)}
                  className="luxe-input mt-1.5 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Atas Nama
                </label>
                <input
                  type="text"
                  value={accountHolderInput}
                  onChange={(e) => setAccountHolderInput(e.target.value)}
                  className="luxe-input mt-1.5"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[var(--ink-muted)]">
                  Catatan Transfer (Opsional)
                </label>
                <input
                  type="text"
                  value={paymentNoteInput}
                  onChange={(e) => setPaymentNoteInput(e.target.value)}
                  className="luxe-input mt-1.5"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPayment(false)}
                  className="luxe-btn-ghost text-xs py-1.5 px-4"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="luxe-btn-primary text-xs py-1.5 px-4"
                >
                  {savingPayment ? "Menyimpan..." : "Simpan Info Rekening"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
