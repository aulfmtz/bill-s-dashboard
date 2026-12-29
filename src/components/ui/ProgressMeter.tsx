"use client";

interface ProgressMeterProps {
  label?: string;
  value: number;
  max: number;
  valueLabel?: string;
  tone?: "gold" | "emerald";
}

export function ProgressMeter({
  label,
  value,
  max,
  valueLabel,
  tone = "gold",
}: ProgressMeterProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  const barColor = tone === "emerald" ? "#1D5C36" : "var(--accent)";

  return (
    <div className="space-y-2">
      {(label || valueLabel) && (
        <div className="flex items-center justify-between gap-3 text-xs">
          {label && <span className="text-[var(--ink-muted)]">{label}</span>}
          <span className="font-medium text-[var(--ink)] tabular-nums">
            {valueLabel ?? `${pct}%`}
          </span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]"
      >
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
