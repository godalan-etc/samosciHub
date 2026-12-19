"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Compass, Globe, Search, User, X } from "lucide-react";
import { Member, ServiceStatus, ServiceWebsite } from "@/types/hub";

interface CommandItem {
  id: string;
  group: "section" | "service" | "member";
  code: string;
  label: string;
  meta: string;
  href?: string;
  externalUrl?: string;
  memberId?: string;
  status?: ServiceStatus;
}

const SECTION_COMMANDS: CommandItem[] = [
  { id: "sec-top", group: "section", code: "01", label: "หน้าแรก", meta: "ตึกฟักทอง 3D & ภาพรวม", href: "#top" },
  { id: "sec-about", group: "section", code: "02", label: "เราคือใคร", meta: "พันธกิจ & แผนผังลานแปดเหลี่ยม", href: "#about" },
  { id: "sec-members", group: "section", code: "03", label: "ทำเนียบสโมสรฯ", meta: "กรรมการสโมสรฯ และอนุกรรมการ", href: "#members" },
  { id: "sec-services", group: "section", code: "04", label: "เว็บไซต์บริการ", meta: "ระบบออนไลน์สำหรับนักศึกษา", href: "#services" },
  { id: "sec-contact", group: "section", code: "05", label: "ช่องทางติดต่อ", meta: "LINE SCI PSU XX / IG / Facebook", href: "#contact" },
];

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: Member[];
  services: ServiceWebsite[];
  onNavigate: (href: string) => void;
  onSelectMember?: (memberId: string) => void;
}

/**
 * Global Ctrl+K / Cmd+K quick-navigation and search palette across sections, services, and members.
 */
