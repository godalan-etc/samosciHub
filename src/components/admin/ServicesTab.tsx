"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageField } from "@/components/admin/ImageField";
import { ServiceStatus, ServiceWebsite } from "@/types/hub";

interface ServicesTabProps {
  services: ServiceWebsite[];
  onUpdated: (services: ServiceWebsite[]) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

const EMPTY_SERVICE: Omit<ServiceWebsite, "id" | "order"> = {
  title: "",
  description: "",
  url: "",
  imageUrl: "/assets/services/service-1.svg",
  category: "บริการพัสดุและสถานที่",
  status: "active",
  featured: false,
};

const CATEGORY_SUGGESTIONS = [
  "บริการพัสดุและสถานที่",
  "วิชาการและการเรียน",
  "กิจกรรมนักศึกษา",
  "สวัสดิการและร้องเรียน",
  "บริการทั่วไป",
];

function getStatusPill(status: ServiceStatus) {
  switch (status) {
    case "active":
      return {
        label: "เปิดใช้งาน",
        className: "border-emerald-600/25 bg-emerald-50 text-emerald-800",
      };
    case "coming_soon":
      return {
        label: "เร็ว ๆ นี้",
        className: "border-amber-600/25 bg-amber-50 text-amber-800",
      };
    case "maintenance":
      return {
        label: "ปิดปรับปรุง",
        className: "border-rose-600/25 bg-rose-50 text-rose-700",
      };
  }
}

export function ServicesTab({
  services,
  onUpdated,
  onNotify,
}: ServicesTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_SERVICE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | ServiceStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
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

  const activeCount = useMemo(
    () => services.filter((s) => s.status === "active").length,
    [services]
  );
  const comingSoonCount = useMemo(
    () => services.filter((s) => s.status === "coming_soon").length,
    [services]
  );
  const maintenanceCount = useMemo(
    () => services.filter((s) => s.status === "maintenance").length,
    [services]
  );

  const visibleServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      const matchStatus = statusFilter === "all" || s.status === statusFilter;
      const matchSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.url.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [services, statusFilter, searchQuery]);

  const openCreateDrawer = () => {
    setEditingId(null);
    setForm(EMPTY_SERVICE);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingId(null);
    setForm(EMPTY_SERVICE);
  };

