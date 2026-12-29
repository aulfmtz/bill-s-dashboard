"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}

export function CopyButton({
  text,
  label = "Salin",
  copiedLabel = "Tersalin",
  className = "",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-live="polite"
      className={`luxe-btn-ghost text-xs py-1.5 px-3.5 ${className}`}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-[#1D5C36]" strokeWidth={1.75} />
      ) : (
        <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)]" strokeWidth={1.75} />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
