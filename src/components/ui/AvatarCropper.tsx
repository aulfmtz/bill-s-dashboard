"use client";

import { PointerEvent, useEffect, useRef, useState } from "react";
import {
  AlignCenterHorizontal,
  AlignLeft,
  AlignRight,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface AvatarCropperProps {
  imageSrc: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File, previewDataUrl: string) => void;
}

export function AvatarCropper({
  imageSrc,
  onCancel,
  onConfirm,
}: AvatarCropperProps) {
  const [zoom, setZoom] = useState(1.1);
  const [offsetX, setOffsetX] = useState(0); // -100 to 100
  const [offsetY, setOffsetY] = useState(0); // -100 to 100
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offsetX,
      oy: offsetY,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const nextX = Math.max(-100, Math.min(100, dragStartRef.current.ox + dx * 0.65));
    const nextY = Math.max(-100, Math.min(100, dragStartRef.current.oy + dy * 0.65));
    setOffsetX(Math.round(nextX));
    setOffsetY(Math.round(nextY));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleReset = () => {
    setZoom(1.1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleExport = () => {
    const img = imgRef.current;
    if (!img || !imgSize) return;

    const size = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ECEAE4";
    ctx.fillRect(0, 0, size, size);

    // Base cover scale so image always fills the square
    const baseScale = Math.max(size / imgSize.w, size / imgSize.h);
    const drawW = imgSize.w * baseScale * zoom;
    const drawH = imgSize.h * baseScale * zoom;

    const maxPanX = Math.max(0, (drawW - size) / 2);
    const maxPanY = Math.max(0, (drawH - size) / 2);

    const drawX = (size - drawW) / 2 + (offsetX / 100) * Math.max(maxPanX, size * 0.25);
    const drawY = (size - drawH) / 2 + (offsetY / 100) * Math.max(maxPanY, size * 0.25);

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `avatar-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        onConfirm(file, dataUrl);
      },
      "image/jpeg",
      0.94
    );
  };

  return (
    <div className="rounded-[4px] border border-[var(--border-gold)] bg-[var(--canvas)] p-5 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink)]">
            Atur Posisi & Zoom Foto Profil
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Geser langsung di foto atau gunakan kontrol zoom & rata kanan-kiri di bawah.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 items-center">
        {/* Interactive Circular Preview */}
        <div className="sm:col-span-5 flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative h-48 w-48 overflow-hidden rounded-full border-2 border-[var(--ink)]/20 bg-[var(--surface-elevated)] select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <img
              src={imageSrc}
              alt="Pratinjau crop"
              draggable={false}
              className="pointer-events-none h-full w-full object-cover"
              style={{
                transform: `translate(${offsetX * 0.45}%, ${offsetY * 0.45}%) scale(${zoom})`,
                transformOrigin: "center center",
              }}
            />
          </div>
        </div>

        {/* Sliders & Quick Alignment */}
        <div className="sm:col-span-7 space-y-4">
          {/* Zoom Control */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ink-muted)]">
                Zoom In / Zoom Out
              </span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.1).toFixed(2))))}
                aria-label="Zoom out"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-[var(--ink)] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))}
                aria-label="Zoom in"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--ink)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Horizontal Alignment (Rata Kanan / Kiri) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ink-muted)]">
                Geser Kiri / Kanan
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setOffsetX(-45)}
                  title="Rata Kiri"
                  className="rounded border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <AlignLeft className="h-3 w-3" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetX(0)}
                  title="Tengah"
                  className="rounded border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <AlignCenterHorizontal className="h-3 w-3" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetX(45)}
                  title="Rata Kanan"
                  className="rounded border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <AlignRight className="h-3 w-3" strokeWidth={1.75} />
                </button>
              </div>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              step={1}
              value={offsetX}
              onChange={(e) => setOffsetX(Number(e.target.value))}
              className="w-full accent-[var(--ink)] cursor-pointer"
            />
          </div>

          {/* Vertical Alignment (Atas / Bawah) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ink-muted)]">
                Geser Atas / Bawah
              </span>
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                {offsetY}
              </span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              step={1}
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              className="w-full accent-[var(--ink)] cursor-pointer"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="luxe-btn-ghost text-xs py-1.5 px-4"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={handleExport}
          className="luxe-btn-primary text-xs py-1.5 px-4"
        >
          Terapkan Foto Ini
        </button>
      </div>
    </div>
  );
}
