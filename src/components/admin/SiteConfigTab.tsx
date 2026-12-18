"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { LineBatch, SiteConfig, WhatWeDoItem } from "@/types/hub";

interface SiteConfigTabProps {
  config: SiteConfig;
  onUpdated: (config: SiteConfig) => void;
  onNotify: (type: "success" | "error", text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

type ConfigSectionId = "contact" | "hero" | "about" | "missions";

export function SiteConfigTab({
  config,
  onUpdated,
  onNotify,
  onDirtyChange,
}: SiteConfigTabProps) {
  const [form, setForm] = useState<SiteConfig>(config);
  const [openSection, setOpenSection] = useState<ConfigSectionId | null>(
    "contact"
  );
  const [saving, setSaving] = useState(false);
  const [pendingRemoveBatchIdx, setPendingRemoveBatchIdx] = useState<
    number | null
  >(null);

  useEffect(() => {
    setForm(config);
  }, [config]);

  const updateMission = (idx: number, patch: Partial<WhatWeDoItem>) => {
    const next = form.whatWeDoItems.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    setForm({ ...form, whatWeDoItems: next });
  };

  const updateBatch = (idx: number, patch: Partial<LineBatch>) => {
    const next = form.lineBatches.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    setForm({ ...form, lineBatches: next });
  };

  const addBatch = () => {
    const newBatch: LineBatch = {
      id: `batch-${Date.now()}`,
      batchNumber: "60",
      title: "SCI PSU 60",
      description: "ไลน์แจ้งข่าวสารและสอบถามด่วนสำหรับนักศึกษาวิทย์ รุ่น 60",
      lineUrl: "https://line.me/R/ti/p/@scipsu60",
      lineId: "SCI PSU 60",
    };
    setForm({ ...form, lineBatches: [newBatch, ...form.lineBatches] });
  };

  const removeBatch = (idx: number) => {
    if (!form.lineBatches[idx]) return;
    setPendingRemoveBatchIdx(idx);
  };

  const confirmRemoveBatch = () => {
    if (pendingRemoveBatchIdx === null) return;
    setForm({
      ...form,
      lineBatches: form.lineBatches.filter(
        (_, i) => i !== pendingRemoveBatchIdx
      ),
    });
    setPendingRemoveBatchIdx(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/hub", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteConfig: form }),
      });
      const data = (await res.json()) as {
        siteConfig?: SiteConfig;
        error?: string;
      };
      if (!res.ok || !data.siteConfig) {
        onNotify("error", data.error || "บันทึกการตั้งค่าไม่สำเร็จ");
        return;
      }
      setForm(data.siteConfig);
      onUpdated(data.siteConfig);
      onNotify("success", "บันทึกเนื้อหาเว็บไซต์และช่องทางติดต่อเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  };

  const hasUnsavedChanges = JSON.stringify(form) !== JSON.stringify(config);

  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const toggleSection = (id: ConfigSectionId) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Balanced Page Header */}
      <div className="pb-6 border-b border-slate-200/80">
        <h1 className="font-display text-2xl font-bold text-[#080B11]">
          เนื้อหา &amp; ช่องทางติดต่อ
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          คลิกหัวข้อเพื่อเปิดแก้ไขข้อความหน้าเว็บไซต์หรือรายการรุ่น LINE
        </p>
      </div>

      {/* Borderless Hairline Accordions */}
      <div className="divide-y divide-slate-200/80">
        {/* 1. Contact Channels & LINE SCI PSU XX Batches (Open by default) */}
        <section>
          <button
            type="button"
            aria-expanded={openSection === "contact"}
            onClick={() => toggleSection("contact")}
            className="w-full -mx-3 px-3 py-4 rounded-xl flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors"
          >
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#080B11]">
                ช่องทางติดต่อ &amp; รุ่น LINE (SCI PSU XX)
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 truncate">
                จัดการลิงก์ IG / FB เวลาตอบกลับ และรายการรุ่น LINE ({form.lineBatches.length} รุ่น)
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openSection === "contact" ? "rotate-180 text-[#080B11]" : ""
              }`}
            />
          </button>

          {openSection === "contact" && (
            <div className="pb-6 pt-3 space-y-6">
              {/* Global LINE / IG / FB settings */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl bg-slate-50/70 p-4 space-y-3 border border-slate-200/60">
                  <p className="font-display text-xs font-bold text-[#080B11]">
                    LINE · ช่องทางหลัก
                  </p>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      ชื่อที่แสดง
                    </label>
                    <input
                      type="text"
                      value={form.lineTitle}
                      onChange={(e) =>
                        setForm({ ...form, lineTitle: e.target.value })
                      }
                      placeholder="SCI PSU XX"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#080B11] focus:border-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      คำอธิบายสั้น
                    </label>
                    <input
                      type="text"
                      value={form.lineSubtitle}
                      onChange={(e) =>
                        setForm({ ...form, lineSubtitle: e.target.value })
                      }
                      placeholder="XX คือรุ่นวิทยาศาสตร์ที่เข้าเรียน"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 focus:border-[#080B11] focus:text-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      เวลาตอบกลับ
                    </label>
                    <input
                      type="text"
                      value={form.lineResponseTime}
                      onChange={(e) =>
                        setForm({ ...form, lineResponseTime: e.target.value })
                      }
                      placeholder="ส่วนใหญ่ตอบทันที หรือภายใน 1 ชั่วโมง"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#080B11] focus:border-[#080B11]"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50/70 p-4 space-y-3 border border-slate-200/60">
                  <p className="font-display text-xs font-bold text-[#080B11]">
                    Instagram
                  </p>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      ชื่อบัญชี (Handle)
                    </label>
                    <input
                      type="text"
                      value={form.igHandle}
                      onChange={(e) =>
                        setForm({ ...form, igHandle: e.target.value })
                      }
                      placeholder="samosci.psu_official"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#080B11] focus:border-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      ลิงก์ Instagram
                    </label>
                    <input
                      type="url"
                      value={form.igUrl}
                      onChange={(e) =>
                        setForm({ ...form, igUrl: e.target.value })
                      }
                      placeholder="https://www.instagram.com/..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 focus:border-[#080B11] focus:text-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      เวลาตอบกลับ
                    </label>
                    <input
                      type="text"
                      value={form.igResponseTime}
                      onChange={(e) =>
                        setForm({ ...form, igResponseTime: e.target.value })
                      }
                      placeholder="ภายใน 1 สัปดาห์"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#080B11] focus:border-[#080B11]"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50/70 p-4 space-y-3 border border-slate-200/60">
                  <p className="font-display text-xs font-bold text-[#080B11]">
                    Facebook
                  </p>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      ชื่อเพจ
                    </label>
                    <input
                      type="text"
                      value={form.fbName}
                      onChange={(e) =>
                        setForm({ ...form, fbName: e.target.value })
                      }
                      placeholder="SCIstudentPSU"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#080B11] focus:border-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      ลิงก์ Facebook
                    </label>
                    <input
                      type="url"
                      value={form.fbUrl}
                      onChange={(e) =>
                        setForm({ ...form, fbUrl: e.target.value })
                      }
                      placeholder="https://www.facebook.com/..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 focus:border-[#080B11] focus:text-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-display text-xs font-medium text-slate-500 mb-1">
                      เวลาตอบกลับ
                    </label>
                    <input
                      type="text"
                      value={form.fbResponseTime}
                      onChange={(e) =>
                        setForm({ ...form, fbResponseTime: e.target.value })
                      }
                      placeholder="ภายใน 2 สัปดาห์"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#080B11] focus:border-[#080B11]"
                    />
                  </div>
                </div>
              </div>

              {/* LINE Batches Clean Hairline Table */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-[#080B11]">
                    รายการรุ่น LINE (SCI PSU XX) · {form.lineBatches.length} รุ่น
                  </p>
                  <button
                    type="button"
                    onClick={addBatch}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 font-display text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    <span>เพิ่มรุ่น LINE</span>
                  </button>
                </div>

                <div>
                  <div className="hidden md:grid md:grid-cols-12 gap-2.5 pb-2 border-b border-slate-200/80 font-display text-xs font-semibold text-slate-500">
                    <span className="md:col-span-1">รุ่น</span>
                    <span className="md:col-span-2">ชื่อที่แสดง</span>
                    <span className="md:col-span-2">LINE ID</span>
                    <span className="md:col-span-3">ลิงก์เพิ่มเพื่อน</span>
                    <span className="md:col-span-3">คำอธิบาย</span>
                    <span className="md:col-span-1 text-right" />
                  </div>

                  <div className="divide-y divide-slate-100">
                    {form.lineBatches.map((batch, idx) => (
                      <div
                        key={batch.id}
                        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 py-2.5 items-center"
                      >
                        <input
                          type="text"
                          aria-label={`รุ่นที่ ${idx + 1}`}
                          value={batch.batchNumber}
                          onChange={(e) =>
                            updateBatch(idx, { batchNumber: e.target.value })
                          }
                          placeholder="รุ่น XX"
                          className="md:col-span-1 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs sm:text-sm font-mono font-semibold text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                        />
                        <input
                          type="text"
                          aria-label={`ชื่อที่แสดงรุ่น ${batch.batchNumber || idx + 1}`}
                          value={batch.title}
                          onChange={(e) =>
                            updateBatch(idx, { title: e.target.value })
                          }
                          placeholder="ชื่อปุ่ม (SCI PSU 59)"
                          className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs sm:text-sm font-semibold text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                        />
                        <input
                          type="text"
                          aria-label={`LINE ID รุ่น ${batch.batchNumber || idx + 1}`}
                          value={batch.lineId}
                          onChange={(e) =>
                            updateBatch(idx, { lineId: e.target.value })
                          }
                          placeholder="LINE ID / ชื่อกลุ่ม"
                          className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs sm:text-sm font-mono text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                        />
                        <input
                          type="url"
                          aria-label={`ลิงก์ LINE รุ่น ${batch.batchNumber || idx + 1}`}
                          value={batch.lineUrl}
                          onChange={(e) =>
                            updateBatch(idx, { lineUrl: e.target.value })
                          }
                          placeholder="ลิงก์ LINE (https://line.me/...)"
                          className="md:col-span-3 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs sm:text-sm text-slate-600 focus:border-[#080B11] focus:bg-white focus:text-[#080B11] transition-colors"
                        />
                        <input
                          type="text"
                          aria-label={`คำอธิบายรุ่น ${batch.batchNumber || idx + 1}`}
                          value={batch.description}
                          onChange={(e) =>
                            updateBatch(idx, { description: e.target.value })
                          }
                          placeholder="คำอธิบายสั้น ๆ"
                          className="md:col-span-3 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs sm:text-sm text-slate-600 focus:border-[#080B11] focus:bg-white focus:text-[#080B11] transition-colors"
                        />
                        <div className="md:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeBatch(idx)}
                            aria-label="ลบรุ่นนี้"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. Hero Section */}
        <section>
          <button
            type="button"
            aria-expanded={openSection === "hero"}
            onClick={() => toggleSection("hero")}
            className="w-full -mx-3 px-3 py-4 rounded-xl flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors"
          >
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#080B11]">
                ข้อความหน้าแรก (Hero)
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 truncate">
                หัวข้อหลัก คำโปรย และชื่อย่อสโมสรฯ คู่กับอาคาร 3 มิติ
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openSection === "hero" ? "rotate-180 text-[#080B11]" : ""
              }`}
            />
          </button>

