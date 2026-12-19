"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ImageField } from "@/components/admin/ImageField";
import { sanitizeHttpUrl } from "@/lib/url-safety";
import { ServiceStatus, ServiceWebsite } from "@/types/hub";

interface ServicesTabProps {
  services: ServiceWebsite[];
  onUpdated: (services: ServiceWebsite[]) => void;
  onNotify: (type: "success" | "error", text: string) => void;
  onUnauthorized?: () => void;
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

function isPlaceholderServiceImage(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return !trimmed || trimmed.endsWith(".svg");
}

function getStatusMeta(status: ServiceStatus) {
  switch (status) {
    case "active":
      return {
        label: "เปิดใช้งาน",
        dotClass: "bg-emerald-500",
        pillClass: "bg-emerald-50 text-emerald-700",
      };
    case "coming_soon":
      return {
        label: "เร็ว ๆ นี้",
        dotClass: "bg-amber-500",
        pillClass: "bg-amber-50 text-amber-700",
      };
    case "maintenance":
      return {
        label: "ปิดปรับปรุง",
        dotClass: "bg-rose-500",
        pillClass: "bg-rose-50 text-rose-700",
      };
  }
}

export function ServicesTab({
  services,
  onUpdated,
  onNotify,
  onUnauthorized,
}: ServicesTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_SERVICE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ServiceStatus>(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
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
      if (e.key === "Escape" && !deleteTarget) {
        setDrawerOpen(false);
        setEditingId(null);
        setForm(EMPTY_SERVICE);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen, deleteTarget]);

  const {
    activeCount,
    comingSoonCount,
    maintenanceCount,
    categories,
    activeCategory,
    visibleServices,
  } = useMemo(() => {
    let activeTotal = 0;
    let comingSoonTotal = 0;
    let maintenanceTotal = 0;
    const catSet = new Set<string>();

    for (const s of services) {
      if (s.status === "active") activeTotal++;
      else if (s.status === "coming_soon") comingSoonTotal++;
      else if (s.status === "maintenance") maintenanceTotal++;

      const cat = s.category.trim();
      if (cat) catSet.add(cat);
    }

    const categoryList = Array.from(catSet);
    const resolvedCat =
      categoryFilter !== "all" && categoryList.includes(categoryFilter)
        ? categoryFilter
        : "all";

    const byStatus =
      statusFilter === "all"
        ? services
        : services.filter((s) => s.status === statusFilter);

    const byCategory =
      resolvedCat === "all"
        ? byStatus
        : byStatus.filter((s) => s.category.trim() === resolvedCat);

    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? byCategory.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.url.toLowerCase().includes(q)
        )
      : byCategory;

    return {
      activeCount: activeTotal,
      comingSoonCount: comingSoonTotal,
      maintenanceCount: maintenanceTotal,
      categories: categoryList,
      activeCategory: resolvedCat,
      visibleServices: filtered,
    };
  }, [services, searchQuery, statusFilter, categoryFilter]);

  const editingIndex = editingId
    ? services.findIndex((s) => s.id === editingId)
    : -1;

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
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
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
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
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

