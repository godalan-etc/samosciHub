"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Instagram,
  Mail,
  MessageCircle,
  Quote,
  Search,
  Share2,
  X,
} from "lucide-react";
import { KineticHeading } from "@/components/MotionPrimitives";
import { ScrollReveal } from "@/components/ScrollReveal";
import { triggerSparkBurst } from "@/lib/spark-burst";
import { Member, MemberGroup } from "@/types/hub";

const FALLBACK_MEMBER_IMG = "/assets/members/member-1.svg";
const INITIAL_VISIBLE_COUNT = 4;

function getMemberGroup(member: Member): MemberGroup {
  return member.group === "subcommittee" ? "subcommittee" : "committee";
}

function formatSocialDisplay(raw: string, platform: "instagram" | "facebook"): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (platform === "instagram") {
    const cleaned = trimmed
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
      .replace(/\/.*$/, "")
      .replace(/^@/, "");
    return cleaned ? `@${cleaned}` : trimmed;
  }
  const cleaned = trimmed
    .replace(/^https?:\/\/(www\.)?(facebook\.com|fb\.com)\//i, "")
    .replace(/\/$/, "");
  return cleaned || trimmed;
}

interface MembersSectionProps {
  members: Member[];
  requestedMemberId?: string | null;
  onRequestedMemberHandled?: () => void;
}

