"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Atom,
  Compass,
  Megaphone,
  RotateCcw,
  Shield,
  Sparkles,
} from "lucide-react";
import { KineticHeading } from "@/components/MotionPrimitives";
import {
  PLAZA_LANDMARKS,
  PlazaBlueprintMap,
} from "@/components/PlazaBlueprintMap";
import { ScienceConstellation } from "@/components/ScienceConstellation";
import { AnimatedCounter, ScrollReveal } from "@/components/ScrollReveal";
import { SiteConfig } from "@/types/hub";

const BscBuilding3D = dynamic(
  () => import("@/components/BscBuilding3D").then((m) => m.BscBuilding3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[350px] sm:h-[440px] lg:h-[530px] flex items-center justify-center lg:justify-end">
        <img
          src="/assets/bsc-blueprint.webp"
          alt="ภาพเส้นสายสถาปัตยกรรมอาคารศูนย์วิทยาศาสตร์ คณะวิทยาศาสตร์ ม.อ."
          className="w-full max-w-xl h-auto max-h-[34vh] sm:max-h-[44vh] lg:max-h-[54vh] object-contain mix-blend-multiply opacity-90 select-none"
        />
      </div>
    ),
  }
);

function renderMissionIcon(iconName: string, isActive: boolean) {
  const colorClass = `h-5 w-5 transition-colors duration-200 ${
    isActive
      ? "text-[var(--accent)]"
      : "text-slate-400 group-hover:text-white"
  }`;
  switch (iconName) {
    case "sparkles":
      return <Sparkles className={colorClass} />;
    case "shield":
      return <Shield className={colorClass} />;
    case "atom":
      return <Atom className={colorClass} />;
    case "megaphone":
      return <Megaphone className={colorClass} />;
    default:
      return <Compass className={colorClass} />;
  }
}

const MISSION_HIGHLIGHT_TAGS: Record<string, string[]> = {
  sparkles: ["รับน้องใหม่", "ค่ายวิทยาศาสตร์", "กีฬาสี & เทศกาล"],
  shield: ["ทุนฉุกเฉิน", "ยืมอุปกรณ์", "สวัสดิการนักศึกษา"],
  atom: ["คลังสรุป & แนวข้อสอบ", "ติวเสริมรายวิชา", "เวิร์กช็อปทักษะ"],
  megaphone: ["รับฟังข้อเสนอแนะ", "ประสานงานคณะ", "บริการออนไลน์"],
};

const FALLBACK_MISSION_TAGS: string[][] = [
  MISSION_HIGHLIGHT_TAGS.sparkles,
  MISSION_HIGHLIGHT_TAGS.shield,
  MISSION_HIGHLIGHT_TAGS.atom,
  MISSION_HIGHLIGHT_TAGS.megaphone,
];

function getMissionTags(icon: string, idx: number): string[] {
  return (
    MISSION_HIGHLIGHT_TAGS[icon] ??
    FALLBACK_MISSION_TAGS[idx % FALLBACK_MISSION_TAGS.length]
  );
}

interface IntroOverlayProps {
  runKey: number;
  onSkip: () => void;
}

export function IntroOverlay({ runKey, onSkip }: IntroOverlayProps) {
  const skipBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => {
      skipBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onSkip]);

  return (
    <div
      key={runKey}
      role="dialog"
      aria-modal="true"
      aria-label="อินโทรเปิดตัว SAMO SCI 69"
      className="fixed inset-0 z-50 bg-[var(--bg-ink)] bg-architectural-grid-dark flex items-center justify-center overflow-hidden animate-intro-overlay motion-reduce:hidden"
    >
      {/* Subtle White Center Crosshairs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] -translate-y-1/2 bg-white/[0.06]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 w-[1px] -translate-x-1/2 bg-white/[0.06]"
      />

      {/* Horizontal White Scan Sweep */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="h-full w-full animate-cad-intro-scan">
          <div className="h-20 w-full border-t border-white/25 bg-gradient-to-b from-white/[0.06] to-transparent" />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="relative flex flex-col items-center justify-center px-6"
      >
        <img
          src="/assets/logo-notext-white.svg"
          alt=""
          className="w-60 sm:w-80 md:w-[420px] h-auto object-contain animate-logo-zoom select-none"
        />
      </div>

      <button
        ref={skipBtnRef}
        type="button"
        onClick={onSkip}
        className="group absolute bottom-6 right-6 inline-flex min-h-[44px] items-center gap-2 border border-white/20 bg-[var(--bg-surface)] px-4 py-2.5 font-display text-xs text-[var(--ink-on-dark-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.98] transition-[transform,color,border-color] duration-200"
      >
        <span>ข้ามอินโทร</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
      </button>
    </div>
  );
}