export function CommandPalette({
  open,
  onOpenChange,
  members,
  services,
  onNavigate,
  onSelectMember,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const navTimerRef = useRef<number | null>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [open, onOpenChange]);

  // Cleanup pending navigation timer on unmount
  useEffect(() => {
    return () => {
      if (navTimerRef.current) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  // Lock body scroll, autofocus input, and restore focus on close
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setQuery("");
    setSelectedIndex(0);

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && typeof prev.focus === "function") {
        window.requestAnimationFrame(() => prev.focus());
      }
    };
  }, [open]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();

    const sectionMatches = SECTION_COMMANDS.filter(
      (item) =>
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
    );

    const serviceMatches: CommandItem[] = services
      .filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)
      )
      .slice(0, q ? 12 : 6)
      .map((s, idx) => ({
        id: `srv-${s.id}`,
        group: "service",
        code: String(idx + 1).padStart(2, "0"),
        label: s.title,
        meta: s.category,
        href: "#services",
        externalUrl: s.status === "active" && s.url ? s.url : undefined,
        status: s.status,
      }));

    const memberMatches: CommandItem[] = members
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.nickname.toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          m.department.toLowerCase().includes(q) ||
          m.yearAndMajor.toLowerCase().includes(q)
      )
      .slice(0, q ? 12 : 6)
      .map((m, idx) => ({
        id: `mem-${m.id}`,
        group: "member",
        code: String(idx + 1).padStart(2, "0"),
        label: m.nickname ? `${m.name} (${m.nickname})` : m.name,
        meta: `${m.role} · ${m.department}`,
        href: "#members",
        memberId: m.id,
      }));

    return [...sectionMatches, ...serviceMatches, ...memberMatches];
  }, [query, services, members]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const executeItem = useCallback(
    (item: CommandItem) => {
      onOpenChange(false);
      if (item.externalUrl) {
        window.open(item.externalUrl, "_blank", "noopener,noreferrer");
        return;
      }
      if (item.memberId && onSelectMember) {
        const targetMemberId = item.memberId;
        if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          onSelectMember(targetMemberId);
        }, 40);
        return;
      }
      if (item.href) {
        const targetHref = item.href;
        if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          onNavigate(targetHref);
        }, 40);
      }
    },
    [onOpenChange, onNavigate, onSelectMember]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case "Tab": {
        const container = panelRef.current;
        if (!container) break;
        const focusable = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) break;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const inside =
          document.activeElement instanceof Node &&
          container.contains(document.activeElement);
        if (!inside) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        break;
      }
      case "ArrowDown":
        e.preventDefault();
        if (filteredItems.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
        }
        break;
      case "ArrowUp":
        e.preventDefault();
        if (filteredItems.length > 0) {
          setSelectedIndex(
            (prev) => (prev - 1 + filteredItems.length) % filteredItems.length
          );
        }
        break;
      case "Enter":
        if (filteredItems[selectedIndex]) {
          e.preventDefault();
          executeItem(filteredItems[selectedIndex]);
        }
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        onOpenChange(false);
        break;
    }
  };

  if (!open) return null;

  const groups: Array<{
    key: CommandItem["group"];
    heading: string;
  }> = [
    { key: "section", heading: "ส่วนเนื้อหา" },
    { key: "service", heading: "เว็บไซต์บริการ" },
    { key: "member", heading: "ทำเนียบสโมสรฯ" },
  ];

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center px-4 pt-4 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="ค้นหาด่วน SAMO SCI 69"
      onKeyDown={handleKeyDown}
    >
      {/* Backdrop */}
      <div
        onClick={() => onOpenChange(false)}
        className="fixed inset-0 bg-[#080B11]/70 backdrop-blur-[2px] animate-modal-backdrop"
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className="relative z-10 w-full max-w-xl border border-white/15 bg-[var(--bg-ink)] text-white shadow-2xl animate-modal-panel overflow-hidden"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 border-b border-white/15 bg-[var(--bg-surface)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="พิมพ์ค้นหาหน้า, บริการออนไลน์ หรือชื่อกรรมการ..."
            aria-label="พิมพ์คำค้นหา"
            className="flex-1 bg-transparent font-display text-sm text-white placeholder:text-slate-400 focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="ปิดหน้าต่างค้นหา"
            className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center border border-white/15 text-slate-300 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors duration-150"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[50dvh] sm:max-h-[58vh] overflow-y-auto divide-y divide-white/10">
          {filteredItems.length === 0 ? (
            <div className="px-5 py-10 text-center font-display text-sm text-slate-400">
              ไม่พบรายการที่ตรงกับ &ldquo;{query}&rdquo;
            </div>
          ) : (
            groups.map(({ key, heading }) => {
              const itemsInGroup = filteredItems.filter(
                (item) => item.group === key
              );
              if (itemsInGroup.length === 0) return null;

              return (
                <div key={key} className="py-2">
                  <p className="px-4 py-1.5 font-display text-[11px] font-semibold tracking-wide text-slate-400">
                    {heading}
                  </p>
                  <div>
                    {itemsInGroup.map((item) => {
                      const flatIdx = filteredItems.findIndex(
                        (x) => x.id === item.id
                      );
                      const isSelected = flatIdx === selectedIndex;

                      return (
                        <button
                          key={item.id}
                          ref={isSelected ? activeItemRef : null}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={() => executeItem(item)}
                          className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-100 ${
                            isSelected
                              ? "bg-[var(--accent)] text-[var(--ink-primary)]"
                              : "text-slate-200 hover:bg-white/[0.05]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`font-mono text-[10px] font-bold shrink-0 ${
                                isSelected
                                  ? "text-[var(--ink-primary)]"
                                  : "text-[var(--accent)]"
                              }`}
                            >
                              {item.code}
                            </span>
                            <span className="shrink-0 opacity-75">
                              {item.group === "section" ? (
                                <Compass className="h-3.5 w-3.5" />
                              ) : item.group === "service" ? (
                                <Globe className="h-3.5 w-3.5" />
                              ) : (
                                <User className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="font-display text-sm font-semibold truncate">
                                {item.label}
                              </p>
                              <p
                                className={`text-xs truncate ${
                                  isSelected
                                    ? "text-[#080B11]/75"
                                    : "text-slate-400"
                                }`}
                              >
                                {item.meta}
                              </p>
                            </div>
                          </div>

                          {item.group === "service" &&
                          item.status &&
                          item.status !== "active" ? (
                            <span
                              className={`shrink-0 border px-2 py-0.5 font-display text-[10px] font-semibold ${
                                isSelected
                                  ? "border-[#080B11]/30 text-[#080B11]"
                                  : "border-white/20 text-slate-300"
                              }`}
                            >
                              {item.status === "coming_soon"
                                ? "เร็ว ๆ นี้"
                                : "ปิดปรับปรุง"}
                            </span>
                          ) : (
                            <ArrowUpRight
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isSelected ? "opacity-100" : "opacity-40"
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Legend */}
        <div className="hidden sm:flex items-center justify-between gap-3 border-t border-white/15 bg-[var(--bg-surface)] px-4 py-2 font-display text-[11px] text-slate-400">
          <span>↑↓ เลือก · ↵ เปิด · ESC ปิด</span>
          <span className="font-mono text-[10px] text-[var(--accent)]">
            Ctrl+K
          </span>
        </div>
      </div>
    </div>
  );
}
