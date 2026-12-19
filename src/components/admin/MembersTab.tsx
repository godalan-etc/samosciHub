"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageField } from "@/components/admin/ImageField";
import { Member } from "@/types/hub";

interface MembersTabProps {
  members: Member[];
  onUpdated: (members: Member[]) => void;
  onNotify: (type: "success" | "error", text: string) => void;
  onUnauthorized?: () => void;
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

function getMemberInitials(name: string): string {
  const letters = name.match(/[ก-ฮA-Za-z]/g);
  if (!letters || letters.length === 0) return "?";
  return letters.slice(0, 2).join("").toUpperCase();
}

function isPlaceholderAvatar(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return !trimmed || trimmed.endsWith(".svg");
}

export function MembersTab({
  members,
  onUpdated,
  onNotify,
  onUnauthorized,
}: MembersTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_MEMBER);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<
    "all" | "committee" | "subcommittee"
  >("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleteTarget) {
        setDrawerOpen(false);
        setEditingId(null);
        setForm(EMPTY_MEMBER);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen, deleteTarget]);

  const {
    committeeCount,
    subcommitteeCount,
    departments,
    activeDepartment,
    visibleMembers,
  } = useMemo(() => {
    const committeeTotal = members.filter(
      (m) => m.group !== "subcommittee"
    ).length;
    const subcommitteeTotal = members.filter(
      (m) => m.group === "subcommittee"
    ).length;

    const deptSet = new Set<string>();
    for (const m of members) {
      const dept = m.department.trim();
      if (dept) deptSet.add(dept);
    }
    const departmentList = Array.from(deptSet);
    const resolvedDept =
      departmentFilter !== "all" && departmentList.includes(departmentFilter)
        ? departmentFilter
        : "all";

    const q = searchQuery.trim().toLowerCase();
    const byGroup =
      groupFilter === "all"
        ? members
        : members.filter((m) =>
            groupFilter === "subcommittee"
              ? m.group === "subcommittee"
              : m.group !== "subcommittee"
          );

    const byDept =
      resolvedDept === "all"
        ? byGroup
        : byGroup.filter((m) => m.department.trim() === resolvedDept);

    const filtered = q
      ? byDept.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.nickname.toLowerCase().includes(q) ||
            m.role.toLowerCase().includes(q) ||
            m.department.toLowerCase().includes(q) ||
            m.yearAndMajor.toLowerCase().includes(q)
        )
      : byDept;

    return {
      committeeCount: committeeTotal,
      subcommitteeCount: subcommitteeTotal,
      departments: departmentList,
      activeDepartment: resolvedDept,
      visibleMembers: filtered,
    };
  }, [members, searchQuery, groupFilter, departmentFilter]);

  const editingIndex = editingId
    ? members.findIndex((m) => m.id === editingId)
    : -1;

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
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const data = (await res.json()) as { members?: Member[]; error?: string };
      if (!res.ok || !data.members) {
        onNotify("error", data.error || "บันทึกข้อมูลสมาชิกไม่สำเร็จ");
        return;
      }
      onUpdated(data.members);
      onNotify(
        "success",
        editingId ? "อัปเดตข้อมูลสมาชิกแล้ว" : "เพิ่มรายชื่อสมาชิกใหม่แล้ว"
      );
      closeDrawer();
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/members?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const data = (await res.json()) as { members?: Member[]; error?: string };
      if (!res.ok || !data.members) {
        onNotify("error", data.error || "ลบข้อมูลไม่สำเร็จ");
        return;
      }
      if (editingId === deleteTarget.id) closeDrawer();
      onUpdated(data.members);
      onNotify("success", "ลบรายชื่อสมาชิกแล้ว");
      setDeleteTarget(null);
    } catch {
      onNotify("error", "เกิดข้อผิดพลาดในการลบข้อมูล");
    } finally {
      setDeleting(false);
    }
  };

  const handleMoveEditing = async (direction: -1 | 1) => {
    if (editingIndex === -1) return;
    const targetIdx = editingIndex + direction;
    if (targetIdx < 0 || targetIdx >= members.length) return;

    const previousMembers = members;
    const reordered = [...members];
    const temp = reordered[editingIndex];
    reordered[editingIndex] = reordered[targetIdx];
    reordered[targetIdx] = temp;
    const normalized = reordered.map((m, idx) => ({ ...m, order: idx + 1 }));

    onUpdated(normalized);
    setReordering(true);
    try {
      const res = await fetch("/api/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ members: normalized }),
      });
      if (res.status === 401) {
        onUpdated(previousMembers);
        onUnauthorized?.();
        return;
      }
      const data = (await res.json()) as { members?: Member[] };
      if (res.ok && data.members) {
        onUpdated(data.members);
        onNotify("success", "อัปเดตลำดับทำเนียบแล้ว");
      } else {
        onUpdated(previousMembers);
        onNotify("error", "จัดเรียงลำดับไม่สำเร็จ");
      }
    } catch {
      onUpdated(previousMembers);
      onNotify("error", "จัดเรียงลำดับไม่สำเร็จ");
    } finally {
      setReordering(false);
    }
  };

  return (
    <>
      <div>
        {/* Balanced Page Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#080B11]">
              ทำเนียบสโมสรฯ
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {members.length} คน · คลิกที่รายชื่อเพื่อแก้ไขหรือจัดลำดับ
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                aria-label="ค้นหารายชื่อในทำเนียบ"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อหรือตำแหน่ง..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-2 text-sm text-[#080B11] placeholder:text-slate-400 focus:border-[#080B11] focus:bg-white transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-display text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มสมาชิก</span>
            </button>
          </div>
        </div>

        {/* Clean Group Filter Tabs & Department Dropdown */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="ตัวกรองหมวดหมู่ทำเนียบสโมสร"
            className="flex flex-wrap items-center gap-1.5"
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
              const active = groupFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGroupFilter(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-display text-sm transition-colors ${
                    active
                      ? "bg-slate-100 text-slate-900 font-semibold"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 font-medium"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? "text-slate-700" : "text-slate-400"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="กรองตามฝ่าย"
              value={activeDepartment}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-sm text-slate-700 hover:border-slate-300 transition-colors"
            >
              <option value="all">ทุกฝ่าย</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clean Minimal Directory Table */}
        <div className="mt-4 overflow-x-auto">
          {visibleMembers.length === 0 ? (
            <div className="py-16 text-center space-y-2.5 border-t border-slate-100">
              <Users className="mx-auto h-7 w-7 text-slate-300" />
              <p className="text-sm text-slate-500">
                {searchQuery.trim() || activeDepartment !== "all"
                  ? "ไม่พบรายชื่อที่ตรงกับตัวกรอง"
                  : "ยังไม่มีรายชื่อในหมวดนี้"}
              </p>
              {(searchQuery.trim() ||
                activeDepartment !== "all" ||
                groupFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setGroupFilter("all");
                    setDepartmentFilter("all");
                  }}
                  className="inline-flex items-center rounded-md px-3 py-1.5 font-display text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 font-display text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">ชื่อ - ตำแหน่ง</th>
                  <th className="py-3 px-4 hidden md:table-cell">ฝ่าย</th>
                  <th className="py-3 px-4 hidden lg:table-cell">
                    ชั้นปี / สาขา
                  </th>
                  <th className="py-3 pl-2 sm:pl-4 text-right w-24 sm:w-36">
                    หมวดหมู่
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleMembers.map((mem) => {
                  const placeholder = isPlaceholderAvatar(mem.imageUrl);
                  const isSub = mem.group === "subcommittee";
                  return (
                    <tr
                      key={mem.id}
                      tabIndex={0}
                      role="button"
                      onClick={() => startEdit(mem)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          startEdit(mem);
                        }
                      }}
                      className="group cursor-pointer hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-3.5 pr-3 sm:pr-4 max-w-[210px] sm:max-w-none">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {placeholder ? (
                            <div className="h-10 w-10 shrink-0 rounded-full border border-slate-200/80 bg-slate-100 flex items-center justify-center font-display text-xs font-bold text-slate-700">
                              {getMemberInitials(mem.name)}
                            </div>
                          ) : (
                            <div className="h-10 w-10 shrink-0 rounded-full border border-slate-200/80 bg-slate-100 overflow-hidden">
                              <img
                                src={mem.imageUrl}
                                alt={mem.name}
                                className="h-full w-full object-cover object-top"
                              />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-display text-base font-semibold text-[#080B11] truncate">
                              {mem.name}{" "}
                              {mem.nickname ? `(${mem.nickname})` : ""}
                            </p>
                            <p className="text-sm text-slate-500 truncate">
                              {mem.role}
                              {mem.department && (
                                <span className="md:hidden">
                                  {" "}
                                  · {mem.department}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 hidden md:table-cell text-sm text-slate-600 whitespace-nowrap">
                        {mem.department || "-"}
                      </td>

                      <td className="py-3.5 px-4 hidden lg:table-cell text-sm text-slate-500 truncate max-w-[220px]">
                        {mem.yearAndMajor || "-"}
                      </td>

                      <td className="py-3.5 pl-2 sm:pl-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-display text-xs font-medium ${
                              isSub
                                ? "border border-slate-200 bg-white text-slate-600"
                                : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {isSub ? "อนุกรรมการ" : "กรรมการฯ"}
                          </span>
                          <ChevronRight className="hidden sm:block h-4 w-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
          className="fixed inset-0 z-50 flex justify-end bg-[#080B11]/35 backdrop-blur-[2px] animate-modal-backdrop"
        >
          <div className="w-full max-w-xl bg-white md:rounded-l-2xl h-full flex flex-col shadow-2xl overflow-hidden">
            <form onSubmit={handleSubmit} className="flex flex-col h-full">
              <div className="px-6 py-5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#080B11]">
                    {editingId
                      ? "แก้ไขข้อมูลสมาชิก"
                      : "เพิ่มรายชื่อในทำเนียบสโมสร"}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    ระบุกลุ่มทำเนียบ ตำแหน่ง หน้าที่ความรับผิดชอบ และช่องทางติดต่อ
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="ปิดหน้าต่าง"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-[#080B11] hover:bg-slate-100 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-3.5">
                  <p className="font-display text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
                    ข้อมูลพื้นฐาน
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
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
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                        ชื่อเล่น
                      </label>
                      <input
                        type="text"
                        value={form.nickname}
                        onChange={(e) =>
                          setForm({ ...form, nickname: e.target.value })
                        }
                        placeholder="เช่น ภูมิ"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      ชั้นปีและสาขาวิชา
                    </label>
                    <input
                      type="text"
                      value={form.yearAndMajor}
                      onChange={(e) =>
                        setForm({ ...form, yearAndMajor: e.target.value })
                      }
                      placeholder="เช่น ชั้นปีที่ 3 · วิทยาการคอมพิวเตอร์"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-3.5">
                  <p className="font-display text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
                    ตำแหน่งและฝ่าย
                  </p>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      กลุ่มในทำเนียบสโมสร *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, group: "committee" })}
                        className={`rounded-lg border px-3 py-2 font-display text-xs font-bold transition-colors ${
                          form.group === "committee"
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300 hover:text-[#080B11]"
                        }`}
                      >
                        กรรมการสโมสรฯ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, group: "subcommittee" })
                        }
                        className={`rounded-lg border px-3 py-2 font-display text-xs font-bold transition-colors ${
                          form.group === "subcommittee"
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300 hover:text-[#080B11]"
                        }`}
                      >
                        อนุกรรมการ
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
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
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                        ฝ่าย (Department)
                      </label>
                      <input
                        type="text"
                        list="member-departments"
                        value={form.department}
                        onChange={(e) =>
                          setForm({ ...form, department: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                      />
                      <datalist id="member-departments">
                        {DEPARTMENT_SUGGESTIONS.map((d) => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  {editingId && editingIndex !== -1 && (
                    <div className="pt-3 flex items-center justify-between gap-3 border-t border-slate-100">
                      <span className="font-display text-xs font-medium text-slate-500">
                        ลำดับการแสดงผล ({editingIndex + 1} / {members.length})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={reordering || editingIndex === 0}
                          onClick={() => void handleMoveEditing(-1)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-display text-xs font-medium text-[#080B11] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-35 transition-colors"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          <span>เลื่อนขึ้น</span>
                        </button>
                        <button
                          type="button"
                          disabled={
                            reordering || editingIndex === members.length - 1
                          }
                          onClick={() => void handleMoveEditing(1)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-display text-xs font-medium text-[#080B11] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-35 transition-colors"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                          <span>เลื่อนลง</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3.5">
                  <p className="font-display text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
                    รูปภาพและข้อมูลเพิ่มเติม
                  </p>

                  <ImageField
                    label="รูปภาพประจำตัว (แสดงในหน้าเว็บและป๊อปอัป)"
                    value={form.imageUrl}
                    onChange={(url) => setForm({ ...form, imageUrl: url })}
                    aspectClass="aspect-[4/5]"
                    onUnauthorized={onUnauthorized}
                  />

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      รายละเอียดหน้าที่ความรับผิดชอบ
                    </label>
                    <textarea
                      rows={3}
                      value={form.bio}
                      onChange={(e) =>
                        setForm({ ...form, bio: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      คติประจำใจ (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      value={form.quote}
                      onChange={(e) =>
                        setForm({ ...form, quote: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-3.5">
                  <p className="font-display text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
                    ช่องทางติดต่อส่วนตัว
                  </p>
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
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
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
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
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
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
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
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200/80 bg-white flex items-center justify-between gap-2.5 shrink-0">
                <div>
                  {editingId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setDeleteTarget({ id: editingId, name: form.name })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-display text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ลบสมาชิกนี้</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-display text-xs sm:text-sm font-medium text-slate-600 hover:border-slate-300 hover:text-[#080B11] transition-colors"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2 font-display text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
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
                          ? "บันทึก"
                          : "เพิ่มสมาชิก"}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        busy={deleting}
        title="ยืนยันลบรายชื่อสมาชิก"
        description={`ต้องการลบ "${deleteTarget?.name || ""}" ออกจากรายชื่อทำเนียบสโมสรฯ ใช่หรือไม่?`}
        confirmLabel="ยืนยันการลบ"
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
