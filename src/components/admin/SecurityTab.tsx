"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  FileJson,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { PublicHubData } from "@/types/hub";

interface SecurityTabProps {
  hubData: PublicHubData;
  onHubRestored: (data: PublicHubData) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

export function SecurityTab({
  hubData,
  onHubRestored,
  onNotify,
}: SecurityTabProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);

  const [restoreFileName, setRestoreFileName] = useState("");
  const [restorePayload, setRestorePayload] = useState<Omit<
    PublicHubData,
    "updatedAt"
  > | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      onNotify("error", "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify("error", "รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword: newPassword.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        onNotify("error", data.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswords(false);
      onNotify("success", data.message || "เปลี่ยนรหัสผ่านแอดมินเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      siteConfig: hubData.siteConfig,
      members: hubData.members,
      services: hubData.services,
      updatedAt: hubData.updatedAt,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const dateSlug = new Date().toISOString().slice(0, 10);
    const a = document.createElement("a");
    a.href = url;
    a.download = `samosci-backup-${dateSlug}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify("success", "ดาวน์โหลดไฟล์สำรองข้อมูลเรียบร้อยแล้ว (ไม่รวมรหัสผ่าน)");
  };

  const handleSelectRestoreFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFileName(file.name);
    setRestoreError(null);
    setRestorePayload(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PublicHubData>;
      if (
        !parsed ||
        typeof parsed !== "object" ||
        !parsed.siteConfig ||
        typeof parsed.siteConfig !== "object" ||
        !Array.isArray(parsed.members) ||
        !Array.isArray(parsed.services)
      ) {
        setRestoreError(
          "โครงสร้างไฟล์ไม่ถูกต้อง (ต้องมี siteConfig, members และ services)"
        );
        return;
      }
      setRestorePayload({
        siteConfig: parsed.siteConfig,
        members: parsed.members,
        services: parsed.services,
      });
    } catch {
      setRestoreError("ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบรูปแบบไฟล์");
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePayload) return;
    setRestoring(true);
    try {
      const res = await fetch("/api/hub", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(restorePayload),
      });
      const data = (await res.json()) as Partial<PublicHubData> & {
        error?: string;
      };
      if (
        !res.ok ||
        !data.siteConfig ||
        !data.members ||
        !data.services ||
        !data.updatedAt
      ) {
        onNotify("error", data.error || "กู้คืนข้อมูลไม่สำเร็จ");
        return;
      }

      onHubRestored({
        siteConfig: data.siteConfig,
        members: data.members,
        services: data.services,
        updatedAt: data.updatedAt,
      });
      setRestorePayload(null);
      setRestoreFileName("");
      if (restoreInputRef.current) restoreInputRef.current.value = "";
      onNotify("success", "กู้คืนข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact 3-Column Security Status Strip */}
      <section
        aria-label="สถานะความปลอดภัยของระบบ"
        className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#080B11]/15 divide-y sm:divide-y-0 sm:divide-x divide-[#080B11]/10"
      >
        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-[11px] font-medium text-[#475569]">
              การเข้ารหัสรหัสผ่าน
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold text-[#080B11]">
              scrypt (Salted Hash)
            </p>
          </div>
          <span className="h-2 w-2 shrink-0 bg-emerald-500" aria-hidden="true" />
        </div>

        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-[11px] font-medium text-[#475569]">
              ป้องกันการเดารหัสผ่าน
            </p>
            <p className="mt-0.5 font-display text-xs font-bold text-[#080B11]">
              Rate Limit: <span className="font-mono">5</span> ครั้ง /{" "}
              <span className="font-mono">15</span> นาที
            </p>
          </div>
          <span className="h-2 w-2 shrink-0 bg-emerald-500" aria-hidden="true" />
        </div>

        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-[11px] font-medium text-[#475569]">
              การจัดการเซสชัน
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold text-[#080B11]">
              HttpOnly Session Cookie
            </p>
          </div>
          <span className="h-2 w-2 shrink-0 bg-emerald-500" aria-hidden="true" />
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <div className="border border-[#080B11]/15 border-t-4 border-t-[#FFE600] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#FFE600] text-[#080B11]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#080B11]">
                  เปลี่ยนรหัสผ่านแอดมิน
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#475569]">
                  ใช้สำหรับส่งต่อสิทธิ์การดูแลระบบหลังบ้านให้คณะกรรมการสโมสรรุ่นถัดไป
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex items-center gap-1.5 border border-[#080B11]/15 bg-[#F4F4F0]/60 px-3 py-1.5 font-display text-xs font-medium text-[#080B11] hover:border-[#080B11] hover:bg-[#F4F4F0] transition-colors"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>ซ่อนรหัสผ่าน</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>แสดงรหัสผ่าน</span>
                </>
              )}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="sec-current-password"
                className="block font-display text-xs font-semibold text-[#080B11] mb-1.5"
              >
                รหัสผ่านปัจจุบัน
              </label>
              <input
                id="sec-current-password"
                type={showPasswords ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-4 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="sec-new-password"
                className="block font-display text-xs font-semibold text-[#080B11] mb-1.5"
              >
                รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
              </label>
              <input
                id="sec-new-password"
                type={showPasswords ? "text" : "password"}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-4 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="sec-confirm-password"
                className="block font-display text-xs font-semibold text-[#080B11] mb-1.5"
              >
                ยืนยันรหัสผ่านใหม่
              </label>
              <input
                id="sec-confirm-password"
                type={showPasswords ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 px-4 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 bg-[#080B11] px-5 py-2.5 font-display text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-50 transition-colors"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>{saving ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}</span>
            </button>
          </form>
        </div>

        {/* Backup & Restore JSON Card */}
        <div className="border border-[#080B11]/15 border-t-4 border-t-[#080B11] bg-white p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#080B11] text-[#FFE600]">
              <FileJson className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#080B11]">
                สำรองและกู้คืนข้อมูล (Backup &amp; Restore)
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#475569]">
                ส่งออกข้อมูลทั้งหมดเป็นไฟล์ JSON เพื่อเก็บสำรอง (ตัดรหัสผ่านแอดมินออกอัตโนมัติ) หรือกู้คืนข้อมูลเข้าสู่ระบบ
              </p>
            </div>
          </div>

          {/* Neutral Export Block */}
          <div className="border border-[#080B11]/15 bg-[#F4F4F0]/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-display text-xs sm:text-sm font-bold text-[#080B11]">
                ส่งออกข้อมูลสำรอง
              </p>
              <p className="font-display text-xs text-[#475569] tabular-nums">
                สมาชิก {hubData.members.length} คน · บริการ{" "}
                {hubData.services.length} รายการ
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 bg-[#FFE600] border border-[#080B11] px-4 py-2 font-display text-xs sm:text-sm font-semibold text-[#080B11] hover:bg-[#080B11] hover:text-[#FFE600] transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>ส่งออกไฟล์ Backup JSON</span>
            </button>
          </div>

          {/* Demarcated Danger Restore Block */}
          <div className="border border-rose-500/30 bg-rose-50/40 p-4 space-y-3">
            <div>
              <p className="font-display text-xs sm:text-sm font-bold text-rose-900">
                กู้คืนข้อมูลจากไฟล์ JSON (Restore)
              </p>
              <p className="text-xs text-rose-800/80 mt-0.5">
                การกู้คืนจะเขียนทับ <code>siteConfig</code>,{" "}
                <code>members</code> และ <code>services</code>{" "}
                ทั้งหมดทันที (ไม่เปลี่ยนรหัสผ่านแอดมิน)
              </p>
            </div>

            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleSelectRestoreFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="w-full border border-dashed border-rose-500/45 bg-white/80 px-4 py-3 flex items-center justify-center gap-2 font-display text-xs font-semibold text-rose-900 hover:border-rose-600 hover:bg-white transition-colors"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {restoreFileName ||
                  "เลือกไฟล์ samosci-backup-*.json เพื่อกู้คืน..."}
              </span>
            </button>

            {restoreError && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{restoreError}</span>
              </p>
            )}

            {restorePayload && (
              <div className="border border-amber-500/40 bg-amber-50 p-4 space-y-3">
                <div className="space-y-1">
                  <p className="font-display text-xs font-bold text-amber-900">
                    พร้อมกู้คืนข้อมูลจากไฟล์ {restoreFileName}
                  </p>
                  <p className="text-xs text-amber-800">
                    พบสมาชิก <strong>{restorePayload.members.length}</strong>{" "}
                    คน · บริการ{" "}
                    <strong>{restorePayload.services.length}</strong> รายการ ·
                    การตั้งค่าเว็บไซต์ครบถ้วน
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => {
                      setRestorePayload(null);
                      setRestoreFileName("");
                      if (restoreInputRef.current)
                        restoreInputRef.current.value = "";
                    }}
                    className="border border-[#080B11]/20 bg-white px-3 py-2 font-display text-xs font-medium text-[#080B11] hover:border-[#080B11] transition-colors"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => void handleConfirmRestore()}
                    className="inline-flex items-center gap-1.5 bg-rose-700 px-4 py-2 font-display text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
                  >
                    {restoring ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {restoring ? "กำลังกู้คืน..." : "ยืนยันกู้คืนข้อมูลทับ"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
