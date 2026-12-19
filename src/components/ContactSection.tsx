"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Instagram,
  MessageCircle,
  Share2,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { KineticHeading } from "@/components/MotionPrimitives";
import { ScrollReveal } from "@/components/ScrollReveal";
import { triggerSparkBurst } from "@/lib/spark-burst";
import { SiteConfig } from "@/types/hub";

interface ContactSectionProps {
  config: SiteConfig;
}

export function ContactSection({ config }: ContactSectionProps) {
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    config.lineBatches[0]?.id || ""
  );
  const [customBatchXX, setCustomBatchXX] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectedBatch = useMemo(() => {
    return (
      config.lineBatches.find((b) => b.id === selectedBatchId) ||
      config.lineBatches[0] ||
      null
    );
  }, [config.lineBatches, selectedBatchId]);

  const trimmedCustomBatch = customBatchXX.trim();

  const matchedCustomBatch = useMemo(() => {
    if (!trimmedCustomBatch) return null;
    const normalized = trimmedCustomBatch.toLowerCase();
    return (
      config.lineBatches.find(
        (b) =>
          b.batchNumber.trim().toLowerCase() === normalized ||
          b.lineId.trim().toLowerCase() === normalized ||
          b.lineId.trim().toLowerCase() === `sci psu ${normalized}`
      ) || null
    );
  }, [config.lineBatches, trimmedCustomBatch]);

  const isUnlistedCustomBatch = Boolean(
    trimmedCustomBatch && !matchedCustomBatch
  );

  const effectiveLineLabel = matchedCustomBatch
    ? matchedCustomBatch.lineId
    : trimmedCustomBatch
      ? `SCI PSU ${trimmedCustomBatch}`
      : selectedBatch?.lineId || config.lineTitle;

  const effectiveLineDescription = matchedCustomBatch
    ? matchedCustomBatch.description
    : trimmedCustomBatch
      ? `ช่องทางติดต่อทางไลน์สำหรับนักศึกษาวิทยาศาสตร์ รุ่น ${trimmedCustomBatch} (รุ่นนี้ยังไม่มีลิงก์ตรง — คัดลอกชื่อไลน์แล้วค้นหาในแอป LINE ได้เลย)`
      : selectedBatch?.description || config.lineSubtitle;

  const effectiveLineUrl = isUnlistedCustomBatch
    ? null
    : matchedCustomBatch?.lineUrl || selectedBatch?.lineUrl || "https://line.me";

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      setCopiedId(id);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <footer
      id="contact"
      aria-label="ช่องทางติดต่อสโมสรนักศึกษาและส่วนท้ายเว็บไซต์"
      className="scroll-mt-16 relative overflow-hidden w-full bg-[var(--bg-paper)] bg-architectural-grid text-[var(--ink-primary)] border-t border-[var(--border-light)]"
    >
      {/* Light Architectural Contact Finale */}
      <div className="relative z-10 mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12 pt-20 sm:pt-24 pb-16 sm:pb-20 space-y-8">
        <ScrollReveal className="max-w-2xl space-y-2.5">
          <KineticHeading
            as="h2"
            text="ช่องทางติดต่อสโมสรนักศึกษา"
            className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.025em] text-[var(--ink-primary)]"
          />
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            เลือกติดต่อผ่านช่องทางที่สะดวก เรียงลำดับตามความเร็วในการตอบกลับ
            เพื่อการประสานงานและช่วยเหลือที่รวดเร็วที่สุด
          </p>
        </ScrollReveal>

        {/* 7:5 Editorial Contact Bento: Primary Dark LINE Card + Stacked IG & FB Cards */}
        <ScrollReveal variant="shutter" delayMs={80}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch select-text">
            {/* 1. Primary Channel (Left 7 cols) — Dark LINE : SCI PSU XX Card */}
            <div className="lg:col-span-7 border border-[var(--bg-ink)] border-t-[3px] border-t-[var(--accent)] bg-[var(--bg-ink)] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                {/* Row 1: Header + Response SLA */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--accent)] text-[var(--ink-primary)]">
                      <MessageCircle className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                        LINE : {config.lineTitle}
                      </h3>
                      <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                        {config.lineSubtitle}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1.5 bg-[var(--accent)] px-3 py-1 font-display text-xs font-semibold text-[var(--ink-primary)]">
                    <Zap className="h-3.5 w-3.5" />
                    <span>{config.lineResponseTime}</span>
                  </span>
                </div>

                {/* Row 2: 1-Row Preset Batch Buttons + Full-Width Custom Batch Bar */}
                <div>
                  <div
                    role="group"
                    aria-label="เลือกรุ่นวิทยาศาสตร์ที่เข้าเรียน"
                    className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2"
                  >
                    {config.lineBatches.map((batch) => {
                      const active = matchedCustomBatch
                        ? matchedCustomBatch.id === batch.id
                        : !trimmedCustomBatch && batch.id === selectedBatch?.id;
                      return (
                        <button
                          key={batch.id}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            triggerSparkBurst(e);
                            setCustomBatchXX("");
                            setSelectedBatchId(batch.id);
                          }}
                          className={`w-full sm:w-auto sm:flex-1 sm:min-w-fit min-h-[42px] px-3 py-2 text-center font-display text-xs font-semibold whitespace-nowrap border active:scale-[0.98] transition-[transform,background-color,color,border-color] duration-150 ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--ink-primary)]"
                              : "border-white/15 bg-white/[0.06] text-slate-200 hover:border-[var(--accent)] hover:text-white"
                          }`}
                        >
                          {batch.title}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className={`mt-2.5 flex items-center border bg-[var(--bg-surface)] transition-colors duration-150 ${
                      trimmedCustomBatch
                        ? "border-[var(--accent)]"
                        : "border-white/15 focus-within:border-[var(--accent)]"
                    }`}
                  >
                    <label
                      htmlFor="custom-batch-xx"
                      className="shrink-0 border-r border-white/15 bg-white/[0.04] px-3 py-2.5 font-mono text-xs text-slate-300 select-none"
                    >
                      รุ่นอื่น · SCI PSU
                    </label>
                    <input
                      id="custom-batch-xx"
                      type="text"
                      value={customBatchXX}
                      onChange={(e) => setCustomBatchXX(e.target.value)}
                      placeholder="พิมพ์เลขรุ่น เช่น 55, 60..."
                      aria-label="พิมพ์เลขรุ่นวิทยาศาสตร์อื่น"
                      className="flex-1 min-w-0 min-h-[40px] bg-transparent px-3 py-2 text-xs font-medium text-white placeholder:text-slate-400 focus:outline-none focus-visible:shadow-none"
                    />
                    {customBatchXX.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCustomBatchXX("")}
                        aria-label="ล้างเลขรุ่นที่พิมพ์"
                        className="shrink-0 mr-1.5 flex h-7 w-7 items-center justify-center text-slate-400 hover:text-[var(--accent)] transition-colors duration-150"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 3: Selected Channel Sub-panel & Actions */}
              <div className="border border-white/15 bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
                <div
                  key={effectiveLineLabel}
                  className="min-w-0 space-y-1 animate-batch-swap"
                >
                  <p className="font-mono text-base sm:text-lg font-bold text-white">
                    {effectiveLineLabel}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {effectiveLineDescription}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {effectiveLineUrl ? (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          triggerSparkBurst(e);
                          copyText(effectiveLineLabel, "line-batch");
                        }}
                        className="inline-flex min-h-[44px] sm:h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 border border-white/20 bg-white/[0.05] px-4 font-display text-xs font-medium text-white hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.97] transition-[transform,border-color,color] duration-150"
                      >
                        {copiedId === "line-batch" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[var(--accent)] animate-copy-pop" />
                            <span>คัดลอกแล้ว</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>คัดลอก</span>
                          </>
                        )}
                      </button>

                      <a
                        href={effectiveLineUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex min-h-[44px] sm:h-10 flex-1 sm:flex-none items-center justify-center gap-2 bg-[var(--accent)] px-5 font-display text-xs sm:text-sm font-semibold text-[var(--ink-primary)] hover:bg-white active:scale-[0.98] transition-[transform,background-color] duration-150"
                      >
                        <span>ติดต่อทาง LINE</span>
                        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </a>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        triggerSparkBurst(e);
                        copyText(effectiveLineLabel, "line-batch");
                      }}
                      className="group inline-flex min-h-[44px] sm:h-10 w-full sm:w-auto items-center justify-center gap-2 bg-[var(--accent)] px-5 font-display text-xs sm:text-sm font-semibold text-[var(--ink-primary)] hover:bg-white active:scale-[0.98] transition-[transform,background-color] duration-150"
                    >
                      {copiedId === "line-batch" ? (
                        <>
                          <Check className="h-4 w-4 animate-copy-pop" />
                          <span>คัดลอกแล้ว — ค้นหาใน LINE</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          <span>คัดลอกชื่อไลน์เพื่อค้นหา</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Secondary Channels (Right 5 cols) — Separate Stacked Instagram & Facebook Cards */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              {/* Instagram : samosci.psu_official */}
              <div className="flex-1 border border-[var(--border-light)] bg-[var(--bg-card)] p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[var(--ink-primary)] transition-colors duration-150">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--bg-ink)] text-[var(--accent)]">
                        <Instagram className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs text-[var(--ink-secondary)]">
                          Instagram
                        </p>
                        <h3 className="font-mono text-base font-bold text-[var(--ink-primary)] break-all">
                          {config.igHandle}
                        </h3>
                      </div>
                    </div>

                    <span className="inline-flex w-fit items-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-paper)] px-2.5 py-1 font-display text-xs font-medium text-[var(--ink-primary)]">
                      <Clock className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                      <span>{config.igResponseTime}</span>
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                    ติดตามข่าวสาร ภาพบรรยากาศกิจกรรม รีแคปโครงการ และทักข้อความ DM
                    สอบถามข้อมูลทั่วไปได้ตลอดเวลา
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[var(--border-light)] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      triggerSparkBurst(e);
                      copyText(config.igHandle, "ig-handle");
                    }}
                    aria-label="คัดลอกชื่อ Instagram"
                    className="inline-flex min-h-[44px] sm:h-10 flex-1 sm:flex-none shrink-0 items-center justify-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3 font-display text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] active:scale-[0.97] transition-[transform,border-color,color] duration-150"
                  >
                    {copiedId === "ig-handle" ? (
                      <>
                        <Check className="h-3.5 w-3.5 animate-copy-pop" />
                        <span>คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>คัดลอก</span>
                      </>
                    )}
                  </button>

                  <a
                    href={config.igUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex min-h-[44px] sm:h-10 flex-1 sm:flex-none items-center justify-center gap-2 bg-[var(--bg-ink)] px-4 font-display text-xs font-semibold text-white hover:bg-[var(--accent)] hover:text-[var(--ink-primary)] active:scale-[0.98] transition-[transform,background-color,color] duration-150"
                  >
                    <span>เปิด Instagram</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </div>
              </div>

              {/* Facebook : SCIstudentPSU */}
              <div className="flex-1 border border-[var(--border-light)] bg-[var(--bg-card)] p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[var(--ink-primary)] transition-colors duration-150">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--bg-ink)] text-[var(--accent)]">
                        <Share2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs text-[var(--ink-secondary)]">
                          Facebook Page
                        </p>
                        <h3 className="font-mono text-base font-bold text-[var(--ink-primary)] break-all">
                          {config.fbName}
                        </h3>
                      </div>
                    </div>

                    <span className="inline-flex w-fit items-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-paper)] px-2.5 py-1 font-display text-xs font-medium text-[var(--ink-primary)]">
                      <Clock className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                      <span>{config.fbResponseTime}</span>
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                    ประกาศอย่างเป็นทางการ กำหนดการโครงการ เอกสารประชาสัมพันธ์
                    และติดต่อประสานงานผ่าน Inbox เพจ
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[var(--border-light)] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      triggerSparkBurst(e);
                      copyText(config.fbName, "fb-name");
                    }}
                    aria-label="คัดลอกชื่อ Facebook"
                    className="inline-flex min-h-[44px] sm:h-10 flex-1 sm:flex-none shrink-0 items-center justify-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3 font-display text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] active:scale-[0.97] transition-[transform,border-color,color] duration-150"
                  >
                    {copiedId === "fb-name" ? (
                      <>
                        <Check className="h-3.5 w-3.5 animate-copy-pop" />
                        <span>คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>คัดลอก</span>
                      </>
                    )}
                  </button>

                  <a
                    href={config.fbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex min-h-[44px] sm:h-10 flex-1 sm:flex-none items-center justify-center gap-2 bg-[var(--bg-ink)] px-4 font-display text-xs font-semibold text-white hover:bg-[var(--accent)] hover:text-[var(--ink-primary)] active:scale-[0.98] transition-[transform,background-color,color] duration-150"
                  >
                    <span>เปิด Facebook</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        <span className="sr-only" role="status" aria-live="polite">
          {copiedId ? "คัดลอกข้อความเรียบร้อยแล้ว" : ""}
        </span>
      </div>

      {/* Dark Navy-Slate Blueprint Footer Bar (ONLY place with Admin Backend link) */}
      <div className="relative z-10 w-full bg-[var(--bg-surface)] bg-architectural-grid-dark text-[var(--ink-on-dark)] border-t-2 border-[var(--accent)]">
        <div className="mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12 pt-6 pb-20 sm:py-7 sm:pr-20 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/logo-text-white.svg"
              alt="SAMO SCI PSU"
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
            />
            <div className="border-l border-[#FFE600]/35 pl-3.5">
              <p className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                สโมสรนักศึกษาคณะวิทยาศาสตร์
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตหาดใหญ่
              </p>
            </div>
          </div>

          <Link
            href="/admin"
            data-magnetic="true"
            className="group inline-flex min-h-[42px] items-center gap-2 border border-white/20 bg-[var(--bg-ink)] px-4 py-2 font-display text-xs font-semibold text-slate-300 hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.98] transition-[transform,background-color,color,border-color] duration-150 shrink-0"
          >
            <ShieldCheck className="h-4 w-4 text-slate-400 group-hover:text-[var(--accent)] transition-transform duration-200 group-hover:scale-110" />
            <span>ระบบหลังบ้าน</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