export function MembersSection({
  members,
  requestedMemberId,
  onRequestedMemberHandled,
}: MembersSectionProps) {
  const [activeGroup, setActiveGroup] = useState<"all" | MemberGroup>("all");
  const [activeDept, setActiveDept] = useState<string>("ทั้งหมด");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<
    Record<MemberGroup, boolean>
  >({
    committee: false,
    subcommittee: false,
  });
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [closingModal, setClosingModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const modalPanelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const wasModalOpenRef = useRef(false);
  const canTiltRef = useRef(false);

  useEffect(() => {
    const fineMq = window.matchMedia("(pointer: fine)");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateTiltCapability = () => {
      canTiltRef.current = fineMq.matches && !reducedMq.matches;
    };
    updateTiltCapability();
    fineMq.addEventListener("change", updateTiltCapability);
    reducedMq.addEventListener("change", updateTiltCapability);
    return () => {
      fineMq.removeEventListener("change", updateTiltCapability);
      reducedMq.removeEventListener("change", updateTiltCapability);
    };
  }, []);

  const handlePortraitMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType !== "mouse" || !canTiltRef.current) {
        return;
      }
      const btn = e.currentTarget;
      const rect = btn.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const nx = x / rect.width - 0.5;
      const ny = y / rect.height - 0.5;

      const stage = btn.querySelector<HTMLElement>("[data-tilt-stage]");
      if (stage) {
        stage.style.transform = `perspective(800px) rotateX(${(-ny * 8).toFixed(2)}deg) rotateY(${(nx * 8).toFixed(2)}deg)`;
      }
    },
    []
  );

  const handlePortraitLeave = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const stage =
        e.currentTarget.querySelector<HTMLElement>("[data-tilt-stage]");
      if (stage) {
        stage.style.transform = "perspective(800px) rotateX(0deg) rotateY(0deg)";
      }
    },
    []
  );

  const committeeCount = useMemo(
    () => members.filter((m) => getMemberGroup(m) === "committee").length,
    [members]
  );
  const subcommitteeCount = useMemo(
    () => members.filter((m) => getMemberGroup(m) === "subcommittee").length,
    [members]
  );

  const groupMembers = useMemo(() => {
    if (activeGroup === "all") return members;
    return members.filter((m) => getMemberGroup(m) === activeGroup);
  }, [members, activeGroup]);

  const departmentOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of groupMembers) {
      if (m.department) {
        counts.set(m.department, (counts.get(m.department) ?? 0) + 1);
      }
    }
    const items = Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
    return [{ name: "ทั้งหมด", count: groupMembers.length }, ...items];
  }, [groupMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupMembers.filter((m) => {
      const matchDept = activeDept === "ทั้งหมด" || m.department === activeDept;
      const matchSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.nickname.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.yearAndMajor.toLowerCase().includes(q);
      return matchDept && matchSearch;
    });
  }, [groupMembers, activeDept, searchQuery]);

  const committeeList = useMemo(
    () => filteredMembers.filter((m) => getMemberGroup(m) === "committee"),
    [filteredMembers]
  );

  const subcommitteeList = useMemo(
    () => filteredMembers.filter((m) => getMemberGroup(m) === "subcommittee"),
    [filteredMembers]
  );

  const isFiltering = Boolean(
    searchQuery.trim() || activeDept !== "ทั้งหมด"
  );

  const visibleCommittee = useMemo(
    () =>
      isFiltering || expandedGroups.committee
        ? committeeList
        : committeeList.slice(0, INITIAL_VISIBLE_COUNT),
    [committeeList, isFiltering, expandedGroups.committee]
  );

  const visibleSubcommittee = useMemo(
    () =>
      isFiltering || expandedGroups.subcommittee
        ? subcommitteeList
        : subcommitteeList.slice(0, INITIAL_VISIBLE_COUNT),
    [subcommitteeList, isFiltering, expandedGroups.subcommittee]
  );

  const orderedVisibleMembers = useMemo(
    () => [...visibleCommittee, ...visibleSubcommittee],
    [visibleCommittee, visibleSubcommittee]
  );

  const selectedIndex = useMemo(() => {
    if (!selectedMember) return -1;
    return orderedVisibleMembers.findIndex((m) => m.id === selectedMember.id);
  }, [orderedVisibleMembers, selectedMember]);

  const resetGroupExpansion = () =>
    setExpandedGroups({ committee: false, subcommittee: false });

  const handleSelectGroup = (group: "all" | MemberGroup) => {
    setActiveGroup(group);
    setActiveDept("ทั้งหมด");
    resetGroupExpansion();
  };

  const openModal = useCallback((member: Member) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    triggerRef.current = document.activeElement as HTMLElement | null;
    setClosingModal(false);
    setSelectedMember(member);
  }, []);

  const restoreFocus = useCallback(() => {
    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (trigger && typeof trigger.focus === "function") {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const closeModal = useCallback(() => {
    if (!selectedMember || closingModal) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSelectedMember(null);
      setClosingModal(false);
      restoreFocus();
      return;
    }
    setClosingModal(true);
    closeTimerRef.current = window.setTimeout(() => {
      setSelectedMember(null);
      setClosingModal(false);
      closeTimerRef.current = null;
      restoreFocus();
    }, 180);
  }, [selectedMember, closingModal, restoreFocus]);

  const goPrevMember = useCallback(() => {
    if (orderedVisibleMembers.length <= 1 || selectedIndex < 0) return;
    const prevIdx =
      (selectedIndex - 1 + orderedVisibleMembers.length) %
      orderedVisibleMembers.length;
    setCopiedKey(null);
    setSelectedMember(orderedVisibleMembers[prevIdx]);
  }, [orderedVisibleMembers, selectedIndex]);

  const goNextMember = useCallback(() => {
    if (orderedVisibleMembers.length <= 1 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % orderedVisibleMembers.length;
    setCopiedKey(null);
    setSelectedMember(orderedVisibleMembers[nextIdx]);
  }, [orderedVisibleMembers, selectedIndex]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!requestedMemberId) return;
    const match = members.find((m) => m.id === requestedMemberId);
    if (match) {
      const groupKey =
        match.group === "subcommittee" ? "subcommittee" : "committee";
      setActiveGroup("all");
      setActiveDept("ทั้งหมด");
      setSearchQuery("");
      setExpandedGroups((prev) =>
        prev[groupKey] ? prev : { ...prev, [groupKey]: true }
      );
      openModal(match);
    }
    onRequestedMemberHandled?.();
  }, [requestedMemberId, members, openModal, onRequestedMemberHandled]);

  // Body scroll lock & initial focus when modal opens
  useEffect(() => {
    const isOpen = Boolean(selectedMember);
    if (!isOpen) {
      wasModalOpenRef.current = false;
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (!wasModalOpenRef.current) {
      wasModalOpenRef.current = true;
      window.requestAnimationFrame(() => {
        closeBtnRef.current?.focus();
      });
    }

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedMember]);

  useEffect(() => {
    if (!selectedMember) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeModal();
      } else if (e.key === "ArrowLeft") {
        goPrevMember();
      } else if (e.key === "ArrowRight") {
        goNextMember();
      } else if (e.key === "Tab" && modalPanelRef.current) {
        const focusable = Array.from(
          modalPanelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);

        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const insideModal =
          document.activeElement instanceof Node &&
          modalPanelRef.current.contains(document.activeElement);

        if (!insideModal) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedMember, closeModal, goPrevMember, goNextMember]);

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      setCopiedKey(key);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey(null);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      id="members"
      aria-label="ทำเนียบสโมสรนักศึกษา กรรมการและอนุกรรมการ"
      className="scroll-mt-16 w-full bg-[var(--bg-paper)] bg-architectural-grid text-[var(--ink-primary)] py-20 sm:py-28 border-t border-[var(--border-light)]"
    >
      <div className="mx-auto max-w-[1280px] w-full px-5 sm:px-8 lg:px-12 space-y-8 sm:space-y-10">
        <div className="space-y-5">
          <ScrollReveal className="max-w-2xl space-y-2.5">
            <KineticHeading
              as="h2"
              text="ทำเนียบสโมสรนักศึกษา"
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.025em] text-[var(--ink-primary)]"
            />
            <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
              รู้จัก{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">
                กรรมการสโมสรฯ
              </strong>{" "}
              และ{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">
                อนุกรรมการ
              </strong>{" "}
              แต่ละฝ่าย กดที่ภาพเพื่อดูหน้าที่และช่องทางติดต่อโดยตรง
            </p>
          </ScrollReveal>

          {/* Clean Single-Row Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-light)]">
            <div
              role="group"
              aria-label="กรองตามกลุ่มในทำเนียบสโมสร"
              className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar max-w-full"
            >
              {(
                [
                  { id: "all", label: "ทั้งหมด", count: members.length },
                  {
                    id: "committee",
                    label: "กรรมการสโมสรฯ",
                    count: committeeCount,
                  },
                  {
                    id: "subcommittee",
                    label: "อนุกรรมการ",
                    count: subcommitteeCount,
                  },
                ] as const
              ).map((tab) => {
                const active = activeGroup === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectGroup(tab.id)}
                    className={`relative shrink-0 min-h-[44px] inline-flex items-center gap-1.5 pb-2 pt-2 font-display text-xs sm:text-sm transition-colors duration-150 ${
                      active
                        ? "font-semibold text-[var(--ink-primary)]"
                        : "font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active
                          ? "text-[var(--ink-primary)]"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      {tab.count}
                    </span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--ink-primary)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pb-2.5 w-full lg:w-auto shrink-0">
              <div className="relative shrink-0">
                <select
                  aria-label="กรองตามฝ่ายในสโมสร"
                  value={activeDept}
                  onChange={(e) => {
                    setActiveDept(e.target.value);
                    resetGroupExpansion();
                  }}
                  className="w-full sm:w-auto min-h-[42px] appearance-none [appearance:none] [-webkit-appearance:none] [-moz-appearance:none] bg-none border border-[var(--border-light)] bg-[var(--bg-card)] pl-3 pr-8 py-2 font-display text-xs sm:text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] transition-colors duration-150 cursor-pointer"
                >
                  {departmentOptions.map((dept) => (
                    <option key={dept.name} value={dept.name}>
                      {dept.name === "ทั้งหมด"
                        ? `ทุกฝ่าย (${dept.count})`
                        : `${dept.name} (${dept.count})`}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]"
                />
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                <input
                  type="text"
                  aria-label="ค้นหาชื่อ ตำแหน่ง หรือฝ่าย"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    resetGroupExpansion();
                  }}
                  placeholder="ค้นหาชื่อ ชื่อเล่น หรือตำแหน่ง..."
                  className="w-full min-h-[42px] border border-[var(--border-light)] bg-[var(--bg-card)] pl-9 pr-9 py-2 text-xs sm:text-sm text-[var(--ink-primary)] placeholder:text-slate-500 focus:border-[var(--ink-primary)] transition-colors duration-150"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      resetGroupExpansion();
                    }}
                    aria-label="ล้างคำค้นหา"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-150"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Clean 2-Group Portrait Gallery */}
        {orderedVisibleMembers.length === 0 ? (
          <div className="border border-dashed border-black/25 bg-[var(--bg-card)] p-12 text-center space-y-3">
            <p className="text-[var(--ink-secondary)]">
              ไม่พบรายชื่อที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <button
              type="button"
              onClick={() => {
                handleSelectGroup("all");
                setSearchQuery("");
              }}
              className="border border-[var(--ink-primary)] bg-[var(--accent)] px-4 py-2 font-display text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-ink)] hover:text-[var(--accent)] transition-colors duration-150"
            >
              แสดงทำเนียบทั้งหมด
            </button>
          </div>
        ) : (
          <div
            key={`${activeGroup}-${activeDept}`}
            className="space-y-10 sm:space-y-12"
          >
            {[
              {
                id: "committee" as const,
                code: "01",
                title: "กรรมการสโมสรฯ",
                list: visibleCommittee,
                total: committeeList.length,
                isSub: false,
              },
              {
                id: "subcommittee" as const,
                code: "02",
                title: "อนุกรรมการ",
                list: visibleSubcommittee,
                total: subcommitteeList.length,
                isSub: true,
              },
            ]
              .filter((group) => group.list.length > 0)
              .map((group) => (
                <div key={group.id} className="space-y-6">
                  {/* Minimal Editorial Divider */}
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center font-mono text-xs font-bold ${
                        group.isSub
                          ? "bg-[var(--bg-ink)] text-[var(--accent)]"
                          : "bg-[var(--accent)] text-[var(--ink-primary)] border border-[var(--ink-primary)]"
                      }`}
                    >
                      {group.code}
                    </span>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)] shrink-0">
                      {group.title}
                    </h3>
                    <ScrollReveal
                      variant="line-x"
                      className="h-[1px] flex-1 bg-[var(--border-light)]"
                    />
                    <span className="font-display text-xs font-medium text-[var(--ink-secondary)] shrink-0 tabular-nums">
                      {group.total} คน
                    </span>
                  </div>

                  {/* Clean 4-Column Portrait Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-8 sm:gap-x-6 sm:gap-y-10">
                    {group.list.map((member, index) => (
                      <article
                        key={member.id}
                        style={{ animationDelay: `${Math.min(index, 7) * 40}ms` }}
                        className="group min-w-0 h-full flex flex-col animate-card-swap"
                      >
                        <ScrollReveal
                          variant="shutter"
                          delayMs={Math.min(index % 4, 3) * 65}
                        >
                          <button
                            type="button"
                            onClick={() => openModal(member)}
                            onPointerMove={handlePortraitMove}
                            onPointerLeave={handlePortraitLeave}
                            aria-label={`ดูรายละเอียดและช่องทางติดต่อของ ${member.name}`}
                            className="relative aspect-[4/5] w-full text-left cursor-pointer"
                          >
                            <span
                              data-tilt-stage="true"
                              className="relative block h-full w-full overflow-hidden bg-[var(--bg-ink)] border border-[var(--border-light)] transition-transform duration-200 ease-out will-change-transform group-hover:border-[var(--ink-primary)]"
                            >
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute top-0 inset-x-0 z-10 h-[2px] bg-[var(--accent)] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                              />
                              <img
                                src={member.imageUrl || FALLBACK_MEMBER_IMG}
                                alt={`${member.name} (${member.nickname}) - ${member.role}`}
                                onError={(e) => {
                                  if (
                                    !e.currentTarget.src.endsWith(
                                      FALLBACK_MEMBER_IMG
                                    )
                                  ) {
                                    e.currentTarget.src = FALLBACK_MEMBER_IMG;
                                  }
                                }}
                                className={`h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.045] ${
                                  (member.imageUrl || FALLBACK_MEMBER_IMG)
                                    .toLowerCase()
                                    .endsWith(".svg")
                                    ? "object-contain"
                                    : "object-cover object-top"
                                }`}
                              />

                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#080B11]/75 via-[#080B11]/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                              />

                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-2.5 left-3 z-10 font-display text-xs font-semibold text-white opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-[transform,opacity] duration-200 ease-out"
                              >
                                ดูโปรไฟล์
                              </span>

                              <span className="absolute bottom-0 right-0 z-10 flex h-9 w-9 items-center justify-center bg-[var(--accent)] text-[var(--ink-primary)] group-hover:bg-[var(--bg-ink)] group-hover:text-[var(--accent)] transition-colors duration-150">
                                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                              </span>
                            </span>
                          </button>
                        </ScrollReveal>

                        {/* Aligned Metadata below Portrait */}
                        <div className="pt-3.5 flex-1 flex flex-col justify-between gap-2 select-text min-w-0">
                          <div className="space-y-1 min-w-0">
                            <p
                              className={`border-l-2 pl-2 font-display text-xs font-semibold text-[var(--ink-primary)] truncate ${
                                group.isSub
                                  ? "border-[var(--bg-ink)]"
                                  : "border-[var(--accent)]"
                              }`}
                            >
                              {member.role}
                            </p>

                            <h4 className="pt-0.5 font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] leading-snug">
                              <button
                                type="button"
                                onClick={() => openModal(member)}
                                className="text-left hover:underline underline-offset-4 focus-visible:underline"
                              >
                                {member.name}
                                {member.nickname && (
                                  <span className="ml-1.5 text-sm font-medium text-[var(--ink-secondary)]">
                                    ({member.nickname})
                                  </span>
                                )}
                              </button>
                            </h4>
                          </div>

                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs text-[var(--ink-secondary)] truncate">
                              {member.department}
                            </p>
                            <p className="text-xs text-[var(--ink-secondary)] truncate">
                              {member.yearAndMajor}
                            </p>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  {!isFiltering && group.total > INITIAL_VISIBLE_COUNT && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedGroups((prev) => ({
                            ...prev,
                            [group.id]: !prev[group.id],
                          }))
                        }
                        className="border border-[var(--ink-primary)] bg-[var(--bg-card)] px-5 py-2 font-display text-xs sm:text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--accent)] active:scale-[0.98] transition-[transform,background-color] duration-150"
                      >
                        {expandedGroups[group.id]
                          ? `ย่อรายชื่อ${group.title}`
                          : `แสดง${group.title}ทั้งหมด (+${
                              group.total - group.list.length
                            } คน)`}
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Interactive Member Detail & Contact Modal */}
      {selectedMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-modal-title"
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#080B11]/60 backdrop-blur-[3px] ${
            closingModal ? "animate-modal-backdrop-out" : "animate-modal-backdrop"
          }`}
          onClick={closeModal}
        >
          <div
            ref={modalPanelRef}
            className={`relative w-full max-w-4xl max-h-[90vh] flex flex-col border border-[#080B11]/15 bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-[0_32px_90px_rgba(8,11,17,0.28)] select-text ${
              closingModal ? "animate-modal-panel-out" : "animate-modal-panel"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeModal}
              aria-label="ปิดหน้าต่าง"
              className="group absolute top-3 right-3 z-20 flex h-11 w-11 items-center justify-center border border-[var(--border-light)] bg-[var(--bg-paper)] text-[var(--ink-primary)] hover:bg-[var(--bg-ink)] hover:text-[var(--accent)] hover:border-[var(--bg-ink)] active:scale-95 transition-[transform,background-color,color,border-color] duration-150"
            >
              <X className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
            </button>

            <div data-modal-scroll="true" className="overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Full-Bleed Left Portrait Column */}
                <div className="md:col-span-5 bg-[var(--bg-ink)] border-b md:border-b-0 md:border-r border-[var(--border-light)] flex items-center justify-center overflow-hidden min-h-[240px] max-h-[340px] sm:min-h-[300px] md:min-h-full md:max-h-none">
                  <img
                    src={selectedMember.imageUrl || FALLBACK_MEMBER_IMG}
                    alt={selectedMember.name}
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith(FALLBACK_MEMBER_IMG)) {
                        e.currentTarget.src = FALLBACK_MEMBER_IMG;
                      }
                    }}
                    className={`h-full w-full animate-modal-media ${
                      (selectedMember.imageUrl || FALLBACK_MEMBER_IMG)
                        .toLowerCase()
                        .endsWith(".svg")
                        ? "object-contain"
                        : "object-cover object-top"
                    }`}
                  />
                </div>

                {/* Right Editorial Content Column */}
                <div className="md:col-span-7 p-6 sm:p-8 space-y-5">
                  <div
                    style={{ animationDelay: "60ms" }}
                    className="pr-12 animate-modal-content"
                  >
                    <div className="border-l-[3px] border-[var(--accent)] pl-3">
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        {getMemberGroup(selectedMember) === "subcommittee"
                          ? "อนุกรรมการ"
                          : "กรรมการสโมสรฯ"}{" "}
                        · {selectedMember.department}
                      </p>
                      <p className="mt-0.5 font-display text-sm font-bold text-[var(--ink-primary)]">
                        {selectedMember.role}
                      </p>
                    </div>

                    <h3
                      id="member-modal-title"
                      className="mt-3 font-display text-2xl sm:text-[1.65rem] font-bold text-[var(--ink-primary)] leading-snug"
                    >
                      {selectedMember.name}
                      {selectedMember.nickname && (
                        <span className="ml-2 text-lg font-medium text-[var(--ink-secondary)]">
                          ({selectedMember.nickname})
                        </span>
                      )}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                      {selectedMember.yearAndMajor}
                    </p>
                  </div>

                  <div
                    style={{ animationDelay: "120ms" }}
                    className="space-y-1.5 border-t border-[var(--border-light)] pt-4 animate-modal-content"
                  >
                    <h4 className="font-display text-xs font-semibold text-[var(--ink-primary)]">
                      หน้าที่ความรับผิดชอบ
                    </h4>
                    <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                      {selectedMember.bio ||
                        "ปฏิบัติหน้าที่ร่วมขับเคลื่อนกิจกรรมและสวัสดิการนักศึกษาคณะวิทยาศาสตร์ ม.อ."}
                    </p>
                  </div>

                  {selectedMember.quote && (
                    <blockquote
                      style={{ animationDelay: "170ms" }}
                      className="border-l-2 border-[var(--accent)] bg-[var(--bg-paper)] px-4 py-3 text-sm italic text-[var(--ink-primary)] flex gap-2.5 animate-modal-content"
                    >
                      <Quote className="h-4 w-4 shrink-0 text-[#080B11]/40 mt-0.5" />
                      <span>“{selectedMember.quote}”</span>
                    </blockquote>
                  )}

                  <div
                    style={{ animationDelay: "220ms" }}
                    className="pt-1 space-y-2.5 animate-modal-content"
                  >
                    <h4 className="font-display text-xs font-semibold text-[var(--ink-primary)]">
                      ช่องทางติดต่อส่วนตัว
                    </h4>

                    <div className="flex flex-col gap-2">
                      {selectedMember.contacts.line && (
                        <button
                          type="button"
                          onClick={(e) => {
                            triggerSparkBurst(e);
                            handleCopy(selectedMember.contacts.line!, "line");
                          }}
                          className="group w-full flex items-center justify-between gap-3 bg-[var(--bg-ink)] px-3.5 py-2.5 text-left text-xs sm:text-sm text-white hover:bg-[var(--accent)] hover:text-[var(--ink-primary)] active:scale-[0.99] transition-[transform,background-color,color] duration-150"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <MessageCircle className="h-4 w-4 shrink-0 text-[var(--accent)] group-hover:text-[var(--ink-primary)]" />
                            <span className="font-mono break-all">
                              LINE: {selectedMember.contacts.line}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 shrink-0 font-display text-xs font-semibold">
                            {copiedKey === "line" ? (
                              <>
                                <Check className="h-4 w-4 animate-copy-pop" />
                                <span>คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5 opacity-80" />
                                <span>คัดลอก</span>
                              </>
                            )}
                          </span>
                        </button>
                      )}

                      {selectedMember.contacts.instagram && (
                        <a
                          href={
                            selectedMember.contacts.instagram.startsWith("http")
                              ? selectedMember.contacts.instagram
                              : `https://instagram.com/${selectedMember.contacts.instagram.replace(
                                  /^@/,
                                  ""
                                )}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group w-full flex items-center justify-between gap-2 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] hover:border-[var(--ink-primary)] hover:bg-white active:scale-[0.99] transition-[transform,border-color,background-color] duration-150"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Instagram className="h-4 w-4 shrink-0 text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)]" />
                            <span className="truncate font-medium">
                              Instagram:{" "}
                              <span className="font-mono text-xs sm:text-sm">
                                {formatSocialDisplay(
                                  selectedMember.contacts.instagram,
                                  "instagram"
                                )}
                              </span>
                            </span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ink-primary)]" />
                        </a>
                      )}

                      {selectedMember.contacts.facebook && (
                        <a
                          href={
                            selectedMember.contacts.facebook.startsWith("http")
                              ? selectedMember.contacts.facebook
                              : `https://facebook.com/${selectedMember.contacts.facebook}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group w-full flex items-center justify-between gap-2 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] hover:border-[var(--ink-primary)] hover:bg-white active:scale-[0.99] transition-[transform,border-color,background-color] duration-150"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Share2 className="h-4 w-4 shrink-0 text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)]" />
                            <span className="truncate font-medium">
                              Facebook:{" "}
                              <span className="font-mono text-xs sm:text-sm">
                                {formatSocialDisplay(
                                  selectedMember.contacts.facebook,
                                  "facebook"
                                )}
                              </span>
                            </span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ink-primary)]" />
                        </a>
                      )}

                      {selectedMember.contacts.email && (
                        <a
                          href={`mailto:${selectedMember.contacts.email}`}
                          className="group w-full flex items-center justify-between gap-2 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--ink-primary)] hover:border-[var(--ink-primary)] hover:bg-white active:scale-[0.99] transition-[transform,border-color,background-color] duration-150"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Mail className="h-4 w-4 shrink-0 text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)]" />
                            <span className="font-mono text-xs sm:text-sm break-all">
                              {selectedMember.contacts.email}
                            </span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ink-primary)]" />
                        </a>
                      )}
                    </div>

                    {!selectedMember.contacts.line &&
                      !selectedMember.contacts.instagram &&
                      !selectedMember.contacts.facebook &&
                      !selectedMember.contacts.email && (
                        <p className="text-xs text-[var(--ink-secondary)]">
                          ยังไม่ได้ระบุช่องทางติดต่อส่วนตัว สามารถติดต่อผ่านช่องทางกลางของสโมสรในส่วนท้ายได้
                        </p>
                      )}
                    <span className="sr-only" role="status" aria-live="polite">
                      {copiedKey ? "คัดลอกข้อมูลติดต่อเรียบร้อยแล้ว" : ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {orderedVisibleMembers.length > 1 && selectedIndex >= 0 && (
              <div className="shrink-0 border-t border-[var(--border-light)] bg-[var(--bg-card)] px-5 sm:px-6 py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={goPrevMember}
                    className="group inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3 py-2 font-display text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-ink)] hover:text-[var(--accent)] hover:border-[var(--bg-ink)] active:scale-[0.97] transition-[transform,background-color,color,border-color] duration-150"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
                    <span>คนก่อนหน้า</span>
                  </button>

                  <span className="font-mono text-xs font-medium text-[var(--ink-secondary)] shrink-0">
                    {selectedIndex + 1} / {orderedVisibleMembers.length}
                  </span>

                  <button
                    type="button"
                    onClick={goNextMember}
                    className="group inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-1.5 border border-[var(--border-light)] bg-[var(--bg-paper)] px-3 py-2 font-display text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-ink)] hover:text-[var(--accent)] hover:border-[var(--bg-ink)] active:scale-[0.97] transition-[transform,background-color,color,border-color] duration-150"
                  >
                    <span>คนถัดไป</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </button>
                </div>

                <p className="hidden sm:block text-center font-sans text-[11px] text-[var(--ink-secondary)]">
                  ใช้ปุ่ม ← / → เพื่อเปลี่ยนคน · กด ESC เพื่อปิด
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