interface CoverSlideProps {
  config: SiteConfig;
  introDone: boolean;
  onSelectSection: (href: string) => void;
  onReplayIntro: () => void;
}

export function CoverSlide({
  config,
  introDone,
  onSelectSection,
  onReplayIntro,
}: CoverSlideProps) {
  return (
    <section
      id="top"
      aria-label="หน้าแรก สโมสรนักศึกษาคณะวิทยาศาสตร์"
      className="min-h-[100dvh] w-full bg-[var(--bg-paper)] bg-architectural-grid text-[var(--ink-primary)] flex flex-col justify-between pt-20 sm:pt-24 pb-8"
    >
      <div className="mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12 my-auto py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-10 lg:gap-14 items-center">
          <div className="space-y-5 sm:space-y-6 min-w-0">
            <span
              aria-hidden="true"
              className={`block h-[3px] w-16 bg-[var(--accent)] origin-left transition-transform duration-700 ease-out motion-reduce:transition-none motion-reduce:scale-x-100 ${
                introDone ? "scale-x-100" : "scale-x-0"
              }`}
            />

            <div className="overflow-hidden">
              <h1
                className={`font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--ink-primary)] transition-[transform,opacity] duration-700 ease-out delay-75 motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
                  introDone
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-[105%]"
                }`}
              >
                {config.heroTitle}
              </h1>
            </div>

            <p
              className={`max-w-[54ch] text-base sm:text-lg lg:text-xl text-[var(--ink-secondary)] leading-relaxed transition-[transform,opacity] duration-700 ease-out delay-150 motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
                introDone
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-4"
              }`}
            >
              {config.heroTagline}
            </p>

            <div
              className={`pt-2 flex flex-wrap items-center gap-3 transition-[transform,opacity] duration-700 ease-out delay-200 motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
                introDone
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-4"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectSection("#services")}
                className="group relative overflow-hidden inline-flex min-h-[46px] items-stretch border border-[var(--bg-ink)] bg-[var(--bg-ink)] text-white active:scale-[0.98] transition-transform duration-150"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[var(--accent)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-200 ease-out motion-reduce:transition-none"
                />
                <span className="relative z-10 inline-flex items-center px-5 py-3 font-display text-sm font-semibold text-white group-hover:text-[var(--ink-primary)] transition-colors duration-200">
                  เข้าดูเว็บไซต์บริการ
                </span>
                <span className="relative z-10 inline-flex items-center justify-center bg-[var(--accent)] text-[var(--ink-primary)] border-l border-[#080B11]/15 px-3.5 py-3">
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectSection("#contact")}
                className="group relative overflow-hidden inline-flex min-h-[46px] items-center border border-[var(--bg-ink)] bg-[var(--bg-card)] px-5 py-3 font-display text-sm font-semibold text-[var(--ink-primary)] active:scale-[0.98] transition-transform duration-150"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[var(--bg-ink)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-200 ease-out motion-reduce:transition-none"
                />
                <span className="relative z-10 inline-flex items-center gap-2 group-hover:text-white transition-colors duration-200">
                  <span>ติดต่อสโมสรฯ</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </button>
            </div>
          </div>

          <div
            className={`relative min-w-0 w-full flex items-center justify-center lg:justify-end transition-opacity duration-700 ease-out delay-200 motion-reduce:transition-none motion-reduce:opacity-100 ${
              introDone ? "opacity-100" : "opacity-0"
            }`}
          >
            {/* Concentric Rotating Architectural Typography Vortex */}
            <svg
              aria-hidden="true"
              viewBox="0 0 460 460"
              className="pointer-events-none select-none absolute inset-0 m-auto lg:ml-auto lg:mr-4 w-[320px] sm:w-[420px] lg:w-[490px] max-w-full aspect-square"
            >
              <defs>
                <path
                  id="vortex-outer-ring"
                  d="M 230,230 m -208,0 a 208,208 0 1,1 416,0 a 208,208 0 1,1 -416,0"
                />
                <path
                  id="vortex-inner-ring"
                  d="M 230,230 m -166,0 a 166,166 0 1,1 332,0 a 166,166 0 1,1 -332,0"
                />
              </defs>
              <g className="animate-vortex-cw">
                <text
                  fill="rgba(8, 11, 17, 0.14)"
                  className="font-mono text-[10px] font-semibold tracking-[0.26em] uppercase"
                >
                  <textPath href="#vortex-outer-ring" startOffset="0%">
                    SAMO SCI 69 · FACULTY OF SCIENCE · PRINCE OF SONGKLA UNIVERSITY · HAT YAI ·{" "}
                  </textPath>
                </text>
              </g>
              <g className="animate-vortex-ccw">
                <text
                  fill="rgba(8, 11, 17, 0.10)"
                  className="font-mono text-[9.5px] font-medium tracking-[0.24em] uppercase"
                >
                  <textPath href="#vortex-inner-ring" startOffset="0%">
                    01 PUMPKIN BUILDING · 02 OCTAGON PLAZA · 03 SCIENCE HUB · SAMO SCI 69 ·{" "}
                  </textPath>
                </text>
              </g>
            </svg>

            <div className="relative z-10 w-full">
              <BscBuilding3D introDone={introDone} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Editorial Footnote */}
      <div className="mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12">
        <span
          aria-hidden="true"
          className={`block h-[1px] w-full bg-[var(--border-light)] origin-left transition-transform duration-700 ease-out delay-300 motion-reduce:transition-none motion-reduce:scale-x-100 ${
            introDone ? "scale-x-100" : "scale-x-0"
          }`}
        />
        <div className="pt-5 flex flex-wrap items-center justify-between gap-4">
          <p className="font-display text-xs sm:text-sm text-[var(--ink-secondary)]">
            {config.heroSubtitle}
          </p>

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onReplayIntro}
              className="group inline-flex items-center gap-1.5 font-display text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-150"
            >
              <RotateCcw className="h-3 w-3 transition-transform duration-300 group-hover:-rotate-90" />
              <span>รีเพลย์อินโทร</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSection("#about")}
              className="group inline-flex items-center gap-2 font-display text-xs sm:text-sm font-medium text-[var(--ink-primary)] hover:underline underline-offset-4 active:scale-[0.98] transition-transform duration-150"
            >
              <span>เลื่อนลงเพื่อดูเพิ่มเติม</span>
              <ArrowDown className="h-3.5 w-3.5 animate-arrow-bob transition-transform duration-200 group-hover:translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

interface WhoWeAreSlideProps {
  config: SiteConfig;
  memberCount: number;
  serviceCount: number;
}

export function WhoWeAreSlide({
  config,
  memberCount,
  serviceCount,
}: WhoWeAreSlideProps) {
  const [activeLandmarkId, setActiveLandmarkId] = useState<string>(
    PLAZA_LANDMARKS[0].id
  );
  const [manualMapSelectTick, setManualMapSelectTick] = useState(0);
  const [activeMissionIdx, setActiveMissionIdx] = useState<number | null>(0);

  const handleSelectLandmarkByButton = (id: string) => {
    setActiveLandmarkId(id);
    setManualMapSelectTick((prev) => prev + 1);
  };

  const handleMissionClick = (idx: number) => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;
    setActiveMissionIdx((prev) => {
      if (isMobile && prev === idx) return null;
      return idx;
    });
  };

  const handleMissionPointerMove = (
    e: React.PointerEvent<HTMLElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <section
      id="about"
      aria-label="เราคือใครและพันธกิจสโมสรนักศึกษา"
      className="scroll-mt-16 relative overflow-hidden w-full bg-[var(--bg-ink)] bg-architectural-grid-dark text-[var(--ink-on-dark)] border-t border-white/15"
    >
      <ScienceConstellation className="opacity-65" />

      {/* Dark Contrast Chapter: Who We Are + What We Do */}
      <div className="relative z-10 mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12 py-20 sm:py-28 space-y-16 sm:space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-10 lg:gap-14 items-center">
          <div className="space-y-5 min-w-0">
            <KineticHeading
              as="h2"
              text={config.whoWeAreTitle}
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.025em] text-white leading-[1.15]"
            />

            <ScrollReveal delayMs={80}>
              <p className="font-display text-lg sm:text-xl font-medium text-[var(--accent)] leading-snug [text-wrap:balance]">
                {config.whoWeAreSubtitle}
              </p>
            </ScrollReveal>

            <ScrollReveal delayMs={150}>
              <p className="max-w-[60ch] text-base sm:text-[17px] text-[var(--ink-on-dark-muted)] leading-[1.75] select-text">
                {config.whoWeAreDescription}
              </p>
            </ScrollReveal>

            {/* Open Swiss Editorial Metrics */}
            <ScrollReveal delayMs={200}>
              <div className="grid grid-cols-3 border-y border-white/15 py-5 gap-4 sm:gap-6">
                <div>
                  <p className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-[var(--accent)]">
                    <AnimatedCounter target={69} durationMs={900} />
                  </p>
                  <p className="mt-1 font-display text-xs text-slate-400">
                    วาระปีการศึกษา
                  </p>
                </div>
                <div>
                  <p className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    <AnimatedCounter target={memberCount} durationMs={800} />
                  </p>
                  <p className="mt-1 font-display text-xs text-slate-400">
                    สมาชิกทำเนียบฯ
                  </p>
                </div>
                <div>
                  <p className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    <AnimatedCounter target={serviceCount} durationMs={700} />
                  </p>
                  <p className="mt-1 font-display text-xs text-slate-400">
                    บริการออนไลน์
                  </p>
                </div>
              </div>
            </ScrollReveal>

            {/* Synced Blueprint Landmark Quick-Selectors */}
            <ScrollReveal delayMs={240}>
              <div className="space-y-2 pt-1">
                <p className="font-display text-xs text-slate-400">
                  สำรวจพื้นที่คณะวิทยาศาสตร์ (คลิกหรือชี้จุดบนแผนผัง):
                </p>
                <div
                  role="group"
                  aria-label="เลือกจุดสำคัญบนแบบแปลนคณะวิทยาศาสตร์"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  {PLAZA_LANDMARKS.map((landmark) => {
                    const active = landmark.id === activeLandmarkId;
                    return (
                      <button
                        key={landmark.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectLandmarkByButton(landmark.id)}
                        className={`inline-flex min-h-[44px] items-center justify-start gap-2 border px-3 py-2 text-left font-display text-xs active:scale-[0.98] transition-[transform,background-color,color,border-color] duration-150 ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--ink-primary)] font-semibold"
                            : "border-[var(--border-dark)] bg-[var(--bg-surface)] text-slate-200 hover:border-white/45 hover:text-white"
                        }`}
                      >
                        <span
                          className={`font-mono text-[10px] ${
                            active
                              ? "text-[var(--ink-primary)]"
                              : "text-[var(--accent)]"
                          }`}
                        >
                          {landmark.code}
                        </span>
                        <span>{landmark.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </ScrollReveal>
          </div>

          <ScrollReveal delayMs={120} className="min-w-0 w-full">
            <PlazaBlueprintMap
              activeId={activeLandmarkId}
              onSelect={setActiveLandmarkId}
              manualSelectTick={manualMapSelectTick}
            />
          </ScrollReveal>
        </div>

        <ScrollReveal variant="line-x" className="h-[1px] w-full bg-white/15" />

        {/* Core Missions Interactive Expanding Columns */}
        <div id="what-we-do" className="space-y-8 sm:space-y-10">
          <div className="max-w-2xl space-y-2">
            <KineticHeading
              as="h3"
              text={config.whatWeDoTitle}
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-white"
            />
            <ScrollReveal delayMs={80}>
              <p className="text-base text-[var(--ink-on-dark-muted)]">
                {config.whatWeDoSubtitle}
              </p>
            </ScrollReveal>
          </div>

          <ScrollReveal variant="shutter">
            <div className="flex flex-col lg:flex-row lg:h-[360px] border border-white/15 bg-[var(--bg-surface)] divide-y lg:divide-y-0 lg:divide-x divide-white/15 overflow-hidden">
              {config.whatWeDoItems.map((item, idx) => {
                const isActive = idx === activeMissionIdx;
                const indexCode = String(idx + 1).padStart(2, "0");
                const panelId = `mission-panel-${item.id}`;
                return (
                  <article
                    key={item.id}
                    onClick={() => handleMissionClick(idx)}
                    onPointerMove={handleMissionPointerMove}
                    className={`group relative min-w-0 flex flex-col justify-between text-left p-5 sm:p-7 lg:p-8 overflow-hidden cursor-pointer transition-[flex-grow,background-color] duration-500 motion-reduce:transition-none ease-[cubic-bezier(0.16,1,0.3,1)] focus-within:z-10 ${
                      isActive
                        ? "lg:flex-[2.4] bg-[#111A2B]"
                        : "lg:flex-[1] bg-[var(--bg-surface)] hover:bg-[#101828]"
                    }`}
                  >
                    {/* Pointer Spotlight */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 service-spotlight"
                    />

                    {/* Active Top #FFE600 Hairline */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-[var(--accent)] origin-left transition-transform duration-300 motion-reduce:transition-none ease-out ${
                        isActive ? "scale-x-100" : "scale-x-0"
                      }`}
                    />

                    {/* Active Top-Edge Radial Glow */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${
                        isActive ? "opacity-100" : "opacity-0"
                      }`}
                      style={{
                        background:
                          "radial-gradient(ellipse 85% 55% at 50% 0%, rgba(255, 230, 0, 0.08), transparent 72%)",
                      }}
                    />

                    {/* Giant Architectural Watermark Number */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none select-none absolute top-12 right-4 sm:right-5 font-mono text-6xl xl:text-8xl font-bold leading-none transition-[transform,color,opacity] duration-500 motion-reduce:transition-none ease-out ${
                        isActive
                          ? "opacity-100 text-[#FFE600]/[0.14] translate-y-0"
                          : "opacity-0 lg:opacity-100 text-white/[0.08] translate-y-1"
                      }`}
                    >
                      {indexCode}
                    </span>

                    {/* Top Row: Index + Icon + Expand Indicator */}
                    <div className="relative z-10 flex w-full items-center justify-between gap-3">
                      <span
                        className={`font-mono text-xs font-semibold tracking-wider transition-colors duration-200 ${
                          isActive ? "text-[var(--accent)]" : "text-slate-300"
                        }`}
                      >
                        {indexCode}
                      </span>
                      <div className="flex items-center gap-2.5">
                        {renderMissionIcon(item.icon, isActive)}
                        <span
                          aria-hidden="true"
                          className={`font-mono text-sm font-semibold leading-none transition-colors duration-150 ${
                            isActive
                              ? "lg:hidden text-[var(--accent)]"
                              : "text-slate-400 group-hover:text-[var(--accent)]"
                          }`}
                        >
                          {isActive ? "−" : "+"}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Content: Semantic Heading Button + CSS Grid Expanding Details */}
                    <div className="relative z-10 mt-4 lg:mt-auto">
                      <h4>
                        <button
                          type="button"
                          aria-expanded={isActive}
                          aria-controls={panelId}
                          onFocus={() => setActiveMissionIdx(idx)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMissionClick(idx);
                          }}
                          className={`w-full text-left font-display text-lg sm:text-xl font-bold leading-snug transition-colors duration-200 ${
                            isActive
                              ? "text-white"
                              : "text-slate-200 group-hover:text-white"
                          }`}
                        >
                          {item.title}
                        </button>
                      </h4>

                      <div
                        id={panelId}
                        className={`grid transition-[grid-template-rows,opacity,margin] duration-500 motion-reduce:transition-none ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isActive
                            ? "mt-3 grid-rows-[1fr] opacity-100"
                            : "mt-0 grid-rows-[0fr] opacity-0"
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="max-w-[44ch] text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                            {item.description}
                          </p>
                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {getMissionTags(item.icon, idx).map((tag) => (
                              <span
                                key={tag}
                                className="inline-flex items-center border border-white/20 bg-white/[0.06] px-2.5 py-1 font-display text-[11px] text-slate-200"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
