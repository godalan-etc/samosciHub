"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageField } from "@/components/admin/ImageField";
import {
  buildMemberCsvTemplate,
  exportMembersToCsv,
  parseMembersFromCsv,
} from "@/lib/csv";
import { Member, MemberGroup } from "@/types/hub";

interface MembersTabProps {
  members: Member[];
  onUpdated: (members: Member[]) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

const EMPTY_MEMBER: Omit<Member, "id" | "order"> = {
  name: "",
  nickname: "",
  role: "",
  group: "committee",
  department: "ฝ่ายบริหาร",
  yearAndMajor: "",
  bio: "",
  quote: "",
  imageUrl: "/assets/members/member-1.svg",
  contacts: {
    instagram: "",
    facebook: "",
    line: "",
    email: "",
  },
};

const DEPARTMENT_SUGGESTIONS = [
  "ฝ่ายบริหาร",
  "ฝ่ายวิชาการ",
  "ฝ่ายกิจกรรมและสวัสดิการ",
  "ฝ่ายประชาสัมพันธ์และโสตฯ",
  "ฝ่ายพัสดุและสถานที่",
];

export function MembersTab({
  members,
  onUpdated,
  onNotify,
}: MembersTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_MEMBER);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [listFilter, setListFilter] = useState<"all" | MemberGroup>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvMode, setCsvMode] = useState<"append" | "replace">("append");
  const [csvFileName, setCsvFileName] = useState<string>("");
  const [csvParsedRows, setCsvParsedRows] = useState<Omit<Member, "id" | "order">[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [importingCsv, setImportingCsv] = useState(false);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    mode: "single" | "bulk";
    id?: string;
    name?: string;
    count?: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  const committeeCount = members.filter(
    (m) => m.group !== "subcommittee"
  ).length;
  const subcommitteeCount = members.filter(
    (m) => m.group === "subcommittee"
  ).length;

  const departmentOptions = useMemo(() => {
    const unique = new Set<string>(DEPARTMENT_SUGGESTIONS);
    members.forEach((m) => {
      if (m.department?.trim()) unique.add(m.department.trim());
    });
    return Array.from(unique);
  }, [members]);

  const visibleMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (listFilter === "committee" && m.group === "subcommittee") {
        return false;
      }
      if (listFilter === "subcommittee" && m.group !== "subcommittee") {
        return false;
      }
      if (
        departmentFilter !== "all" &&
        m.department.trim() !== departmentFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.nickname.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q)
      );
    });
  }, [members, listFilter, departmentFilter, searchQuery]);

  const openCreateDrawer = () => {
    setEditingId(null);
    setForm(EMPTY_MEMBER);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingId(null);
    setForm(EMPTY_MEMBER);
  };

  const startEdit = (mem: Member) => {
    setEditingId(mem.id);
    setForm({
      name: mem.name,
      nickname: mem.nickname,
      role: mem.role,
      group: mem.group === "subcommittee" ? "subcommittee" : "committee",
      department: mem.department,
      yearAndMajor: mem.yearAndMajor,
      bio: mem.bio,
      quote: mem.quote,
      imageUrl: mem.imageUrl,
      contacts: {
        instagram: mem.contacts?.instagram || "",
        facebook: mem.contacts?.facebook || "",
        line: mem.contacts?.line || "",
        email: mem.contacts?.email || "",
      },
    });
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.role.trim()) {
      onNotify("error", "กรุณากรอกชื่อ-นามสกุล และตำแหน่ง");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/members", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = (await res.json()) as { members?: Member[]; error?: string };
      if (!res.ok || !data.members) {
        onNotify("error", data.error || "บันทึกข้อมูลกรรมการไม่สำเร็จ");
        return;
      }
      onUpdated(data.members);
      onNotify(
        "success",
        editingId ? "อัปเดตข้อมูลกรรมการแล้ว" : "เพิ่มรายชื่อกรรมการใหม่แล้ว"
      );
      closeDrawer();
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(members.map((m) => m.id));
      const next = new Set(Array.from(prev).filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [members]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.mode === "single" && deleteTarget.id) {
        const res = await fetch(
          `/api/members?id=${encodeURIComponent(deleteTarget.id)}`,
          { method: "DELETE" }
        );
        const data = (await res.json()) as { members?: Member[]; error?: string };
        if (!res.ok || !data.members) {
          onNotify("error", data.error || "ลบข้อมูลไม่สำเร็จ");
          return;
        }
        if (editingId === deleteTarget.id) closeDrawer();
        onUpdated(data.members);
        onNotify("success", "ลบข้อมูลกรรมการเรียบร้อยแล้ว");
        setDeleteTarget(null);
        return;
      }

      if (deleteTarget.mode === "bulk") {
        const remaining = members
          .filter((m) => !selectedIds.has(m.id))
          .map((m, idx) => ({ ...m, order: idx + 1 }));
        const res = await fetch("/api/members", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ members: remaining }),
        });
        const data = (await res.json()) as { members?: Member[]; error?: string };
        if (!res.ok || !data.members) {
          onNotify("error", data.error || "ลบรายชื่อที่เลือกไม่สำเร็จ");
          return;
        }
        if (editingId && selectedIds.has(editingId)) closeDrawer();
        setSelectedIds(new Set());
        onUpdated(data.members);
        onNotify(
          "success",
          `ลบรายชื่อที่เลือก ${deleteTarget.count ?? 0} คนเรียบร้อยแล้ว`
        );
        setDeleteTarget(null);
      }
    } catch {
      onNotify("error", "เกิดข้อผิดพลาดในการลบข้อมูล");
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkMoveGroup = async (targetGroup: MemberGroup) => {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    try {
      const nextMembers = members.map((m) =>
        selectedIds.has(m.id) ? { ...m, group: targetGroup } : m
      );
      const res = await fetch("/api/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ members: nextMembers }),
      });
      const data = (await res.json()) as { members?: Member[]; error?: string };
      if (!res.ok || !data.members) {
        onNotify("error", data.error || "ย้ายกลุ่มสมาชิกไม่สำเร็จ");
        return;
      }
      const movedCount = selectedIds.size;
      setSelectedIds(new Set());
      onUpdated(data.members);
      onNotify(
        "success",
        `ย้ายสมาชิก ${movedCount} คนไปกลุ่ม${
          targetGroup === "subcommittee" ? "อนุกรรมการ" : "กรรมการสโมสรฯ"
        }แล้ว`
      );
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportMembersToCsv(members);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const dateSlug = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `samosci-members-${dateSlug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify("success", `ส่งออกไฟล์ CSV รายชื่อ ${members.length} คนเรียบร้อยแล้ว`);
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleMove = async (visibleIdx: number, direction: -1 | 1) => {
    const targetVisibleIdx = visibleIdx + direction;
    if (targetVisibleIdx < 0 || targetVisibleIdx >= visibleMembers.length) return;

    const currentMember = visibleMembers[visibleIdx];
    const swapMember = visibleMembers[targetVisibleIdx];
    const currentFullIdx = members.findIndex((m) => m.id === currentMember.id);
    const swapFullIdx = members.findIndex((m) => m.id === swapMember.id);
    if (currentFullIdx === -1 || swapFullIdx === -1) return;

    const previousMembers = members;
    const reordered = [...members];
    const temp = reordered[currentFullIdx];
    reordered[currentFullIdx] = reordered[swapFullIdx];
    reordered[swapFullIdx] = temp;
    const normalized = reordered.map((m, idx) => ({ ...m, order: idx + 1 }));

    onUpdated(normalized);
    try {
      const res = await fetch("/api/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ members: normalized }),
      });
      const data = (await res.json()) as { members?: Member[] };
      if (res.ok && data.members) {
        onUpdated(data.members);
        onNotify("success", "อัปเดตลำดับคณะกรรมการแล้ว");
      } else {
        onUpdated(previousMembers);
        onNotify("error", "จัดเรียงลำดับไม่สำเร็จ");
      }
    } catch {
      onUpdated(previousMembers);
      onNotify("error", "จัดเรียงลำดับไม่สำเร็จ");
    }
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildMemberCsvTemplate();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "samosci-members-template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const openCsvModal = () => {
    setCsvMode("append");
    setCsvFileName("");
    setCsvParsedRows([]);
    setCsvErrors([]);
    if (csvInputRef.current) csvInputRef.current.value = "";
    setCsvOpen(true);
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    try {
      const text = await file.text();
      const result = parseMembersFromCsv(text);
      setCsvParsedRows(result.rows);
      setCsvErrors(result.errors);
    } catch {
      setCsvParsedRows([]);
      setCsvErrors(["ไม่สามารถอ่านไฟล์ CSV ได้"]);
    }
  };

  const handleConfirmCsvImport = async () => {
    if (csvParsedRows.length === 0) return;
    setImportingCsv(true);
    const baseStamp = Date.now();
    try {
      const importedMembers: Member[] = csvParsedRows.map((row, idx) => ({
        ...row,
        id: `mem-${baseStamp}-${idx + 1}`,
        order: idx + 1,
      }));

      const nextMembers: Member[] =
        csvMode === "replace"
          ? importedMembers
          : [
              ...members,
              ...importedMembers.map((m, idx) => ({
                ...m,
                order:
                  (members.length > 0
                    ? Math.max(...members.map((x) => x.order))
                    : 0) +
                  idx +
                  1,
              })),
            ];

      const res = await fetch("/api/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ members: nextMembers }),
      });
      const data = (await res.json()) as { members?: Member[]; error?: string };
      if (!res.ok || !data.members) {
        onNotify("error", data.error || "นำเข้าข้อมูล CSV ไม่สำเร็จ");
        return;
      }

      onUpdated(data.members);
      setCsvOpen(false);
      onNotify(
        "success",
        csvMode === "replace"
          ? `แทนที่ทำเนียบทั้งหมดด้วยข้อมูลใหม่ ${importedMembers.length} คนแล้ว`
          : `เพิ่มรายชื่อสมาชิกใหม่อีก ${importedMembers.length} คนเรียบร้อยแล้ว`
      );
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <>
      <div className="space-y-3">
        {/* Unified Studio Toolbar */}
        <div className="bg-white border border-[#080B11]/15 p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="กรองตามกลุ่มในทำเนียบ"
              className="inline-flex flex-wrap items-center gap-1.5"
            >
              {[
                { id: "all" as const, label: "ทั้งหมด", count: members.length },
                {
                  id: "committee" as const,
                  label: "กรรมการสโมสรฯ",
                  count: committeeCount,
                },
                {
                  id: "subcommittee" as const,
                  label: "อนุกรรมการ",
                  count: subcommitteeCount,
                },
              ].map((tab) => {
                const active = listFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setListFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-display text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#080B11] bg-[#080B11] text-[#FFE600]"
                        : "border-[#080B11]/15 bg-[#F4F4F0]/70 text-[#475569] hover:border-[#080B11] hover:text-[#080B11]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? "text-[#FFE600]" : "text-[#475569]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={members.length === 0}
                className="inline-flex items-center gap-1.5 border border-[#080B11]/20 bg-white px-3 py-1.5 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] disabled:opacity-45 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ส่งออก CSV</span>
              </button>

              <button
                type="button"
                onClick={openCsvModal}
                className="inline-flex items-center gap-1.5 border border-[#080B11]/20 bg-white px-3 py-1.5 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>นำเข้า CSV</span>
              </button>

              <button
                type="button"
                onClick={openCreateDrawer}
                className="inline-flex items-center gap-1.5 bg-[#080B11] px-3.5 py-1.5 font-display text-xs font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>เพิ่มรายชื่อ</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-[#080B11]/10">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#475569]" />
              <input
                type="search"
                aria-label="ค้นหารายชื่อในทำเนียบ"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ, ชื่อเล่น, ตำแหน่ง หรือฝ่าย..."
                className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 pl-9 pr-3 py-2 text-xs text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white transition-colors"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="กรองตามฝ่าย"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full sm:w-52 border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3 py-2 font-display text-xs font-medium text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
              >
                <option value="all">ทุกฝ่าย ({members.length})</option>
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#475569] px-1">
                {visibleMembers.length}/{members.length}
              </span>
            </div>
          </div>
        </div>

        {/* Dark Contextual Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="bg-[#080B11] text-white px-4 py-2.5 border border-[#080B11] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="bg-[#FFE600] text-[#080B11] px-2 py-0.5 font-mono text-xs font-bold tabular-nums">
                {selectedIds.size}
              </span>
              <span className="font-display text-xs font-semibold text-white">
                เลือกแล้ว {selectedIds.size} รายการ
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkMoveGroup("committee")}
                className="border border-white/20 bg-white/10 px-2.5 py-1 font-display text-xs font-medium text-white hover:bg-[#FFE600] hover:text-[#080B11] hover:border-[#FFE600] disabled:opacity-50 transition-colors"
              >
                ย้ายไปกรรมการฯ
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkMoveGroup("subcommittee")}
                className="border border-white/20 bg-white/10 px-2.5 py-1 font-display text-xs font-medium text-white hover:bg-white hover:text-[#080B11] disabled:opacity-50 transition-colors"
              >
                ย้ายไปอนุกรรมการ
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() =>
                  setDeleteTarget({
                    mode: "bulk",
                    count: selectedIds.size,
                  })
                }
                className="border border-rose-500/40 bg-rose-500/20 px-2.5 py-1 font-display text-xs font-semibold text-rose-200 hover:bg-rose-600 hover:text-white disabled:opacity-50 transition-colors"
              >
                ลบที่เลือก
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2 py-1 font-display text-xs text-white/70 hover:text-white"
              >
                ล้างการเลือก
              </button>
            </div>
          </div>
        )}

        {/* Structured Studio Table */}
        <div className="border border-[#080B11]/15 bg-white">
          {visibleMembers.length > 0 && (
            <>
              {/* Mobile Select-All Bar */}
              <div className="md:hidden px-3 py-2 border-b border-[#080B11]/15 bg-[#F4F4F0] flex items-center justify-between">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none font-display text-xs font-semibold text-[#080B11]">
                  <input
                    type="checkbox"
                    checked={
                      visibleMembers.length > 0 &&
                      visibleMembers.every((m) => selectedIds.has(m.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          visibleMembers.forEach((m) => next.add(m.id));
                          return next;
                        });
                      } else {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          visibleMembers.forEach((m) => next.delete(m.id));
                          return next;
                        });
                      }
                    }}
                    className="h-4 w-4 accent-[#080B11]"
                  />
                  <span>เลือกทั้งหมด ({visibleMembers.length})</span>
                </label>
              </div>

              {/* Desktop Table Header */}
              <div className="hidden md:grid md:grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_124px] items-center gap-3 bg-[#F4F4F0] border-b border-[#080B11]/15 px-3 py-2 text-[11px] font-display font-semibold text-[#080B11]/65">
                <div className="flex items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label="เลือกทั้งหมดในหน้านี้"
                    checked={
                      visibleMembers.length > 0 &&
                      visibleMembers.every((m) => selectedIds.has(m.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          visibleMembers.forEach((m) => next.add(m.id));
                          return next;
                        });
                      } else {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          visibleMembers.forEach((m) => next.delete(m.id));
                          return next;
                        });
                      }
                    }}
                    className="h-4 w-4 accent-[#080B11] cursor-pointer"
                  />
                </div>
                <div>สมาชิก</div>
                <div>ตำแหน่งและฝ่าย</div>
                <div>กลุ่มทำเนียบ</div>
                <div className="text-right pr-1">จัดการ</div>
              </div>
            </>
          )}

          {/* Rows */}
          {visibleMembers.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Users className="mx-auto h-8 w-8 text-slate-400" />
              <p className="text-sm text-[#475569]">
                ไม่พบรายชื่อที่ตรงกับกลุ่มหรือคำค้นหาที่เลือก
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#080B11]/10">
              {visibleMembers.map((mem, visibleIdx) => {
                const isSub = mem.group === "subcommittee";
                const isSvg = mem.imageUrl.toLowerCase().endsWith(".svg");
                const isEditing = editingId === mem.id && drawerOpen;
                const isChecked = selectedIds.has(mem.id);

                return (
                  <div
                    key={mem.id}
                    className={`grid grid-cols-1 md:grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_124px] items-start md:items-center gap-3 py-2.5 px-3 transition-colors ${
                      isEditing || isChecked
                        ? "bg-[#FFE600]/10"
                        : "hover:bg-[#FFE600]/5"
                    }`}
                  >
                    {/* Col 1: Checkbox + Mobile Inline Identity */}
                    <div className="hidden md:flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectId(mem.id)}
                        aria-label={`เลือก ${mem.name}`}
                        className="h-4 w-4 accent-[#080B11] cursor-pointer"
                      />
                    </div>

                    {/* Col 2: Member Avatar + Name */}
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectId(mem.id)}
                        aria-label={`เลือก ${mem.name}`}
                        className="md:hidden h-4 w-4 shrink-0 accent-[#080B11] cursor-pointer"
                      />
                      <div className="h-11 w-9 shrink-0 border border-[#080B11]/15 bg-[#080B11] overflow-hidden flex items-center justify-center">
                        <img
                          src={mem.imageUrl}
                          alt={mem.name}
                          className={`h-full w-full ${
                            isSvg
                              ? "object-contain p-0.5"
                              : "object-cover object-top"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-[#080B11] truncate">
                          {mem.name} {mem.nickname ? `(${mem.nickname})` : ""}
                        </h3>
                        <p className="text-xs text-[#475569] truncate">
                          {mem.yearAndMajor || "—"}
                        </p>
                      </div>
                    </div>

                    {/* Col 3: Role + Department */}
                    <div className="min-w-0 pl-7 md:pl-0">
                      <p className="font-display text-xs font-semibold text-[#080B11] truncate">
                        {mem.role}
                      </p>
                      <span className="mt-0.5 inline-block border border-[#080B11]/15 bg-[#F4F4F0] px-1.5 py-0.5 text-[11px] font-medium text-[#475569] truncate max-w-full">
                        {mem.department}
                      </span>
                    </div>

                    {/* Col 4: Group Badge */}
                    <div className="pl-7 md:pl-0">
                      <span
                        className={`inline-block px-2 py-0.5 font-display text-[11px] font-bold ${
                          isSub
                            ? "bg-[#080B11] text-white"
                            : "bg-[#FFE600] text-[#080B11] border border-[#080B11]/20"
                        }`}
                      >
                        {isSub ? "อนุกรรมการ" : "กรรมการสโมสรฯ"}
                      </span>
                    </div>

                    {/* Col 5: Actions */}
                    <div className="flex items-center justify-end gap-1 shrink-0 w-full md:w-auto">
                      <button
                        type="button"
                        disabled={visibleIdx <= 0}
                        onClick={() => handleMove(visibleIdx, -1)}
                        aria-label="เลื่อนขึ้น"
                        className="flex h-7 w-7 items-center justify-center border border-[#080B11]/15 bg-white text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] disabled:opacity-30 transition-colors"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={visibleIdx >= visibleMembers.length - 1}
                        onClick={() => handleMove(visibleIdx, 1)}
                        aria-label="เลื่อนลง"
                        className="flex h-7 w-7 items-center justify-center border border-[#080B11]/15 bg-white text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] disabled:opacity-30 transition-colors"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(mem)}
                        aria-label="แก้ไข"
                        className="flex h-7 w-7 items-center justify-center border border-[#080B11] bg-[#FFE600] text-[#080B11] hover:bg-[#080B11] hover:text-[#FFE600] transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            mode: "single",
                            id: mem.id,
                            name: mem.name,
                          })
                        }
                        aria-label="ลบ"
                        className="flex h-7 w-7 items-center justify-center border border-rose-500/30 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Slide-Over Form Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editingId ? "แก้ไขข้อมูลสมาชิก" : "เพิ่มรายชื่อในทำเนียบสโมสร"
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#080B11]/45 backdrop-blur-[2px] animate-modal-backdrop"
        >
          <div className="w-full max-w-xl bg-white border-l border-[#080B11]/15 h-full flex flex-col shadow-2xl">
            <form onSubmit={handleSubmit} className="flex flex-col h-full">
              {/* Dark Sticky Drawer Header */}
              <div className="px-6 py-4 bg-[#080B11] text-white border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    {editingId
                      ? "แก้ไขข้อมูลสมาชิก"
                      : "เพิ่มรายชื่อในทำเนียบสโมสร"}
                  </h3>
                  <p className="text-xs text-white/70">
                    ระบุกลุ่มทำเนียบ ตำแหน่ง หน้าที่ความรับผิดชอบ และช่องทางติดต่อ
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="ปิดหน้าต่าง"
                  className="flex h-9 w-9 items-center justify-center border border-white/15 bg-white/10 text-white hover:bg-[#FFE600] hover:text-[#080B11] hover:border-[#FFE600] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Section 01 */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#080B11]/10 pb-2">
                    <span className="bg-[#080B11] text-[#FFE600] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      01
                    </span>
                    <span className="font-display text-xs font-bold text-[#080B11]">
                      ข้อมูลพื้นฐาน
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                        ชื่อ - นามสกุล *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) =>
                          setForm({ ...form, name: e.target.value })
                        }
                        placeholder="เช่น ธนกฤต ศรีสุวรรณ"
                        className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                        ชื่อเล่น
                      </label>
                      <input
                        type="text"
                        value={form.nickname}
                        onChange={(e) =>
                          setForm({ ...form, nickname: e.target.value })
                        }
                        placeholder="เช่น ภูมิ"
                        className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                      ชั้นปีและสาขาวิชา
                    </label>
                    <input
                      type="text"
                      value={form.yearAndMajor}
                      onChange={(e) =>
                        setForm({ ...form, yearAndMajor: e.target.value })
                      }
                      placeholder="เช่น ชั้นปีที่ 3 · วิทยาการคอมพิวเตอร์"
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {/* Section 02 */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#080B11]/10 pb-2">
                    <span className="bg-[#080B11] text-[#FFE600] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      02
                    </span>
                    <span className="font-display text-xs font-bold text-[#080B11]">
                      ตำแหน่งและฝ่าย
                    </span>
                  </div>

                  <div>
                    <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                      กลุ่มในทำเนียบสโมสร *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, group: "committee" })}
                        className={`border px-3 py-2 font-display text-xs font-bold transition-colors ${
                          form.group === "committee"
                            ? "border-[#080B11] bg-[#FFE600] text-[#080B11]"
                            : "border-[#080B11]/15 bg-[#F4F4F0]/60 text-[#475569] hover:border-[#080B11] hover:text-[#080B11]"
                        }`}
                      >
                        กรรมการสโมสรฯ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, group: "subcommittee" })
                        }
                        className={`border px-3 py-2 font-display text-xs font-bold transition-colors ${
                          form.group === "subcommittee"
                            ? "border-[#080B11] bg-[#080B11] text-[#FFE600]"
                            : "border-[#080B11]/15 bg-[#F4F4F0]/60 text-[#475569] hover:border-[#080B11] hover:text-[#080B11]"
                        }`}
                      >
                        อนุกรรมการ
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                        ตำแหน่ง *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.role}
                        onChange={(e) =>
                          setForm({ ...form, role: e.target.value })
                        }
                        placeholder="เช่น นายกสโมสรนักศึกษา"
                        className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                        ฝ่าย (Department)
                      </label>
                      <input
                        type="text"
                        list="member-departments"
                        value={form.department}
                        onChange={(e) =>
                          setForm({ ...form, department: e.target.value })
                        }
                        className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                      <datalist id="member-departments">
                        {DEPARTMENT_SUGGESTIONS.map((d) => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                </div>

                {/* Section 03 */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#080B11]/10 pb-2">
                    <span className="bg-[#080B11] text-[#FFE600] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      03
                    </span>
                    <span className="font-display text-xs font-bold text-[#080B11]">
                      รูปภาพและข้อมูลเพิ่มเติม
                    </span>
                  </div>

                  <ImageField
                    label="รูปภาพประจำตัว (แสดงในหน้าเว็บและป๊อปอัป)"
                    value={form.imageUrl}
                    onChange={(url) => setForm({ ...form, imageUrl: url })}
                    aspectClass="aspect-[4/5]"
                  />

                  <div>
                    <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                      รายละเอียดหน้าที่ความรับผิดชอบ
                    </label>
                    <textarea
                      rows={3}
                      value={form.bio}
                      onChange={(e) =>
                        setForm({ ...form, bio: e.target.value })
                      }
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                      คติประจำใจ (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      value={form.quote}
                      onChange={(e) =>
                        setForm({ ...form, quote: e.target.value })
                      }
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {/* Section 04 */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#080B11]/10 pb-2">
                    <span className="bg-[#080B11] text-[#FFE600] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      04
                    </span>
                    <span className="font-display text-xs font-bold text-[#080B11]">
                      ช่องทางติดต่อ
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={form.contacts.line || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          contacts: { ...form.contacts, line: e.target.value },
                        })
                      }
                      placeholder="LINE ID"
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                    <input
                      type="text"
                      value={form.contacts.instagram || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          contacts: {
                            ...form.contacts,
                            instagram: e.target.value,
                          },
                        })
                      }
                      placeholder="Instagram (เช่น @name หรือ URL)"
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                    <input
                      type="text"
                      value={form.contacts.facebook || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          contacts: {
                            ...form.contacts,
                            facebook: e.target.value,
                          },
                        })
                      }
                      placeholder="Facebook (URL หรือชื่อ)"
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                    <input
                      type="email"
                      value={form.contacts.email || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          contacts: { ...form.contacts, email: e.target.value },
                        })
                      }
                      placeholder="Email (เช่น name@psu.ac.th)"
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Drawer Sticky White Footer */}
              <div className="px-6 py-4 border-t border-[#080B11]/15 bg-white flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="border border-[#080B11]/20 bg-white px-4 py-2.5 font-display text-xs sm:text-sm font-medium text-[#080B11] hover:border-[#080B11] transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 bg-[#080B11] px-5 py-2.5 font-display text-xs sm:text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-50 transition-colors"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingId ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>
                    {saving
                      ? "กำลังบันทึก..."
                      : editingId
                        ? "บันทึกการแก้ไขข้อมูล"
                        : "เพิ่มรายชื่อในทำเนียบ"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Drawer Modal */}
      {csvOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#080B11]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !importingCsv && setCsvOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] bg-white border border-[#080B11]/[0.15] border-t-4 border-t-[#FFE600] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#080B11]/[0.12] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center bg-[#080B11] text-[#FFE600]">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#080B11]">
                    นำเข้ารายชื่อทำเนียบจาก CSV
                  </h3>
                  <p className="text-xs text-[#475569]">
                    รองรับไฟล์ UTF-8 CSV จาก Excel / Google Sheets พร้อมตรวจสอบตัวอย่างก่อนบันทึก
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => setCsvOpen(false)}
                aria-label="ปิดหน้าต่างนำเข้า CSV"
                className="flex h-9 w-9 items-center justify-center border border-[#080B11]/15 text-[#080B11] hover:bg-[#080B11] hover:text-[#FFE600] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Step 1: Download Template & Upload File */}
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#080B11]/[0.12] bg-[#F4F4F0]/60 p-4">
                <div className="space-y-0.5">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#080B11]">
                    1. เตรียมไฟล์รายชื่อตามรูปแบบแม่แบบ
                  </p>
                  <p className="text-xs text-[#475569]">
                    คอลัมน์ที่จำเป็น: <code>name</code>, <code>role</code> · ระบุ <code>group</code> เป็น <code>committee</code> หรือ <code>subcommittee</code> (หรือพิมพ์ไทยว่า อนุกรรมการ)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex items-center gap-1.5 border border-[#080B11]/25 bg-white px-3.5 py-2 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-[#FFE600] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>ดาวน์โหลดไฟล์แม่แบบ CSV</span>
                </button>
              </div>

              {/* Step 2: Choose Mode & File */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="font-display text-xs font-semibold text-[#080B11]">
                    2. รูปแบบการนำเข้าข้อมูล
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCsvMode("append")}
                      className={`border px-3 py-2.5 text-left transition-colors ${
                        csvMode === "append"
                          ? "border-[#080B11] bg-[#080B11] text-[#FFE600]"
                          : "border-[#080B11]/20 bg-white text-[#080B11] hover:border-[#080B11]"
                      }`}
                    >
                      <p className="font-display text-xs font-bold">เพิ่มต่อท้าย (Append)</p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          csvMode === "append" ? "text-slate-300" : "text-[#475569]"
                        }`}
                      >
                        เก็บรายชื่อเดิมไว้ทั้งหมด
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCsvMode("replace")}
                      className={`border px-3 py-2.5 text-left transition-colors ${
                        csvMode === "replace"
                          ? "border-[#080B11] bg-[#FFE600] text-[#080B11]"
                          : "border-[#080B11]/20 bg-white text-[#080B11] hover:border-[#080B11]"
                      }`}
                    >
                      <p className="font-display text-xs font-bold">แทนที่ทั้งหมด (Replace)</p>
                      <p className="text-[11px] mt-0.5 text-[#475569]">
                        ล้างชุดเดิมแล้วใส่ชุดใหม่
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="font-display text-xs font-semibold text-[#080B11]">
                    3. เลือกไฟล์ CSV จากเครื่อง
                  </p>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="w-full h-[60px] border border-dashed border-[#080B11]/35 bg-[#F4F4F0]/50 px-4 flex items-center justify-center gap-2 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] transition-colors"
                  >
                    <Upload className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {csvFileName || "คลิกเพื่อเลือกไฟล์ .csv ..."}
                    </span>
                  </button>
                </div>
              </div>

              {/* Validation Errors / Warnings */}
              {csvErrors.length > 0 && (
                <div className="border border-amber-500/40 bg-amber-50 p-3.5 space-y-1">
                  <p className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>พบข้อสังเกตในบางแถว ({csvErrors.length} รายการ — แถวที่ไม่สมบูรณ์จะถูกข้าม):</span>
                  </p>
                  <ul className="list-disc pl-5 text-xs text-amber-800 space-y-0.5 max-h-24 overflow-y-auto">
                    {csvErrors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Preview Table */}
              {csvParsedRows.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-xs sm:text-sm font-bold text-[#080B11]">
                      ตัวอย่างข้อมูลพร้อมนำเข้า ({csvParsedRows.length} คน)
                    </p>
                    <span className="font-mono text-[11px] text-[#475569]">
                      กรรมการ{" "}
                      {csvParsedRows.filter((r) => r.group === "committee").length}{" "}
                      · อนุกรรมการ{" "}
                      {csvParsedRows.filter((r) => r.group === "subcommittee").length}
                    </span>
                  </div>

                  <div className="border border-[#080B11]/[0.12] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F4F4F0] border-b border-[#080B11]/[0.12] font-display text-[#080B11]">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">ชื่อ-สกุล</th>
                          <th className="px-3 py-2">กลุ่ม</th>
                          <th className="px-3 py-2">ตำแหน่ง</th>
                          <th className="px-3 py-2">ฝ่าย</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#080B11]/[0.1]">
                        {csvParsedRows.slice(0, 10).map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#475569]">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 font-medium text-[#080B11]">
                              {row.name}
                              {row.nickname ? ` (${row.nickname})` : ""}
                            </td>
                            <td className="px-3 py-2">
                              {row.group === "subcommittee" ? (
                                <span className="border border-[#080B11]/20 bg-[#F4F4F0] px-1.5 py-0.5 text-[10px] font-semibold">
                                  อนุกรรมการ
                                </span>
                              ) : (
                                <span className="bg-[#FFE600] px-1.5 py-0.5 text-[10px] font-semibold">
                                  กรรมการฯ
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-[#475569]">{row.role}</td>
                            <td className="px-3 py-2 text-[#475569]">{row.department}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {csvParsedRows.length > 10 && (
                    <p className="text-[11px] text-[#475569]">
                      กำลังแสดง 10 รายชื่อแรก จากทั้งหมด {csvParsedRows.length} รายชื่อ
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#080B11]/[0.12] bg-[#F4F4F0]/70 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => setCsvOpen(false)}
                className="border border-[#080B11]/20 bg-white px-4 py-2.5 font-display text-xs sm:text-sm font-medium text-[#080B11] hover:border-[#080B11] transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={importingCsv || csvParsedRows.length === 0}
                onClick={() => void handleConfirmCsvImport()}
                className="inline-flex items-center gap-2 bg-[#080B11] px-5 py-2.5 font-display text-xs sm:text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-45 transition-colors"
              >
                {importingCsv ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>
                  {importingCsv
                    ? "กำลังนำเข้า..."
                    : csvMode === "replace"
                      ? `ยืนยันแทนที่ทั้งทำเนียบ (${csvParsedRows.length} คน)`
                      : `ยืนยันเพิ่มเข้าทำเนียบ (${csvParsedRows.length} คน)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        busy={deleting}
        title={
          deleteTarget?.mode === "bulk"
            ? `ยืนยันลบรายชื่อที่เลือก (${deleteTarget.count ?? 0} คน)`
            : "ยืนยันลบรายชื่อสมาชิก"
        }
        description={
          deleteTarget?.mode === "bulk"
            ? `ต้องการลบสมาชิกที่เลือกทั้งหมด ${deleteTarget.count ?? 0} คน ออกจากทำเนียบสโมสรฯ ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้`
            : `ต้องการลบ "${deleteTarget?.name || ""}" ออกจากรายชื่อทำเนียบสโมสรฯ ใช่หรือไม่?`
        }
        confirmLabel="ยืนยันการลบ"
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
