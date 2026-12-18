"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isDanger = tone === "danger";

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      className="fixed inset-0 z-[60] bg-[#080B11]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => !busy && onCancel()}
    >
      <div
        className={`w-full max-w-md bg-white border border-[#080B11]/15 border-t-4 shadow-2xl ${
          isDanger ? "border-t-rose-600" : "border-t-[#FFE600]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center ${
                  isDanger
                    ? "bg-rose-50 text-rose-700 border border-rose-500/25"
                    : "bg-[#FFE600] text-[#080B11]"
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div>
                <h3
                  id="confirm-dialog-title"
                  className="font-display text-base sm:text-lg font-bold text-[#080B11]"
                >
                  {title}
                </h3>
                <p
                  id="confirm-dialog-desc"
                  className="mt-1 text-xs sm:text-sm text-[#475569] leading-relaxed"
                >
                  {description}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              aria-label="ปิดหน้าต่าง"
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#080B11]/15 text-[#475569] hover:border-[#080B11] hover:text-[#080B11] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#080B11]/[0.12] bg-[#F4F4F0]/70 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="border border-[#080B11]/20 bg-white px-4 py-2 font-display text-xs sm:text-sm font-medium text-[#080B11] hover:border-[#080B11] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 px-4 py-2 font-display text-xs sm:text-sm font-semibold disabled:opacity-50 transition-colors ${
              isDanger
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-[#080B11] text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11]"
            }`}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
