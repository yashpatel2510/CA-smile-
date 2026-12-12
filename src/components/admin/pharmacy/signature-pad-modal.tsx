"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Eraser,
  ImagePlus,
  PenTool,
  RotateCcw,
  Save,
  Trash2,
  Type,
  X,
} from "lucide-react";

type SignatureMode = "draw" | "type" | "upload";
type InkColor = "#0f172a" | "#1d4ed8" | "#0f766e";

interface StrokePoint {
  x: number;
  y: number;
}

interface DrawnStroke {
  color: InkColor;
  width: number;
  points: StrokePoint[];
}

export interface SignaturePadResult {
  signatureUrl: string;
  signatureLabel: string;
  saveAsDefault: boolean;
}

interface SignaturePadModalProps {
  open: boolean;
  doctorName: string;
  initialSignatureUrl?: string;
  initialSignatureLabel?: string;
  onClose: () => void;
  onApply: (result: SignaturePadResult) => void;
  savingDefault?: boolean;
}

const INK_COLORS: { label: string; value: InkColor }[] = [
  { label: "Dark Ink", value: "#0f172a" },
  { label: "Blue Pen", value: "#1d4ed8" },
  { label: "Clinic Teal", value: "#0f766e" },
];

const STROKE_WIDTHS: { label: string; value: number }[] = [
  { label: "Fine", value: 2 },
  { label: "Medium", value: 3.2 },
  { label: "Bold", value: 4.6 },
];

const SCRIPT_FONTS: { label: string; font: (size: number) => string; slant?: boolean }[] = [
  {
    label: "Doctor Script",
    font: (s) => `italic ${s}px "Snell Roundhand", "Brush Script MT", "Segoe Script", cursive`,
  },
  {
    label: "Calligraphic",
    font: (s) => `italic ${s}px "Apple Chancery", "Zapfino", "Lucida Handwriting", cursive`,
  },
  {
    label: "Formal Serif",
    font: (s) => `italic 600 ${s}px Georgia, "Times New Roman", serif`,
  },
];

/**
 * Crops excess transparent padding around non-empty pixels so the rendered
 * signature sits cleanly right above the signatory line.
 */
function trimTransparentCanvas(source: HTMLCanvasElement): string {
  const ctx = source.getContext("2d");
  if (!ctx) return source.toDataURL("image/png");
  const { width, height } = source;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return "";
  }

  const pad = 12;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const out = document.createElement("canvas");
  out.width = Math.max(1, sw);
  out.height = Math.max(1, sh);
  const outCtx = out.getContext("2d");
  if (!outCtx) return source.toDataURL("image/png");
  outCtx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  return out.toDataURL("image/png");
}

function renderTypedSignatureDataUrl(
  text: string,
  color: InkColor,
  styleIndex: number
): string {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 220;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const style = SCRIPT_FONTS[styleIndex] || SCRIPT_FONTS[0];

  let fontSize = 72;
  while (fontSize > 28) {
    ctx.font = style.font(fontSize);
    if (ctx.measureText(trimmed).width <= canvas.width - 56) break;
    fontSize -= 4;
  }

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(trimmed, canvas.width / 2, canvas.height / 2 - 6);

  // Subtle decorative flourish underline
  const metrics = ctx.measureText(trimmed);
  const lineHalf = Math.min(canvas.width / 2 - 36, Math.max(70, metrics.width * 0.42));
  const yBase = canvas.height / 2 + fontSize * 0.42;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - lineHalf, yBase);
  ctx.quadraticCurveTo(canvas.width / 2, yBase - 6, canvas.width / 2 + lineHalf, yBase + 2);
  ctx.stroke();

  return trimTransparentCanvas(canvas);
}

