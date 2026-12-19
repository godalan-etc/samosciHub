"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Globe,
  HeartHandshake,
  Package,
  Search,
  Ticket,
} from "lucide-react";
import { KineticHeading } from "@/components/MotionPrimitives";
import { ScienceConstellation } from "@/components/ScienceConstellation";
import { ScrollReveal } from "@/components/ScrollReveal";
import { ServiceStatus, ServiceWebsite } from "@/types/hub";

interface ServicesSectionProps {
  services: ServiceWebsite[];
}

function isCustomServiceImage(url?: string): boolean {
  if (!url || !url.trim()) return false;
  return !/^\/assets\/services\/service-\d+\.svg$/i.test(url.trim());
}

function renderCategoryIcon(category: string) {
  if (category.includes("พัสดุ") || category.includes("สถานที่")) {
    return <Package className="h-4 w-4" />;
  }
  if (category.includes("วิชาการ") || category.includes("เรียน")) {
    return <BookOpen className="h-4 w-4" />;
  }
  if (category.includes("กิจกรรม")) {
    return <Ticket className="h-4 w-4" />;
  }
  if (category.includes("สวัสดิการ") || category.includes("ร้องเรียน")) {
    return <HeartHandshake className="h-4 w-4" />;
  }
  return <Globe className="h-4 w-4" />;
}

function getStatusBadge(status: ServiceStatus) {
  switch (status) {
    case "active":
      return {
        label: "เปิดใช้งาน",
        className:
          "border-[#FFE600]/45 bg-[var(--bg-ink)] text-[var(--accent)]",
      };
    case "coming_soon":
      return {
        label: "เร็ว ๆ นี้",
        className: "border-white/25 bg-[var(--bg-ink)] text-slate-200",
      };
    case "maintenance":
      return {
        label: "ปิดปรับปรุง",
        className: "border-rose-400/40 bg-[var(--bg-ink)] text-rose-200",
      };
  }
}