          {openSection === "hero" && (
            <div className="pb-6 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                  หัวข้อหลัก (Hero Title)
                </label>
                <input
                  type="text"
                  value={form.heroTitle}
                  onChange={(e) =>
                    setForm({ ...form, heroTitle: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                  หัวข้อรอง (Hero Subtitle)
                </label>
                <input
                  type="text"
                  value={form.heroSubtitle}
                  onChange={(e) =>
                    setForm({ ...form, heroSubtitle: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                  คำโปรยหน้าแรก (Hero Tagline)
                </label>
                <input
                  type="text"
                  value={form.heroTagline}
                  onChange={(e) =>
                    setForm({ ...form, heroTagline: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>
            </div>
          )}
        </section>

        {/* 3. About Section */}
        <section>
          <button
            type="button"
            aria-expanded={openSection === "about"}
            onClick={() => toggleSection("about")}
            className="w-full -mx-3 px-3 py-4 rounded-xl flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors"
          >
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#080B11]">
                เกี่ยวกับสโมสร (เราคือใคร)
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 truncate">
                เนื้อหาแนะนำองค์กรที่แสดงคู่กับแผนผังลานคณะวิทยาศาสตร์
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openSection === "about" ? "rotate-180 text-[#080B11]" : ""
              }`}
            />
          </button>

          {openSection === "about" && (
            <div className="pb-6 pt-3 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    หัวข้อ &ldquo;เราคือใคร&rdquo;
                  </label>
                  <input
                    type="text"
                    value={form.whoWeAreTitle}
                    onChange={(e) =>
                      setForm({ ...form, whoWeAreTitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                  />
                </div>
                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    คำโปรยย่อย &ldquo;เราคือใคร&rdquo;
                  </label>
                  <input
                    type="text"
                    value={form.whoWeAreSubtitle}
                    onChange={(e) =>
                      setForm({ ...form, whoWeAreSubtitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                  คำอธิบาย &ldquo;เราคือใคร&rdquo;
                </label>
                <textarea
                  rows={3}
                  value={form.whoWeAreDescription}
                  onChange={(e) =>
                    setForm({ ...form, whoWeAreDescription: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>
            </div>
          )}
        </section>

        {/* 4. What We Do / Missions */}
        <section>
          <button
            type="button"
            aria-expanded={openSection === "missions"}
            onClick={() => toggleSection("missions")}
            className="w-full -mx-3 px-3 py-4 rounded-xl flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors"
          >
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#080B11]">
                พันธกิจหลัก 4 ข้อ
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 truncate">
                หัวข้อและคำอธิบายแต่ละคอลัมน์ในส่วน &ldquo;สโมสรนักศึกษาทำอะไร&rdquo;
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                openSection === "missions" ? "rotate-180 text-[#080B11]" : ""
              }`}
            />
          </button>

          {openSection === "missions" && (
            <div className="pb-6 pt-3 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    หัวข้อหลัก
                  </label>
                  <input
                    type="text"
                    value={form.whatWeDoTitle}
                    onChange={(e) =>
                      setForm({ ...form, whatWeDoTitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                  />
                </div>
                <div>
                  <label className="block font-display text-xs font-semibold text-[#080B11] mb-1.5">
                    คำอธิบายรอง
                  </label>
                  <input
                    type="text"
                    value={form.whatWeDoSubtitle}
                    onChange={(e) =>
                      setForm({ ...form, whatWeDoSubtitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {form.whatWeDoItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-50/70 border border-slate-200/60 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-[#080B11]">
                        พันธกิจ #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={item.badge}
                        onChange={(e) =>
                          updateMission(idx, { badge: e.target.value })
                        }
                        className="w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-mono text-[#080B11] focus:border-[#080B11]"
                      />
                    </div>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        updateMission(idx, { title: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#080B11] focus:border-[#080B11]"
                    />
                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) =>
                        updateMission(idx, { description: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 focus:border-[#080B11] focus:text-[#080B11]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Sticky Save Action Bar (only shown when modified) */}
      {hasUnsavedChanges && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900 bg-slate-900 text-white p-3.5 shadow-xl">
          <span
            role="status"
            className="inline-flex items-center gap-2 font-display text-sm font-medium text-slate-100"
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-amber-400 shrink-0"
            />
            <span>มีการแก้ไขที่ยังไม่บันทึก</span>
          </span>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={saving}
              onClick={() => setForm(config)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 py-2 font-display text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              <span>ยกเลิกการแก้ไข</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2 font-display text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50 transition-colors"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}</span>
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingRemoveBatchIdx !== null}
        tone="danger"
        title="ยืนยันลบรุ่น LINE"
        description={`ต้องการลบรุ่น "${
          pendingRemoveBatchIdx !== null
            ? form.lineBatches[pendingRemoveBatchIdx]?.title || ""
            : ""
        }" ออกจากรายการใช่หรือไม่?`}
        confirmLabel="ลบรุ่นนี้"
        onCancel={() => setPendingRemoveBatchIdx(null)}
        onConfirm={confirmRemoveBatch}
      />
    </form>
  );
}