export function SignaturePadModal({
  open,
  doctorName,
  initialSignatureUrl = "",
  initialSignatureLabel = "Authorized Signatory",
  onClose,
  onApply,
  savingDefault = false,
}: SignaturePadModalProps) {
  const [mode, setMode] = useState<SignatureMode>("draw");
  const [inkColor, setInkColor] = useState<InkColor>("#0f172a");
  const [strokeWidth, setStrokeWidth] = useState<number>(3.2);
  const [strokes, setStrokes] = useState<DrawnStroke[]>([]);
  const [typedText, setTypedText] = useState<string>(doctorName || "Dr. Deep Patel");
  const [typedStyleIdx, setTypedStyleIdx] = useState<number>(0);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string>(initialSignatureUrl || "");
  const [knockoutWhiteBg, setKnockoutWhiteBg] = useState<boolean>(true);
  const [rawUploadedDataUrl, setRawUploadedDataUrl] = useState<string>("");
  const [signatureLabel, setSignatureLabel] = useState<string>(
    initialSignatureLabel || "Authorized Signatory"
  );
  const [uploadError, setUploadError] = useState<string>("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<DrawnStroke | null>(null);
  const isDrawingRef = useRef<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setSignatureLabel(initialSignatureLabel || "Authorized Signatory");
    setUploadedPreviewUrl(initialSignatureUrl || "");
    setTypedText((prev) => prev || doctorName || "Dr. Deep Patel");
    setUploadError("");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, doctorName, initialSignatureLabel, initialSignatureUrl, onClose]);

  const redrawCanvas = useCallback(
    (strokeList: DrawnStroke[], currentStroke?: DrawnStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(300, Math.round(rect.width * dpr));
      const targetH = Math.max(150, Math.round(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const all = currentStroke ? [...strokeList, currentStroke] : strokeList;
      for (const stroke of all) {
        if (stroke.points.length === 0) continue;
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (stroke.points.length === 1) {
          ctx.beginPath();
          ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length - 1; i++) {
          const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
          const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
        }
        const last = stroke.points[stroke.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
    },
    []
  );

  useEffect(() => {
    if (!open || mode !== "draw") return;
    const id = requestAnimationFrame(() => redrawCanvas(strokes, null));
    const onResize = () => redrawCanvas(strokes, activeStrokeRef.current);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", onResize);
    };
  }, [open, mode, strokes, redrawCanvas]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore on unsupported synthetic events
    }
    const pt = getPointerPos(e);
    isDrawingRef.current = true;
    const stroke: DrawnStroke = { color: inkColor, width: strokeWidth, points: [pt] };
    activeStrokeRef.current = stroke;
    redrawCanvas(strokes, stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getPointerPos(e);
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
      activeStrokeRef.current = {
        ...activeStrokeRef.current,
        points: [...pts, pt],
      };
      redrawCanvas(strokes, activeStrokeRef.current);
    }
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, completed]);
  };

  const processUploadedImage = useCallback((dataUrl: string, stripWhite: boolean) => {
    const img = new Image();
    img.onload = () => {
      const maxW = 720;
      const maxH = 260;
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      if (stripWhite) {
        const imgData = ctx.getImageData(0, 0, w, h);
        const px = imgData.data;
        for (let i = 0; i < px.length; i += 4) {
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          // Soft alpha fade for bright near-white paper backgrounds
          if (r > 218 && g > 218 && b > 218) {
            px[i + 3] = 0;
          } else if (r > 185 && g > 185 && b > 185) {
            const avg = (r + g + b) / 3;
            px[i + 3] = Math.round(px[i + 3] * Math.max(0, (220 - avg) / 35));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const trimmed = trimTransparentCanvas(canvas) || canvas.toDataURL("image/png");
      setUploadedPreviewUrl(trimmed);
    };
    img.onerror = () => {
      setUploadError("Could not read this image file. Try PNG or JPG.");
    };
    img.src = dataUrl;
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      if (!res) return;
      setRawUploadedDataUrl(res);
      processUploadedImage(res, knockoutWhiteBg);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (rawUploadedDataUrl) {
      processUploadedImage(rawUploadedDataUrl, knockoutWhiteBg);
    }
  }, [knockoutWhiteBg, rawUploadedDataUrl, processUploadedImage]);

  const typedPreviewUrl =
    mode === "type" ? renderTypedSignatureDataUrl(typedText, inkColor, typedStyleIdx) : "";

  const resolveCurrentSignatureUrl = (): string => {
    if (mode === "draw") {
      if (strokes.length > 0 && canvasRef.current) {
        return trimTransparentCanvas(canvasRef.current);
      }
      return initialSignatureUrl || "";
    }
    if (mode === "type") {
      return renderTypedSignatureDataUrl(typedText, inkColor, typedStyleIdx);
    }
    return uploadedPreviewUrl || "";
  };

  const hasReadySignature =
    (mode === "draw" && (strokes.length > 0 || Boolean(initialSignatureUrl))) ||
    (mode === "type" && Boolean(typedPreviewUrl)) ||
    (mode === "upload" && Boolean(uploadedPreviewUrl));

  if (!open) return null;

  const handleCommit = (saveAsDefault: boolean) => {
    const url = resolveCurrentSignatureUrl();
    if (!url) return;
    onApply({
      signatureUrl: url,
      signatureLabel: signatureLabel.trim() || "Authorized Signatory",
      saveAsDefault,
    });
  };

  const handleClearOrRemove = () => {
    if (mode === "draw") {
      setStrokes([]);
      if (!initialSignatureUrl) return;
    }
    if (mode === "type") {
      setTypedText("");
      return;
    }
    setRawUploadedDataUrl("");
    setUploadedPreviewUrl("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signature-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 rounded-t-[8px] sm:rounded-[6px] shadow-xl overflow-hidden max-h-[94dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <PenTool className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
            <div className="min-w-0">
              <h3
                id="signature-modal-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate"
              >
                Doctor E-Signature
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Draw on pad, type script, or upload stamp image
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close E-Signature modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Signature input mode"
          className="grid grid-cols-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] px-4"
        >
          {[
            { id: "draw" as const, label: "Draw pad", icon: PenTool },
            { id: "type" as const, label: "Type script", icon: Type },
            { id: "upload" as const, label: "Upload stamp", icon: ImagePlus },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`relative flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "text-zinc-950 dark:text-zinc-100"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {active && (
                  <span className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] bg-zinc-950 dark:bg-zinc-100" />
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto overscroll-contain">
          {/* Ink & Stroke Toolbar for Draw & Type */}
          {mode !== "upload" && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-[4px] px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Ink
                </span>
                {INK_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setInkColor(c.value)}
                    title={c.label}
                    aria-label={c.label}
                    className={`h-5 w-5 rounded-[3px] transition ${
                      inkColor === c.value
                        ? "ring-2 ring-zinc-900 dark:ring-zinc-200 ring-offset-2"
                        : "opacity-80 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>

              {mode === "draw" && (
                <div className="inline-flex rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-x divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
                  {STROKE_WIDTHS.map((w) => (
                    <button
                      key={w.label}
                      type="button"
                      onClick={() => setStrokeWidth(w.value)}
                      className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        strokeWidth === w.value
                          ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                          : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mode: Draw */}
          {mode === "draw" && (
            <div className="space-y-2">
              <div className="relative rounded-[4px] border border-dashed border-zinc-300 dark:border-zinc-700 bg-white print-paper-exempt overflow-hidden">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  style={{ touchAction: "none" }}
                  className="block w-full h-44 sm:h-48 cursor-crosshair select-none"
                />
                {strokes.length === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-zinc-400 px-4 text-center">
                    <PenTool className="h-4 w-4 mb-1 opacity-60" />
                    <p className="text-xs font-medium">
                      Draw signature with finger, stylus, or mouse
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute bottom-4 inset-x-8 border-b border-zinc-200" />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 disabled:opacity-40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleClearOrRemove}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>

                {initialSignatureUrl && strokes.length === 0 && (
                  <div className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 font-medium">
                    <span>Current saved</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={initialSignatureUrl}
                      alt="Current saved signature"
                      className="h-7 max-w-[90px] object-contain border border-zinc-200 rounded-[3px] bg-white px-1 print-paper-exempt"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mode: Type */}
          {mode === "type" && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Signer name
                </label>
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Enter doctor / authorized name..."
                  className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {SCRIPT_FONTS.map((f, idx) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => setTypedStyleIdx(idx)}
                    className={`rounded-[4px] border px-2.5 py-2 text-xs font-medium transition ${
                      typedStyleIdx === idx
                        ? "bg-zinc-950 text-white border-zinc-950 dark:bg-zinc-100 dark:text-zinc-950"
                        : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="rounded-[4px] border border-zinc-200 bg-white p-4 min-h-[112px] flex items-center justify-center print-paper-exempt">
                {typedPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={typedPreviewUrl}
                    alt="Typed signature preview"
                    className="max-h-24 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-zinc-400">Type a name to preview</span>
                )}
              </div>
            </div>
          )}

          {/* Mode: Upload */}
          {mode === "upload" && (
            <div className="space-y-3">
              <label className="flex flex-col items-center justify-center gap-2 rounded-[4px] border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-900/40 px-4 py-6 cursor-pointer hover:border-zinc-500 transition">
                <ImagePlus className="h-5 w-5 text-zinc-500" />
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Choose signature or clinic stamp image
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 text-center">
                  PNG, JPG, WebP, SVG — automatic white background removal supported
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={knockoutWhiteBg}
                  onChange={(e) => setKnockoutWhiteBg(e.target.checked)}
                  className="h-4 w-4 accent-zinc-900"
                />
                Remove white paper background automatically
              </label>

              {uploadError && (
                <p className="text-xs font-medium text-rose-600">{uploadError}</p>
              )}

              {uploadedPreviewUrl && (
                <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white p-3 flex items-center justify-between gap-3 print-paper-exempt">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadedPreviewUrl}
                    alt="Uploaded signature preview"
                    className="max-h-20 max-w-[240px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={handleClearOrRemove}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Signatory Label */}
          <div>
            <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Signatory title below line
            </label>
            <input
              type="text"
              value={signatureLabel}
              onChange={(e) => setSignatureLabel(e.target.value)}
              placeholder="Authorized Signatory"
              className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              Preview:{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {doctorName} ({signatureLabel || "Authorized Signatory"})
              </span>
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {initialSignatureUrl && (
              <button
                type="button"
                disabled={savingDefault}
                onClick={() =>
                  onApply({
                    signatureUrl: "",
                    signatureLabel: signatureLabel.trim() || "Authorized Signatory",
                    saveAsDefault: true,
                  })
                }
                className="inline-flex items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove default
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={!hasReadySignature || savingDefault}
              onClick={() => handleCommit(false)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" />
              Use on this bill
            </button>
            <button
              type="button"
              disabled={!hasReadySignature || savingDefault}
              onClick={() => handleCommit(true)}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-zinc-950 dark:bg-zinc-100 px-3.5 py-2 text-xs font-medium text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" />
              {savingDefault ? "Saving..." : "Save as default"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
