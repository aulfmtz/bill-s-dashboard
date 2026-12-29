"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";

interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  label?: string;
  holdingLabel?: string;
  confirmTitle?: string;
  confirmDescription?: string;
  durationMs?: number;
  className?: string;
}

export function HoldToConfirmButton({
  onConfirm,
  label = "Hapus",
  holdingLabel = "Tahan untuk menghapus...",
  confirmTitle = "Apakah kamu yakin ingin menghapus?",
  confirmDescription = "Tindakan ini tidak dapat dibatalkan. Tahan tombol merah di bawah untuk mengonfirmasi penghapusan.",
  durationMs = 950,
  className = "",
}: HoldToConfirmButtonProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const cancelHold = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  };

  const closeModal = () => {
    cancelHold();
    setModalOpen(false);
  };

  const startHold = () => {
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(1, elapsed / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        cancelHold();
        setModalOpen(false);
        onConfirm();
      } else {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-[#8F2D2D]/25 px-3.5 py-1.5 text-xs font-medium text-[#8F2D2D] transition-colors hover:border-[#8F2D2D]/50 hover:bg-[#F9EBEB]/60 cursor-pointer ${className}`}
      >
        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>{label}</span>
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E1B]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          onClick={closeModal}
        >
          <div
            className="luxe-card w-full max-w-sm p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#8F2D2D]">
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">
                  Konfirmasi Hapus
                </span>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup konfirmasi"
                className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <h3
              id="delete-confirm-title"
              className="font-serif-display mt-2 text-2xl text-[var(--ink)]"
            >
              {confirmTitle}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              {confirmDescription}
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="luxe-btn-ghost text-xs py-2 px-4"
              >
                Batal
              </button>

              <button
                type="button"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !holding) {
                    e.preventDefault();
                    startHold();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    cancelHold();
                  }
                }}
                aria-label="Tahan tombol untuk menghapus"
                className="relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-full border border-[#8F2D2D]/40 bg-[#F9EBEB] px-4 py-2 text-xs font-semibold text-[#8F2D2D] select-none cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 bg-[#8F2D2D]/25 transition-[width] duration-75"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
                <span className="relative z-10">
                  {holding ? holdingLabel : "Tahan untuk Hapus"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