  const handleMoveEditing = async (direction: -1 | 1) => {
    if (editingIndex === -1) return;
    const targetIdx = editingIndex + direction;
    if (targetIdx < 0 || targetIdx >= services.length) return;

    const previousServices = services;
    const reordered = [...services];
    const temp = reordered[editingIndex];
    reordered[editingIndex] = reordered[targetIdx];
    reordered[targetIdx] = temp;
    const normalized = reordered.map((srv, idx) => ({ ...srv, order: idx + 1 }));

    onUpdated(normalized);
    setReordering(true);
    try {
      const res = await fetch("/api/services", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ services: normalized }),
      });
      if (res.status === 401) {
        onUpdated(previousServices);
        onUnauthorized?.();
        return;
      }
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
    } finally {
      setReordering(false);
    }
  };

  return (
    <>
      <div>
        {/* Balanced Page Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200/80">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#080B11]">
              เว็บไซต์บริการ
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {services.length} รายการ · คลิกที่รายการเพื่อแก้ไขหรือจัดลำดับ
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                aria-label="ค้นหาเว็บไซต์บริการ"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาบริการ..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-2 text-sm text-[#080B11] placeholder:text-slate-400 focus:border-[#080B11] focus:bg-white transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-display text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มบริการ</span>
            </button>
          </div>
        </div>

        {/* Clean Status Filter Tabs & Category Dropdown */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="ตัวกรองสถานะเว็บไซต์บริการ"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: "all", label: "ทั้งหมด", count: services.length },
                { id: "active", label: "เปิดใช้งาน", count: activeCount },
                {
                  id: "coming_soon",
                  label: "เร็ว ๆ นี้",
                  count: comingSoonCount,
                },
                ...(maintenanceCount > 0 || statusFilter === "maintenance"
                  ? ([
                      {
                        id: "maintenance",
                        label: "ปิดปรับปรุง",
                        count: maintenanceCount,
                      },
                    ] as const)
                  : []),
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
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
              aria-label="กรองตามหมวดหมู่"
              value={activeCategory}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-sm text-slate-700 hover:border-slate-300 transition-colors"
            >
              <option value="all">ทุกหมวดหมู่</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Borderless Clean List */}
        <div className="divide-y divide-slate-100 mt-3">
          {visibleServices.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Globe className="mx-auto h-8 w-8 text-slate-300" />
              <p className="text-sm text-slate-500">
                {services.length === 0
                  ? "ยังไม่มีเว็บไซต์บริการ กดปุ่ม '+ เพิ่มบริการ' ด้านบน"
                  : "ไม่พบเว็บไซต์บริการที่ตรงกับตัวกรอง"}
              </p>
              {services.length > 0 &&
                (searchQuery.trim() ||
                  statusFilter !== "all" ||
                  activeCategory !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                      setCategoryFilter("all");
                    }}
                    className="inline-flex items-center rounded-md px-3 py-1.5 font-display text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
            </div>
          ) : (
            visibleServices.map((srv) => {
              const placeholder = isPlaceholderServiceImage(srv.imageUrl);
              const statusMeta = getStatusMeta(srv.status);
              const safeHref = sanitizeHttpUrl(srv.url);

              return (
                <div
                  key={srv.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => startEdit(srv)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      startEdit(srv);
                    }
                  }}
                  className="group cursor-pointer -mx-3 px-3 py-4 rounded-xl flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    {placeholder ? (
                      <div className="h-11 w-14 shrink-0 rounded-lg border border-slate-200/80 bg-slate-100 flex items-center justify-center text-slate-500">
                        <Globe className="h-5 w-5" />
                      </div>
                    ) : (
                      <div className="h-11 w-14 shrink-0 rounded-lg border border-slate-200/80 bg-slate-50 overflow-hidden">
                        <img
                          src={srv.imageUrl}
                          alt={srv.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display text-base font-semibold text-[#080B11] truncate">
                          {srv.title}
                        </span>
                        {srv.featured && (
                          <span
                            aria-label="แนะนำ"
                            title="แนะนำ"
                            className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-1.5 sm:px-2 py-0.5 font-display text-[11px] font-medium text-amber-700 shrink-0"
                          >
                            <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                            <span className="hidden sm:inline">แนะนำ</span>
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-500 line-clamp-1">
                        {srv.description || srv.url}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-display text-xs font-medium ${statusMeta.pillClass}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${statusMeta.dotClass}`}
                      />
                      <span className="hidden sm:inline">{statusMeta.label}</span>
                    </span>

                    {safeHref && (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                        aria-label={`เปิดลิงก์ ${srv.title}`}
                        title="เปิดหน้าเว็บจริง"
                        className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 transition-colors"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}

                    <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                  </div>
                </div>
              );
            })
          )}
        </div>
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
          className="fixed inset-0 z-50 flex justify-end bg-[#080B11]/35 backdrop-blur-[2px] animate-modal-backdrop"
        >
          <div className="w-full max-w-lg bg-white md:rounded-l-2xl h-full flex flex-col shadow-2xl overflow-hidden">
            <form onSubmit={handleSubmit} className="flex flex-col h-full">
              <div className="px-6 py-5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#080B11]">
                    {editingId
                      ? "แก้ไขเว็บไซต์บริการ"
                      : "เพิ่มเว็บไซต์บริการใหม่"}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    กรอกรายละเอียดบริการที่จะแสดงบนหน้าเว็บไซต์สโมสร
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
                    ข้อมูลบริการ
                  </p>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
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
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] placeholder:text-slate-400 focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      หมวดหมู่
                    </label>
                    <input
                      type="text"
                      list="service-categories"
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                    <datalist id="service-categories">
                      {CATEGORY_SUGGESTIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      คำอธิบายเว็บไซต์บริการ
                    </label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                      placeholder="อธิบายจุดประสงค์และวิธีใช้งานสำหรับนักศึกษา..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] placeholder:text-slate-400 focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-3.5">
                  <p className="font-display text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
                    ลิงก์และรูปภาพ
                  </p>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
                      ลิงก์เว็บไซต์ (URL) *
                    </label>
                    <input
                      type="url"
                      required
                      value={form.url}
                      onChange={(e) =>
                        setForm({ ...form, url: e.target.value })
                      }
                      placeholder="https://service.samosci.psu.ac.th"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] placeholder:text-slate-400 focus:border-[#080B11] focus:bg-white transition-colors"
                    />
                  </div>

                  <ImageField
                    label="รูปภาพหน้าปกเว็บไซต์ (อัปโหลดจากเครื่อง หรือ วาง URL)"
                    value={form.imageUrl}
                    onChange={(url) => setForm({ ...form, imageUrl: url })}
                    onUnauthorized={onUnauthorized}
                  />
                </div>

                <div className="space-y-3.5">
                  <p className="font-display text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
                    สถานะและการแสดงผล
                  </p>

                  <div>
                    <label className="block font-display text-sm font-semibold text-[#080B11] mb-1.5">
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
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                    >
                      <option value="active">เปิดใช้งาน</option>
                      <option value="coming_soon">เร็ว ๆ นี้</option>
                      <option value="maintenance">ปิดปรับปรุง</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 pt-1 font-display text-sm text-[#080B11] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) =>
                        setForm({ ...form, featured: e.target.checked })
                      }
                      className="h-4 w-4 rounded accent-[#080B11]"
                    />
                    <span>ปักหมุดเป็นบริการแนะนำ (Featured)</span>
                  </label>

                  {editingId && editingIndex !== -1 && (
                    <div className="pt-3 flex items-center justify-between gap-3 border-t border-slate-100">
                      <span className="font-display text-xs font-medium text-slate-500">
                        ลำดับการแสดงผล ({editingIndex + 1} / {services.length})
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
                            reordering || editingIndex === services.length - 1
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
              </div>

              <div className="px-6 py-4 border-t border-slate-200/80 bg-white flex items-center justify-between gap-2.5 shrink-0">
                <div>
                  {editingId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setDeleteTarget({ id: editingId, title: form.title })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-display text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ลบบริการนี้</span>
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
                          : "เพิ่มบริการ"}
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
        title="ยืนยันลบเว็บไซต์บริการ"
        description={`ต้องการลบ "${deleteTarget?.title || ""}" ออกจากรายการเว็บไซต์บริการใช่หรือไม่?`}
        confirmLabel="ยืนยันการลบ"
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