export function ServicesSection({ services }: ServicesSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ทั้งหมด");
  const [searchQuery, setSearchQuery] = useState("");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const sectionRef = useRef<HTMLElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const canTiltRef = useRef(false);

  useEffect(() => {
    const fineMq = window.matchMedia("(pointer: fine)");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateCapability = () => {
      canTiltRef.current = fineMq.matches && !reducedMq.matches;
    };
    updateCapability();
    fineMq.addEventListener("change", updateCapability);
    reducedMq.addEventListener("change", updateCapability);
    return () => {
      fineMq.removeEventListener("change", updateCapability);
      reducedMq.removeEventListener("change", updateCapability);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let rafId = 0;

    const updateParallax = () => {
      const sectionEl = sectionRef.current;
      const targetEl = parallaxRef.current;
      if (sectionEl && targetEl) {
        const rect = sectionEl.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const centerOffset = rect.top + rect.height / 2 - vh / 2;
        const norm = Math.max(-1, Math.min(1, centerOffset / vh));
        targetEl.style.transform = `translate3d(0, ${(norm * 42).toFixed(1)}px, 0)`;
      }
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleTilePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);

    if (
      e.pointerType !== "mouse" ||
      !canTiltRef.current ||
      rect.width <= 0 ||
      rect.height <= 0
    ) {
      return;
    }

    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-ny * 5.5).toFixed(2)}deg) rotateY(${(nx * 5.5).toFixed(2)}deg) translate3d(0, -3px, 0)`;
  };

  const handleTilePointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.transform =
      "perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)";
  };

  const categoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const srv of services) {
      if (srv.category) {
        counts.set(srv.category, (counts.get(srv.category) ?? 0) + 1);
      }
    }
    const items = Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
    return [{ name: "ทั้งหมด", count: services.length }, ...items];
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((srv) => {
      const matchCat =
        selectedCategory === "ทั้งหมด" || srv.category === selectedCategory;
      const matchSearch =
        !q ||
        srv.title.toLowerCase().includes(q) ||
        srv.description.toLowerCase().includes(q) ||
        srv.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [services, selectedCategory, searchQuery]);

  return (
    <section
      ref={sectionRef}
      id="services"
      aria-label="เว็บไซต์บริการของทางสโมสร"
      className="scroll-mt-16 relative overflow-hidden w-full bg-[var(--bg-ink)] bg-architectural-grid-dark text-[var(--ink-on-dark)] py-20 sm:py-28 border-t border-[var(--border-dark)]"
    >
      <ScienceConstellation className="opacity-55" />

      {/* Subtle Dome Pavilion Architectural Backdrop (Scroll Parallax) */}
      <div
        ref={parallaxRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-6 right-0 w-[420px] sm:w-[560px] lg:w-[680px] opacity-[0.07] will-change-transform"
      >
        <img
          src="/assets/dome-blueprint.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-auto object-contain invert"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12 space-y-8 sm:space-y-10">
        {/* Header & Clean Single-Row Filter Bar */}
        <div className="space-y-5">
          <ScrollReveal className="max-w-2xl space-y-2.5">
            <KineticHeading
              as="h2"
              text="เว็บไซต์บริการของทางสโมสร"
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.025em] text-white"
            />
            <p className="text-sm sm:text-base text-[var(--ink-on-dark-muted)]">
              ศูนย์รวมเว็บแอปและระบบบริการออนไลน์สำหรับนักศึกษาคณะวิทยาศาสตร์ ม.อ.
              ใช้งานสะดวกในที่เดียว
            </p>
          </ScrollReveal>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-dark)]">
            <div className="relative flex-1 min-w-0 max-w-full">
              <div
                role="group"
                aria-label="กรองตามหมวดหมู่บริการ"
                className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar pr-8 sm:pr-0 max-w-full"
              >
                {categoryOptions.map((cat) => {
                  const active = cat.name === selectedCategory;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedCategory(cat.name)}
                      className={`relative shrink-0 min-h-[44px] inline-flex items-center gap-1.5 pb-2 pt-2 font-display text-xs sm:text-sm transition-colors duration-150 ${
                        active
                          ? "font-semibold text-white"
                          : "font-medium text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <span>{cat.name}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? "text-[var(--accent)]" : "text-slate-400"
                        }`}
                      >
                        {cat.count}
                      </span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[var(--bg-ink)] to-transparent sm:hidden"
              />
            </div>

            <div className="w-full lg:w-64 pb-2.5 shrink-0">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  aria-label="ค้นหาบริการหรือเว็บไซต์"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาเว็บไซต์บริการ..."
                  className="w-full min-h-[42px] border border-[var(--border-dark)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:border-[var(--accent)] transition-colors duration-150"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Clean Architectural Service Tiles */}
        {filteredServices.length === 0 ? (
          <div className="border border-dashed border-white/20 bg-[var(--bg-surface)] p-12 text-center space-y-3">
            <Globe className="mx-auto h-8 w-8 text-slate-500" />
            <p className="text-slate-300">
              ไม่พบเว็บไซต์บริการที่ตรงกับคำค้นหาหรือหมวดหมู่ที่เลือก
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("ทั้งหมด");
                setSearchQuery("");
              }}
              className="border border-[#FFE600]/50 bg-[#FFE600]/10 px-4 py-2 font-display text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--ink-primary)] active:scale-[0.97] transition-[transform,background-color,color] duration-150"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <div
            key={selectedCategory}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))] gap-5 sm:gap-6"
          >
            {filteredServices.map((service, index) => {
              const statusBadge = getStatusBadge(service.status);
              const isMaintenance = service.status === "maintenance";
              const isComingSoon = service.status === "coming_soon";
              const showCustomCover =
                isCustomServiceImage(service.imageUrl) &&
                !failedImages[service.id];

              return (
                <div
                  key={service.id}
                  style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                  className="min-w-0 flex animate-card-swap"
                >
                  <article
                    onPointerMove={handleTilePointerMove}
                    onPointerLeave={handleTilePointerLeave}
                    className={`group relative min-w-0 w-full flex flex-col border border-[var(--border-dark)] bg-[var(--bg-surface)] hover:border-white/30 transition-[transform,border-color] duration-200 ease-out will-change-transform ${
                      service.featured ? "border-t-2 border-t-[var(--accent)]" : ""
                    }`}
                  >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 service-spotlight"
                  />
                  {!service.featured && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 inset-x-0 z-10 h-[2px] bg-[var(--accent)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                    />
                  )}

                  {/* Render custom cover image only when an admin uploaded a real image */}
                  {showCustomCover && (
                    <div className="h-40 w-full overflow-hidden border-b border-[var(--border-dark)] bg-[var(--bg-ink)]">
                      <img
                        src={service.imageUrl}
                        alt={service.title}
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [service.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                  )}

                  <div className="p-6 flex-1 flex flex-col justify-between gap-6 select-text min-w-0">
                    <div className="space-y-4">
                      {/* Top Meta Row: Category Icon + Index | Status */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--border-dark)] bg-[var(--bg-ink)] text-[var(--accent)] transition-[transform,border-color] duration-200 group-hover:border-[var(--accent)] group-hover:scale-105">
                            {renderCategoryIcon(service.category)}
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                        </div>

                        <span
                          className={`shrink-0 border px-2.5 py-1 font-display text-[11px] font-medium ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-display text-slate-400">
                            {service.category}
                          </span>
                          {service.featured && (
                            <span className="border border-[#FFE600]/40 bg-[#FFE600]/10 px-1.5 py-0.5 font-display text-[11px] font-semibold text-[var(--accent)]">
                              แนะนำ
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                          {service.title}
                        </h3>

                        <p className="text-sm text-[var(--ink-on-dark-muted)] leading-relaxed">
                          {service.description}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="pt-4 border-t border-[var(--border-dark)] flex items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-slate-400 truncate min-w-0">
                        {service.url.replace(/^https?:\/\//, "")}
                      </span>

                      {isMaintenance ? (
                        <span className="shrink-0 font-display text-xs text-slate-400">
                          ปิดปรับปรุงชั่วคราว
                        </span>
                      ) : isComingSoon ? (
                        <span className="shrink-0 font-display text-xs text-slate-400">
                          เตรียมเปิดให้บริการ
                        </span>
                      ) : (
                        <a
                          href={service.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group/cta inline-flex min-h-[38px] shrink-0 items-center gap-2 bg-[var(--accent)] px-3.5 py-2 font-display text-xs font-semibold text-[var(--ink-primary)] hover:bg-white active:scale-[0.98] transition-[transform,background-color] duration-150 after:absolute after:inset-0"
                        >
                          <span>เข้าสู่เว็บไซต์</span>
                          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5" />
                        </a>
                      )}
                    </div>
                  </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
