"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Compass, Pause, Play } from "lucide-react";

export interface PlazaLandmark {
  id: string;
  code: string;
  shortLabel: string;
  title: string;
  description: string;
  x: number;
  y: number;
}

export const PLAZA_LANDMARKS: PlazaLandmark[] = [
  {
    id: "pumpkin",
    code: "01",
    shortLabel: "ตึกฟักทอง",
    title: "ตึกฟักทอง (ลานแปดเหลี่ยม)",
    description:
      "แลนด์มาร์กหัวใจหลักของชาววิทยาศาสตร์ ม.อ. พื้นที่รวมตัว กิจกรรมต้อนรับน้องใหม่ และนิทรรศการประจำปี",
    x: 49.5,
    y: 53,
  },
  {
    id: "academic",
    code: "02",
    shortLabel: "กลุ่มอาคารเรียน",
    title: "กลุ่มอาคารเรียนและห้องปฏิบัติการ",
    description:
      "ศูนย์กลางการเรียนการสอน ห้องบรรยาย และแล็บวิจัยวิทยาศาสตร์หลากหลายสาขา",
    x: 64,
    y: 13,
  },
  {
    id: "activity",
    code: "03",
    shortLabel: "โซนกิจกรรม & ภาควิชา",
    title: "โซนอาคารภาควิชาและกิจกรรมนักศึกษา",
    description:
      "พื้นที่ประสานงานโครงการ ชมรม และสโมสรนักศึกษาในการขับเคลื่อนสวัสดิการนักศึกษา",
    x: 80,
    y: 52,
  },
  {
    id: "plaza",
    code: "04",
    shortLabel: "สะพานและลานหน้าคณะ",
    title: "ลานหน้าคณะและสะพานข้ามสระ",
    description:
      "พื้นที่พักผ่อน เส้นทางเชื่อมสู่อาคารศูนย์วิทยาศาสตร์ และจุดนัดพบของนักศึกษาทุกชั้นปี",
    x: 50,
    y: 86,
  },
];

interface PlazaBlueprintMapProps {
  activeId: string;
  onSelect: (id: string) => void;
  manualSelectTick?: number;
}

