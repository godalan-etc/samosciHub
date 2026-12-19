"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Menu, Search, X } from "lucide-react";

export interface EditorialNavItem {
  id: string;
  href: string;
  label: string;
}

interface ChapterTick {
  id: string;
  indexLabel: string;
  label: string;
  pct: number;
}

export const NAV_ITEMS: EditorialNavItem[] = [
  { id: "top", href: "#top", label: "หน้าแรก" },
  { id: "about", href: "#about", label: "เราคือใคร" },
  { id: "members", href: "#members", label: "ทำเนียบสโมสรฯ" },
  { id: "services", href: "#services", label: "เว็บไซต์บริการ" },
  { id: "contact", href: "#contact", label: "ช่องทางติดต่อ" },
];

const FALLBACK_CHAPTER_TICKS: ChapterTick[] = NAV_ITEMS.map((item, idx) => ({
  id: item.id,
  indexLabel: String(idx + 1).padStart(2, "0"),
  label: item.label,
  pct: NAV_ITEMS.length > 1 ? (idx / (NAV_ITEMS.length - 1)) * 100 : 0,
}));

interface NavbarProps {
  activeSectionId: string;
  scrollProgress: number;
  onNavigate: (href: string) => void;
  onOpenCommand?: () => void;
}

export function Navbar({
  activeSectionId,
  scrollProgress,
  onNavigate,
  onOpenCommand,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const railRef = useRef<HTMLDivElement | null>(null);
  const [chapterTicks, setChapterTicks] = useState<ChapterTick[]>(
    FALLBACK_CHAPTER_TICKS
  );
  const [hoverPct, setHoverPct] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });
  const [hoverHighlight, setHoverHighlight] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  useEffect(() => {
    let cancelled = false;
    const updateIndicator = () => {
      if (cancelled) return;
      const targetEl = linkRefs.current[activeSectionId];
      if (!targetEl || targetEl.offsetWidth === 0) {
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      setIndicator({
        left: targetEl.offsetLeft + 12,
        width: Math.max(0, targetEl.offsetWidth - 24),
        visible: true,
      });
    };

    updateIndicator();
    window.addEventListener("resize", updateIndicator, { passive: true });
    document.fonts?.ready.then(updateIndicator).catch(() => {});
    return () => {
      cancelled = true;
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activeSectionId]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  // Measure real section scroll offsets for accurate 5-chapter tick marks
  useEffect(() => {
    const measureTicks = () => {
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (maxScroll <= 0) {
        setChapterTicks((prev) => {
          const changed = prev.some(
            (t, i) => Math.abs(t.pct - FALLBACK_CHAPTER_TICKS[i].pct) > 0.05
          );
          return changed ? FALLBACK_CHAPTER_TICKS : prev;
        });
        return;
      }

      const nextTicks: ChapterTick[] = NAV_ITEMS.map((item, idx) => {
        const indexLabel = String(idx + 1).padStart(2, "0");
        if (item.id === "top") {
          return { id: item.id, indexLabel, label: item.label, pct: 0 };
        }
        const el = document.getElementById(item.id);
        if (!el) {
          return FALLBACK_CHAPTER_TICKS[idx];
        }
        const top = el.getBoundingClientRect().top + window.scrollY - 64;
        const pct = Math.max(0, Math.min(100, (top / maxScroll) * 100));
        return {
          id: item.id,
          indexLabel,
          label: item.label,
          pct: Math.round(pct * 100) / 100,
        };
      });

      setChapterTicks((prev) => {
        const changed = nextTicks.some(
          (t, i) => !prev[i] || Math.abs(t.pct - prev[i].pct) > 0.05
        );
        return changed ? nextTicks : prev;
      });
    };

    measureTicks();
    window.addEventListener("resize", measureTicks, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measureTicks);
      observer.observe(document.body);
    }

    return () => {
      window.removeEventListener("resize", measureTicks);
      observer?.disconnect();
    };
  }, []);

  const clampedProgress = Math.max(0, Math.min(100, scrollProgress));
  const isScrolled = clampedProgress > 1;

  const getChapterAtPct = useCallback(
    (pct: number): ChapterTick => {
      let current = chapterTicks[0];
      for (const tick of chapterTicks) {
        if (tick.pct <= pct + 0.5) {
          current = tick;
        }
      }
      return current;
    },
    [chapterTicks]
  );

  const scrollToPct = useCallback((pct: number, smooth: boolean) => {
    const clamped = Math.max(0, Math.min(100, pct));
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({
      top: (clamped / 100) * maxScroll,
      behavior: smooth && !prefersReduced ? "smooth" : "auto",
    });
  }, []);

  const getPctFromClientX = useCallback((clientX: number) => {
    const rect = railRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    return Math.max(0, Math.min(100, raw));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pct = getPctFromClientX(e.clientX);
    setHoverPct(pct);
    scrollToPct(pct, false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const pct = getPctFromClientX(e.clientX);
    setHoverPct(pct);
    if (isDragging) {
      scrollToPct(pct, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const handlePointerLeave = () => {
    if (!isDragging) {
      setHoverPct(null);
    }
  };

  const handleRailKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        scrollToPct(clampedProgress + 5, true);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        scrollToPct(clampedProgress - 5, true);
        break;
      case "Home":
        e.preventDefault();
        scrollToPct(0, true);
        break;
      case "End":
        e.preventDefault();
        scrollToPct(100, true);
        break;
    }
  };

  const displayPct =
    isDragging && hoverPct !== null ? hoverPct : clampedProgress;
  const isRailActive = hoverPct !== null || isDragging;
  const activeChapter = getChapterAtPct(displayPct);
  const hoverChapter =
    hoverPct !== null ? getChapterAtPct(hoverPct) : activeChapter;

  const navLinks = NAV_ITEMS.filter((item) => item.id !== "top");

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(href);
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 border-b border-[var(--border-light)] bg-[#F4F4F0]/[0.96] text-[var(--ink-primary)] backdrop-blur-md transition-shadow duration-200 ${
        isScrolled ? "shadow-[0_6px_24px_rgba(8,11,17,0.08)]" : ""
      }`}
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <div className="flex h-16 items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => handleNavClick(e, "#top")}
            className="flex items-center shrink-0 hover:opacity-80 transition-opacity duration-150"
          >
            <img
              src="/assets/logo-text.svg"
              alt="สโมสรนักศึกษาคณะวิทยาศาสตร์ ม.อ."
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </a>

          {/* Zone 2: Right-Aligned 4-Chapter Editorial Links & Quick Search */}
          <div className="flex items-center justify-end gap-2 md:gap-6">
            <nav
              ref={navRef}
              aria-label="เมนูหลัก"
              onMouseLeave={() =>
                setHoverHighlight((prev) => ({ ...prev, visible: false }))
              }
              className="relative hidden md:flex items-center gap-1.5 lg:gap-3"
            >
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${hoverHighlight.left}px, 0, 0)`,
                  width: `${hoverHighlight.width}px`,
                }}
                className={`pointer-events-none absolute inset-y-0.5 left-0 bg-[#080B11]/[0.06] transition-[transform,width,opacity] duration-200 motion-reduce:transition-none ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                  hoverHighlight.visible ? "opacity-100" : "opacity-0"
                }`}
              />

              {navLinks.map((item) => {
                const isActive = item.id === activeSectionId;
                return (
                  <a
                    key={item.href}
                    ref={(el) => {
                      linkRefs.current[item.id] = el;
                    }}
                    href={item.href}
                    aria-current={isActive ? "location" : undefined}
                    onMouseEnter={(e) =>
                      setHoverHighlight({
                        left: e.currentTarget.offsetLeft,
                        width: e.currentTarget.offsetWidth,
                        visible: true,
                      })
                    }
                    onFocus={(e) =>
                      setHoverHighlight({
                        left: e.currentTarget.offsetLeft,
                        width: e.currentTarget.offsetWidth,
                        visible: true,
                      })
                    }
                    onBlur={() =>
                      setHoverHighlight((prev) => ({ ...prev, visible: false }))
                    }
                    onClick={(e) => handleNavClick(e, item.href)}
                    className={`relative z-10 px-3 py-2 font-display text-sm transition-colors duration-150 ${
                      isActive
                        ? "font-semibold text-[var(--ink-primary)]"
                        : "font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}

              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${indicator.left}px, 0, 0)`,
                  width: `${indicator.width}px`,
                }}
                className={`pointer-events-none absolute bottom-0 left-0 h-[2px] bg-[var(--ink-primary)] transition-[transform,width,opacity] duration-300 motion-reduce:transition-none ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
                  indicator.visible ? "opacity-100" : "opacity-0"
                }`}
              />
            </nav>

            {onOpenCommand && (
              <>
                <button
                  type="button"
                  onClick={onOpenCommand}
                  aria-label="ค้นหาบริการหรือสมาชิก (Ctrl+K)"
                  className="hidden md:inline-flex min-h-[36px] items-center gap-2 border border-[#080B11]/20 bg-white px-3 py-1.5 text-xs font-mono text-[var(--ink-secondary)] hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)] transition-colors duration-150"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Ctrl+K</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCommand}
                  aria-label="ค้นหาบริการหรือสมาชิก"
                  className="md:hidden inline-flex h-11 w-11 items-center justify-center border border-[#080B11]/15 bg-white text-[var(--ink-primary)] hover:border-[var(--ink-primary)] active:scale-95 transition-[transform,border-color,background-color] duration-150"
                >
                  <Search className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "ปิดเมนู" : "เปิดเมนู"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              className="md:hidden inline-flex h-11 w-11 items-center justify-center border border-[#080B11]/15 bg-white text-[var(--ink-primary)] hover:border-[var(--ink-primary)] active:scale-95 transition-[transform,border-color,background-color] duration-150"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Architectural Scrubber Rail */}
      <div
        ref={railRef}
        role="slider"
        tabIndex={0}
        aria-label="แถบความคืบหน้าการอ่านหน้าเว็บ"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(displayPct)}
        aria-valuetext={`${Math.round(displayPct)}% — ${activeChapter.label}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onKeyDown={handleRailKeyDown}
        className="relative w-full h-[3px] select-none touch-none"
      >
        {/* Expanded invisible hit-zone for desktop pointer scrubbing */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute -top-2 -bottom-2.5 inset-x-0 cursor-ew-resize"
        />

        {/* Visual Track */}
        <div
          className={`relative w-full bg-[#080B11]/10 transition-[height] duration-150 ${
            isRailActive ? "h-[5px]" : "h-[3px]"
          }`}
        >
          {/* Active GPU Fill Bar */}
          <div
            className={`h-full w-full origin-left bg-gradient-to-r from-[#D9A800] via-[#F2C900] to-[#FFE600] ${
              isDragging
                ? "transition-none"
                : "transition-transform duration-75"
            }`}
            style={{
              transform: `scaleX(${(displayPct / 100).toFixed(4)})`,
            }}
          />

          {/* 5-Chapter Calibration Tick Marks */}
          {chapterTicks
            .filter((tick) => tick.pct > 0 && tick.pct < 99.5)
            .map((tick) => {
              const isPassed = displayPct >= tick.pct - 0.5;
              return (
                <span
                  key={tick.id}
                  aria-hidden="true"
                  style={{ left: `${tick.pct}%` }}
                  className={`pointer-events-none absolute -top-[2px] h-[7px] w-[1px] transition-colors duration-150 ${
                    isPassed ? "bg-[#9A7400]" : "bg-[#080B11]/20"
                  }`}
                />
              );
            })}

          {/* Ghost Hover Crosshair */}
          {hoverPct !== null && !isDragging && (
            <span
              aria-hidden="true"
              style={{ left: `${hoverPct}%` }}
              className="pointer-events-none absolute -top-[3px] h-[9px] w-[1px] bg-[#B88C00]/80"
            />
          )}

          {/* Sharp Black/Yellow Square Scan Head */}
          <span
            aria-hidden="true"
            style={{
              left: `clamp(4px, ${displayPct}%, calc(100% - 4px))`,
            }}
            className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-none bg-[var(--bg-ink)] border-[1.5px] border-[var(--accent)] shadow-[0_0_0_1px_rgba(8,11,17,0.35)] transition-[width,height] duration-150 ${
              isRailActive ? "h-[9px] w-[9px]" : "h-[7px] w-[7px]"
            }`}
          />
        </div>

        {/* Clamped Floating Hover / Scrub Tooltip */}
        {hoverPct !== null && !mobileOpen && (
          <div
            aria-hidden="true"
            style={{
              left: `clamp(76px, ${hoverPct}%, calc(100% - 76px))`,
            }}
            className="pointer-events-none absolute top-full mt-2.5 z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-2 whitespace-nowrap border border-white/15 bg-[var(--bg-ink)] px-2.5 py-1 text-white shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
              <span className="font-mono text-[10px] font-bold text-[var(--accent)]">
                {hoverChapter.indexLabel}
              </span>
              <span className="font-display text-xs font-medium text-white">
                {hoverChapter.label}
              </span>
              <span className="text-white/35">·</span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-[var(--accent)]">
                {Math.round(hoverPct)}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-30 bg-[#080B11]/40 md:hidden"
          />
          <div
            id="mobile-nav-drawer"
            className="relative z-40 md:hidden border-t border-[var(--border-light)] bg-white"
          >
            <div className="px-5 py-4 space-y-1.5">
              {navLinks.map((item, idx) => {
                const isActive = item.id === activeSectionId;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "location" : undefined}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className={`flex min-h-[44px] items-center justify-between px-3 py-2.5 font-display text-sm transition-colors duration-150 ${
                      isActive
                        ? "bg-[var(--accent)] text-[var(--ink-primary)] font-semibold"
                        : "text-[var(--ink-primary)] hover:bg-[var(--bg-paper)]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          isActive
                            ? "text-[var(--ink-primary)]"
                            : "text-[var(--ink-secondary)]"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{item.label}</span>
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