  const startEdit = (srv: ServiceWebsite) => {
    setEditingId(srv.id);
    setForm({
      title: srv.title,
      description: srv.description,
      url: srv.url,
      imageUrl: srv.imageUrl,
      category: srv.category,
      status: srv.status,
      featured: srv.featured,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.url.trim()) {
      onNotify("error", "กรุณากรอกชื่อเว็บไซต์และลิงก์ URL");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/services", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = (await res.json()) as {
        services?: ServiceWebsite[];
        error?: string;
      };
      if (!res.ok || !data.services) {
        onNotify("error", data.error || "บันทึกข้อมูลไม่สำเร็จ");
        return;
      }
      onUpdated(data.services);
      onNotify(
        "success",
        editingId
          ? "อัปเดตข้อมูลเว็บไซต์บริการแล้ว"
          : "เพิ่มเว็บไซต์บริการใหม่เรียบร้อยแล้ว"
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
        `/api/services?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as {
        services?: ServiceWebsite[];
        error?: string;
      };
      if (!res.ok || !data.services) {
        onNotify("error", data.error || "ลบข้อมูลไม่สำเร็จ");
        return;
      }
      if (editingId === deleteTarget.id) closeDrawer();
      onUpdated(data.services);
      onNotify("success", "ลบเว็บไซต์บริการแล้ว");
      setDeleteTarget(null);
    } catch {
      onNotify("error", "เกิดข้อผิดพลาดในการลบข้อมูล");
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickStatusChange = async (
    id: string,
    nextStatus: ServiceStatus
  ) => {
    const previousServices = services;
    const optimistic = services.map((s) =>
      s.id === id ? { ...s, status: nextStatus } : s
    );
    onUpdated(optimistic);
    setStatusBusyId(id);
    try {
      const res = await fetch("/api/services", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      const data = (await res.json()) as {
        services?: ServiceWebsite[];
        error?: string;
      };
      if (!res.ok || !data.services) {
        onUpdated(previousServices);
        onNotify("error", data.error || "เปลี่ยนสถานะบริการไม่สำเร็จ");
        return;
      }
      onUpdated(data.services);
      onNotify("success", "อัปเดตสถานะเว็บไซต์บริการแล้ว");
    } catch {
      onUpdated(previousServices);
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleMove = async (visibleIdx: number, direction: -1 | 1) => {
    const targetVisibleIdx = visibleIdx + direction;
    if (targetVisibleIdx < 0 || targetVisibleIdx >= visibleServices.length) {
      return;
    }

    const currentSrv = visibleServices[visibleIdx];
    const swapSrv = visibleServices[targetVisibleIdx];
    const currentFullIdx = services.findIndex((s) => s.id === currentSrv.id);
    const swapFullIdx = services.findIndex((s) => s.id === swapSrv.id);
    if (currentFullIdx === -1 || swapFullIdx === -1) return;

    const previousServices = services;
    const reordered = [...services];
    const temp = reordered[currentFullIdx];
    reordered[currentFullIdx] = reordered[swapFullIdx];
    reordered[swapFullIdx] = temp;
    const normalized = reordered.map((srv, idx) => ({ ...srv, order: idx + 1 }));

    onUpdated(normalized);
    try {
      const res = await fetch("/api/services", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ services: normalized }),
      });
      const data = (await res.json()) as { services?: ServiceWebsite[] };
      if (res.ok && data.services) {
        onUpdated(data.services);
        onNotify("success", "อัปเดตลำดับการแสดงผลแล้ว");
      } else {
        onUpdated(previousServices);
        onNotify("error", "จัดเรียงลำดับไม่สำเร็จ");
      }
    } catch {
      onUpdated(previousServices);
      onNotify("error", "จัดเรียงลำดับไม่สำเร็จ");
    }
  };

  return (
    <>
      {/* Full-Width Proportional List Card */}
      <div className="border border-[#080B11]/[0.12] bg-white">
        {/* Toolbar Header + Status Filter Strip */}
        <div className="p-5 sm:p-6 pb-0 border-b border-[#080B11]/[0.12] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#080B11]">
                เว็บไซต์บริการทั้งหมด ({visibleServices.length} / {services.length})
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                สลับสถานะด่วนจากแถวรายการ กดลูกศรขึ้น-ลงเพื่อจัดลำดับ หรือเปิดแก้ไขรายละเอียด
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-60 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#475569]" />
                <input
                  type="search"
                  aria-label="ค้นหาเว็บไซต์บริการ"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อบริการ..."
                  className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 pl-9 pr-3 py-2 text-xs text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={openCreateDrawer}
                className="inline-flex shrink-0 items-center gap-1.5 bg-[#080B11] px-4 py-2 font-display text-xs sm:text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มเว็บไซต์บริการ</span>
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="กรองตามสถานะบริการ"
            className="flex items-center gap-6 overflow-x-auto no-scrollbar"
          >
            {[
              { id: "all" as const, label: "ทั้งหมด", count: services.length },
              { id: "active" as const, label: "เปิดใช้งาน", count: activeCount },
              {
                id: "coming_soon" as const,
                label: "เร็ว ๆ นี้",
                count: comingSoonCount,
              },
              {
                id: "maintenance" as const,
                label: "ปิดปรับปรุง",
                count: maintenanceCount,
              },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`relative shrink-0 inline-flex items-baseline gap-1.5 pb-3 pt-1 font-display text-xs sm:text-sm transition-colors ${
                    active
                      ? "font-semibold text-[#080B11]"
                      : "font-medium text-[#475569] hover:text-[#080B11]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#475569]">
                    {tab.count}
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#080B11]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rows */}
        {visibleServices.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Globe className="mx-auto h-8 w-8 text-slate-400" />
            <p className="text-sm text-[#475569]">
              {services.length === 0
                ? "ยังไม่มีเว็บไซต์บริการ กดปุ่ม '+ เพิ่มเว็บไซต์บริการ' ด้านบน"
                : "ไม่พบเว็บไซต์บริการที่ตรงกับคำค้นหา"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#080B11]/10">
            {visibleServices.map((srv, idx) => {
              const statusPill = getStatusPill(srv.status);
              const isSvg = srv.imageUrl.toLowerCase().endsWith(".svg");
              const isEditing = editingId === srv.id && drawerOpen;

              return (
                <div
                  key={srv.id}
                  className={`flex flex-col sm:flex-row gap-4 p-4 sm:px-6 items-start sm:items-center justify-between transition-colors ${
                    isEditing ? "bg-[#FFE600]/10" : "hover:bg-[#F4F4F0]/50"
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    <div className="h-14 w-20 sm:h-16 sm:w-24 shrink-0 border border-[#080B11]/[0.12] bg-[#F4F4F0] overflow-hidden flex items-center justify-center">
                      <img
                        src={srv.imageUrl}
                        alt={srv.title}
                        className={`h-full w-full ${
                          isSvg ? "object-contain p-1" : "object-cover"
                        }`}
                      />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="border border-[#080B11]/15 bg-[#F4F4F0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#080B11]">
                          {srv.category}
                        </span>
                        <span
                          className={`border px-2 py-0.5 font-mono text-[11px] font-medium ${statusPill.className}`}
                        >
                          {statusPill.label}
                        </span>
                        {srv.featured && (
                          <span className="bg-[#FFE600] border border-[#080B11] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#080B11]">
                            ★ แนะนำ
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-sm sm:text-base font-bold text-[#080B11] truncate">
                        {srv.title}
                      </h3>

                      <p className="text-xs text-[#475569] line-clamp-1">
                        {srv.description}
                      </p>

                      <a
                        href={srv.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#080B11] underline underline-offset-2 hover:text-[#475569]"
                      >
                        <span className="truncate max-w-[200px] sm:max-w-[340px]">
                          {srv.url}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                    <select
                      aria-label={`เปลี่ยนสถานะของ ${srv.title}`}
                      disabled={statusBusyId === srv.id}
                      value={srv.status}
                      onChange={(e) =>
                        void handleQuickStatusChange(
                          srv.id,
                          e.target.value as ServiceStatus
                        )
                      }
                      className="h-9 border border-[#080B11]/15 bg-white px-2.5 font-display text-xs font-medium text-[#080B11] hover:border-[#080B11] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <option value="active">เปิดใช้งาน</option>
                      <option value="coming_soon">เร็ว ๆ นี้</option>
                      <option value="maintenance">ปิดปรับปรุง</option>
                    </select>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      aria-label="เลื่อนขึ้น"
                      className="flex h-9 w-9 items-center justify-center border border-[#080B11]/15 bg-white text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] disabled:opacity-30 transition-colors"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === visibleServices.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label="เลื่อนลง"
                      className="flex h-9 w-9 items-center justify-center border border-[#080B11]/15 bg-white text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] disabled:opacity-30 transition-colors"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(srv)}
                      aria-label="แก้ไข"
                      className="flex h-9 w-9 items-center justify-center border border-[#080B11] bg-[#FFE600] text-[#080B11] hover:bg-[#080B11] hover:text-[#FFE600] transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ id: srv.id, title: srv.title })
                      }
                      aria-label="ลบ"
                      className="flex h-9 w-9 items-center justify-center border border-rose-500/30 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors"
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

      {/* Right Slide-Over Form Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editingId ? "แก้ไขเว็บไซต์บริการ" : "เพิ่มเว็บไซต์บริการใหม่"
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#080B11]/45 backdrop-blur-[2px] animate-modal-backdrop"
        >
          <div className="w-full max-w-lg bg-white border-l border-[#080B11]/15 h-full flex flex-col shadow-2xl">
            <form onSubmit={handleSubmit} className="flex flex-col h-full">
              {/* Drawer Header */}
              <div className="px-6 py-4 border-b border-[#080B11]/[0.12] flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#080B11]">
                    {editingId
                      ? "แก้ไขเว็บไซต์บริการ"
                      : "เพิ่มเว็บไซต์บริการใหม่"}
                  </h3>
                  <p className="text-xs text-[#475569]">
                    กรอกรายละเอียดบริการที่จะแสดงบนหน้าเว็บไซต์สโมสร
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="ปิดหน้าต่าง"
                  className="flex h-9 w-9 items-center justify-center border border-[#080B11]/15 bg-[#F4F4F0] text-[#080B11] hover:bg-[#080B11] hover:text-[#FFE600] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    ชื่อเว็บไซต์บริการ *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="เช่น ระบบจองห้องและยืมพัสดุสโมสร"
                    className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    ลิงก์เว็บไซต์ (URL) *
                  </label>
                  <input
                    type="url"
                    required
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                    placeholder="https://service.samosci.psu.ac.th"
                    className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                      หมวดหมู่
                    </label>
                    <input
                      type="text"
                      list="service-categories"
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white focus:outline-none transition-colors"
                    />
                    <datalist id="service-categories">
                      {CATEGORY_SUGGESTIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                      สถานะการใช้งาน
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value as ServiceStatus,
                        })
                      }
                      className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white focus:outline-none transition-colors"
                    >
                      <option value="active">เปิดใช้งาน</option>
                      <option value="coming_soon">เร็ว ๆ นี้</option>
                      <option value="maintenance">ปิดปรับปรุง</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    คำอธิบายเว็บไซต์บริการ
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="อธิบายจุดประสงค์และวิธีใช้งานสำหรับนักศึกษา..."
                    className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3.5 py-2.5 text-sm text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>

                <ImageField
                  label="รูปภาพหน้าปกเว็บไซต์ (อัปโหลดจากเครื่อง หรือ วาง URL)"
                  value={form.imageUrl}
                  onChange={(url) => setForm({ ...form, imageUrl: url })}
                />

                <label className="flex items-center gap-2.5 pt-1 font-display text-sm text-[#080B11] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) =>
                      setForm({ ...form, featured: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#080B11]"
                  />
                  <span>ปักหมุดเป็นบริการแนะนำ (Featured)</span>
                </label>
              </div>

              {/* Drawer Sticky Footer */}
              <div className="px-6 py-4 border-t border-[#080B11]/[0.12] bg-[#F4F4F0]/70 flex items-center justify-end gap-2.5 shrink-0">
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
                        ? "บันทึกการแก้ไข"
                        : "เพิ่มเว็บไซต์บริการ"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        busy={deleting}
        title="ยืนยันลบเว็บไซต์บริการ"
        description={`ต้องการลบ "${deleteTarget?.title || ""}" ออกจากรายการเว็บไซต์บริการใช่หรือไม่?`}
        confirmLabel="ยืนยันการลบ"
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