export function PlazaBlueprintMap({
  activeId,
  onSelect,
  manualSelectTick = 0,
}: PlazaBlueprintMapProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [autoTour, setAutoTour] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const canTiltRef = useRef(false);

  const activeIndex = Math.max(
    0,
    PLAZA_LANDMARKS.findIndex((item) => item.id === activeId)
  );
  const activeLandmark = PLAZA_LANDMARKS[activeIndex] || PLAZA_LANDMARKS[0];
  const hubLandmark = PLAZA_LANDMARKS[0];

  const panX = reducedMotion
    ? 0
    : Math.max(-6.5, Math.min(6.5, (50 - activeLandmark.x) * 0.22));
  const panY = reducedMotion
    ? 0
    : Math.max(-6.5, Math.min(6.5, (50 - activeLandmark.y) * 0.22));
  const cameraScale = reducedMotion ? 1 : 1.16;

  useEffect(() => {
    const fineMq = window.matchMedia("(pointer: fine)");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPrefs = () => {
      const reduced = reducedMq.matches;
      setReducedMotion(reduced);
      if (reduced) setAutoTour(false);
      canTiltRef.current = fineMq.matches && !reduced;
    };
    syncMotionPrefs();
    fineMq.addEventListener("change", syncMotionPrefs);
    reducedMq.addEventListener("change", syncMotionPrefs);
    return () => {
      fineMq.removeEventListener("change", syncMotionPrefs);
      reducedMq.removeEventListener("change", syncMotionPrefs);
    };
  }, []);

  useEffect(() => {
    if (manualSelectTick > 0) {
      setAutoTour(false);
    }
  }, [manualSelectTick]);

  useEffect(() => {
    if (!autoTour || isPaused) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const nextIndex = (activeIndex + 1) % PLAZA_LANDMARKS.length;
      onSelect(PLAZA_LANDMARKS[nextIndex].id);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoTour, isPaused, activeIndex, onSelect]);

  const handleManualPinSelect = useCallback(
    (id: string) => {
      setAutoTour(false);
      onSelect(id);
    },
    [onSelect]
  );

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      setAutoTour(false);
      const nextIndex =
        (activeIndex + delta + PLAZA_LANDMARKS.length) % PLAZA_LANDMARKS.length;
      onSelect(PLAZA_LANDMARKS[nextIndex].id);
    },
    [activeIndex, onSelect]
  );

  const handleMouseEnter = useCallback(() => {
    setIsPaused(true);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = frameRef.current;
    if (!el || !canTiltRef.current) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const rotY = (nx * 7).toFixed(2);
    const rotX = (-ny * 6).toFixed(2);
    el.style.transform = `perspective(1100px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsPaused(false);
    const el = frameRef.current;
    if (!el) return;
    el.style.transform = "perspective(1100px) rotateX(0deg) rotateY(0deg)";
  }, []);

  return (
    <div
      ref={frameRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="relative w-full overflow-hidden border border-[var(--border-dark)] bg-[#06080D] transition-transform duration-300 ease-out will-change-transform"
    >
      {/* Top Exhibition Plate Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-dark)] bg-[var(--bg-surface)] px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="font-display text-xs font-medium text-slate-300 truncate">
            แผนผังคณะวิทยาศาสตร์ ม.อ.
          </span>
        </div>

        <button
          type="button"
          onClick={() => setAutoTour((prev) => !prev)}
          aria-pressed={autoTour}
          aria-label={autoTour ? "หยุดสลับโซนอัตโนมัติ" : "เล่นสลับโซนอัตโนมัติ"}
          className="inline-flex shrink-0 items-center gap-1.5 border border-[var(--border-dark)] bg-[var(--bg-ink)] px-2.5 py-1 font-mono text-[11px] text-slate-300 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors duration-150"
        >
          {autoTour ? (
            <>
              <Pause className="h-3 w-3 text-[var(--accent)]" />
              <span>หยุดอัตโนมัติ</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3 text-[var(--accent)]" />
              <span>เล่นอัตโนมัติ</span>
            </>
          )}
        </button>
      </div>

      {/* Interactive Blueprint Viewport */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#06080D]">
        {/* Cinematic Focus Zoom & Pan Camera Stage */}
        <div
          style={{
            transform: `translate3d(${panX.toFixed(2)}%, ${panY.toFixed(2)}%, 0) scale(${cameraScale})`,
          }}
          className="relative h-full w-full transition-transform duration-700 motion-reduce:transition-none ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
        >
          {/* Crisp White-on-Black Line Art Blended Cleanly into Dark Surface */}
          <img
            src="/assets/plaza-blueprint.webp"
            alt="แบบสถาปัตยกรรมลานคณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain mix-blend-screen opacity-90 select-none pointer-events-none"
          />

          {/* Subtle Architectural Connecting Pathways from Octagon Plaza Hub */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {PLAZA_LANDMARKS.slice(1).map((target) => (
              <line
                key={target.id}
                x1={hubLandmark.x}
                y1={hubLandmark.y}
                x2={target.x}
                y2={target.y}
                stroke="rgba(255, 255, 255, 0.16)"
                strokeWidth="0.35"
                strokeDasharray="1.2 1.2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {activeLandmark.id !== hubLandmark.id && (
              <line
                x1={hubLandmark.x}
                y1={hubLandmark.y}
                x2={activeLandmark.x}
                y2={activeLandmark.y}
                stroke="rgba(255, 230, 0, 0.65)"
                strokeWidth="0.7"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Interactive Hotspot Pins + Floating Architectural Callout */}
          {PLAZA_LANDMARKS.map((landmark) => {
            const isActive = landmark.id === activeLandmark.id;
            const calloutPosClass =
              landmark.y < 25
                ? "top-full mt-0 left-1/2 -translate-x-1/2"
                : landmark.y > 75
                  ? "bottom-full mb-0 left-1/2 -translate-x-1/2"
                  : landmark.x > 70
                    ? "right-full mr-0 top-1/2 -translate-y-1/2"
                    : "bottom-full mb-0.5 left-1/2 -translate-x-1/2";

            return (
              <button
                key={landmark.id}
                type="button"
                onClick={() => handleManualPinSelect(landmark.id)}
                onMouseEnter={() => onSelect(landmark.id)}
                aria-label={`ดูข้อมูล ${landmark.title}`}
                aria-pressed={isActive}
                style={{ left: `${landmark.x}%`, top: `${landmark.y}%` }}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center focus-visible:z-30 ${
                  isActive ? "z-20" : "z-10"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute h-7 w-7 border border-[var(--accent)] animate-hotspot-ping"
                  />
                )}
                <span
                  className={`relative flex items-center justify-center border font-mono text-[10px] font-bold leading-none transition-[transform,background-color,color,border-color] duration-200 ${
                    isActive
                      ? "h-6 w-6 border-white bg-[var(--accent)] text-[var(--ink-primary)] scale-110 shadow-md"
                      : "h-6 w-6 border-[var(--accent)] bg-[#080B11] text-[var(--accent)] group-hover:scale-110 group-hover:bg-[var(--accent)] group-hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {landmark.code}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`hidden sm:block pointer-events-none absolute whitespace-nowrap border border-[var(--accent)] bg-[#080B11] px-2.5 py-1 font-display text-[11px] font-semibold text-white shadow-xl animate-batch-swap ${calloutPosClass}`}
                  >
                    {landmark.shortLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Live Zone Caption Bar */}
      <div className="border-t border-[var(--border-dark)] bg-[var(--bg-surface)] px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div key={activeLandmark.id} className="min-w-0 space-y-1 animate-batch-swap">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[var(--accent)]">
                {activeLandmark.code}
              </span>
              <h3 className="font-display text-sm sm:text-base font-bold text-white">
                {activeLandmark.title}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[var(--ink-on-dark-muted)] leading-relaxed">
              {activeLandmark.description}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 pt-0.5">
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(PLAZA_LANDMARKS.length).padStart(2, "0")}
            </span>
            <div className="inline-flex border border-[var(--border-dark)] bg-[var(--bg-ink)] divide-x divide-[var(--border-dark)]">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="โซนก่อนหน้า"
                className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center text-slate-300 hover:bg-[var(--accent)] hover:text-[var(--ink-primary)] transition-colors duration-150"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="โซนถัดไป"
                className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center text-slate-300 hover:bg-[var(--accent)] hover:text-[var(--ink-primary)] transition-colors duration-150"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
