"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Download,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  buildMemberCsvTemplate,
  exportMembersToCsv,
  parseMembersFromCsv,
} from "@/lib/csv";
import { Member, PublicHubData } from "@/types/hub";
import { ConfirmDialog } from "./ConfirmDialog";

interface SecurityTabProps {
  hubData: PublicHubData;
  onHubRestored: (data: PublicHubData) => void;
  onMembersUpdated: (members: Member[]) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

function formatThaiDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function SecurityTab({
  hubData,
  onHubRestored,
  onMembersUpdated,
  onNotify,
}: SecurityTabProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);

  const [csvMode, setCsvMode] = useState<"append" | "replace">("append");
  const [csvFileName, setCsvFileName] = useState("");
  const [csvParsedRows, setCsvParsedRows] = useState<
    Omit<Member, "id" | "order">[]
  >([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [importingCsv, setImportingCsv] = useState(false);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [restoreFileName, setRestoreFileName] = useState("");
  const [restorePayload, setRestorePayload] = useState<Omit<
    PublicHubData,
    "updatedAt"
  > | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const [confirmAction, setConfirmAction] = useState<
    null | "csv-replace" | "json-restore"
  >(null);

  const trimmedNewPassword = newPassword.trim();
  const hasMinLength = trimmedNewPassword.length >= 6;
  const hasConfirmInput = confirmPassword.length > 0;
  const passwordsMatch = hasConfirmInput && newPassword === confirmPassword;
  const canSubmitPassword =
    currentPassword.length > 0 && hasMinLength && passwordsMatch && !saving;

  const resetCsvSelection = () => {
    setCsvFileName("");
    setCsvParsedRows([]);
    setCsvErrors([]);
    setCsvMode("append");
    if (csvInputRef.current) csvInputRef.current.value = "";
  };

  const resetRestoreSelection = () => {
    setRestorePayload(null);
    setRestoreFileName("");
    setRestoreError(null);
    if (restoreInputRef.current) restoreInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasMinLength) {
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
          newPassword: trimmedNewPassword,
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

  const handleExportCsv = () => {
    const csv = exportMembersToCsv(hubData.members);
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
    onNotify(
      "success",
      `ส่งออกไฟล์ CSV รายชื่อ ${hubData.members.length} คนเรียบร้อยแล้ว`
    );
  };

  const handleCsvFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    setCsvMode("append");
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
              ...hubData.members,
              ...importedMembers.map((m, idx) => ({
                ...m,
                order:
                  (hubData.members.length > 0
                    ? Math.max(...hubData.members.map((x) => x.order))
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

      onMembersUpdated(data.members);
      resetCsvSelection();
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
      setConfirmAction(null);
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
          "โครงสร้างไฟล์ไม่ถูกต้อง กรุณาเลือกไฟล์สำรองข้อมูลที่ได้จากระบบนี้"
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
      resetRestoreSelection();
      onNotify("success", "กู้คืนข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setRestoring(false);
      setConfirmAction(null);
    }
  };

  const csvCommitteeCount = csvParsedRows.filter(
    (r) => r.group === "committee"
  ).length;
  const csvSubcommitteeCount = csvParsedRows.filter(
    (r) => r.group === "subcommittee"
  ).length;

  return (
    <div>
      {/* Balanced Page Header */}
      <div className="pb-6 border-b border-slate-200/80 sm:flex sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#080B11]">
            ตั้งค่าระบบ
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            จัดการรหัสผ่าน นำเข้า/ส่งออกรายชื่อ และสำรองข้อมูลเว็บไซต์
          </p>
        </div>

        <p className="mt-2 sm:mt-0 inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span>อัปเดตล่าสุด {formatThaiDateTime(hubData.updatedAt)}</span>
        </p>
      </div>

      {/* 2-Column Settings Sections */}
      <div className="divide-y divide-slate-200/80">
        {/* 1. Password Change Section */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#080B11]">
              รหัสผ่านผู้ดูแลระบบ
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              เปลี่ยนรหัสผ่านสำหรับการเข้าสู่ระบบหลังบ้าน
              หรือส่งต่อให้กรรมการรุ่นถัดไป
            </p>
          </div>

          <div className="lg:col-span-8">
            <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="sec-current-password"
                    className="block font-display text-xs font-semibold text-[#080B11]"
                  >
                    รหัสผ่านปัจจุบัน
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    className="inline-flex items-center gap-1 font-display text-xs font-medium text-slate-500 hover:text-[#080B11] transition-colors"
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
                <input
                  id="sec-current-password"
                  type={showPasswords ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="sec-new-password"
                    className="block font-display text-xs font-semibold text-[#080B11] mb-1.5"
                  >
                    รหัสผ่านใหม่
                  </label>
                  <input
                    id="sec-new-password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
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
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              {(newPassword.length > 0 || confirmPassword.length > 0) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      hasMinLength ? "text-emerald-700" : "text-slate-500"
                    }`}
                  >
                    {hasMinLength ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-slate-300 mx-1" />
                    )}
                    <span>อย่างน้อย 6 ตัวอักษร</span>
                  </span>

                  {hasConfirmInput && (
                    <span
                      className={`inline-flex items-center gap-1 ${
                        passwordsMatch ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {passwordsMatch ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <X className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {passwordsMatch
                          ? "รหัสผ่านตรงกัน"
                          : "รหัสผ่านไม่ตรงกัน"}
                      </span>
                    </span>
                  )}
                </div>
              )}

              <div>
                <button
                  type="submit"
                  disabled={!canSubmitPassword}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#080B11] px-4 py-2 font-display text-xs sm:text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-45 transition-colors"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>{saving ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}</span>
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* 2. CSV Import / Export Members Section */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#080B11]">
              รายชื่อทำเนียบ (CSV)
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              ส่งออกรายชื่อเป็นไฟล์ Excel/CSV
              หรือนำเข้าชุดรายชื่อกรรมการรุ่นใหม่ทีละหลายคน
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-slate-50 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>เลือกไฟล์ CSV เพื่อนำเข้า</span>
              </button>

              <button
                type="button"
                disabled={hubData.members.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-display text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-[#080B11] disabled:opacity-45 transition-colors tabular-nums"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ส่งออก CSV ({hubData.members.length} คน)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 font-display text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-[#080B11] transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ดาวน์โหลดแม่แบบ</span>
              </button>
            </div>

            {csvFileName && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-[#080B11] truncate">
                      {csvFileName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      พบ {csvParsedRows.length} คน · กรรมการ{" "}
                      {csvCommitteeCount} · อนุกรรมการ {csvSubcommitteeCount}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={importingCsv}
                    onClick={resetCsvSelection}
                    aria-label="ยกเลิกไฟล์ CSV"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-[#080B11] transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {csvErrors.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1">
                    <p className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        พบข้อสังเกตในบางแถว ({csvErrors.length} รายการ —
                        แถวที่ไม่สมบูรณ์จะถูกข้าม)
                      </span>
                    </p>
                    <ul className="list-disc pl-5 text-xs text-amber-800 space-y-0.5 max-h-24 overflow-y-auto">
                      {csvErrors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {csvParsedRows.length > 0 && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xs font-medium text-slate-600 mr-1">
                        รูปแบบการนำเข้า:
                      </span>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => setCsvMode("append")}
                          className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold transition-colors ${
                            csvMode === "append"
                              ? "bg-[#080B11] text-[#FFE600]"
                              : "text-slate-600 hover:text-[#080B11]"
                          }`}
                        >
                          เพิ่มต่อท้าย (เก็บข้อมูลเดิม)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCsvMode("replace")}
                          className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold transition-colors ${
                            csvMode === "replace"
                              ? "bg-rose-600 text-white"
                              : "text-slate-600 hover:text-rose-700"
                          }`}
                        >
                          แทนที่ทั้งหมด (ล้างข้อมูลเดิม)
                        </button>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-white overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200/80 font-display text-[#080B11]">
                          <tr>
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">ชื่อ-สกุล</th>
                            <th className="px-3 py-2">กลุ่ม</th>
                            <th className="px-3 py-2">ตำแหน่ง</th>
                            <th className="px-3 py-2">ฝ่าย</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {csvParsedRows.slice(0, 8).map((row, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 font-medium text-[#080B11]">
                                {row.name}
                                {row.nickname ? ` (${row.nickname})` : ""}
                              </td>
                              <td className="px-3 py-2">
                                {row.group === "subcommittee" ? (
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                    อนุกรรมการ
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-[#FFE600] px-2 py-0.5 text-[10px] font-semibold text-[#080B11]">
                                    กรรมการฯ
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {row.role}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {row.department}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {csvParsedRows.length > 8 && (
                      <p className="text-xs text-slate-500 tabular-nums">
                        และรายชื่ออื่น ๆ อีก {csvParsedRows.length - 8} คน
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={resetCsvSelection}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-display text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-[#080B11] transition-colors"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => {
                          if (csvMode === "replace") {
                            setConfirmAction("csv-replace");
                          } else {
                            void handleConfirmCsvImport();
                          }
                        }}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-semibold disabled:opacity-45 transition-colors ${
                          csvMode === "replace"
                            ? "bg-rose-600 text-white hover:bg-rose-700"
                            : "bg-[#080B11] text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11]"
                        }`}
                      >
                        {importingCsv ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {importingCsv
                            ? "กำลังนำเข้า..."
                            : csvMode === "replace"
                              ? `แทนที่ทั้งทำเนียบ (${csvParsedRows.length} คน)`
                              : `ยืนยันเพิ่มเข้าทำเนียบ (${csvParsedRows.length} คน)`}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 3. Backup & Restore JSON Section */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-4 space-y-1.5">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#080B11]">
              สำรองและกู้คืนข้อมูล
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              บันทึกไฟล์สำรองข้อมูลทั้งเว็บไซต์ (ไม่รวมรหัสผ่าน)
              หรือกู้คืนจากไฟล์ที่เคยสำรองไว้
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleSelectRestoreFile}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-xs text-slate-500 tabular-nums">
                สมาชิก {hubData.members.length} คน · บริการ{" "}
                {hubData.services.length} รายการ
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#080B11] px-3.5 py-2 font-display text-xs font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>สำรองข้อมูล (JSON)</span>
                </button>

                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-display text-xs font-semibold text-rose-700 hover:border-rose-300 hover:bg-rose-50/60 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>เลือกไฟล์กู้คืน</span>
                </button>
              </div>
            </div>

            {restoreError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 flex items-start justify-between gap-3">
                <p className="flex items-center gap-2 text-xs font-medium text-rose-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{restoreError}</span>
                </p>
                <button
                  type="button"
                  onClick={resetRestoreSelection}
                  aria-label="ปิดข้อความแจ้งเตือน"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-rose-500 hover:bg-rose-100 hover:text-rose-800 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {restorePayload && (
              <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-display text-xs font-bold text-rose-900 truncate">
                      พร้อมกู้คืนข้อมูลจากไฟล์ {restoreFileName}
                    </p>
                    <p className="text-xs text-slate-700 tabular-nums">
                      พบสมาชิก <strong>{restorePayload.members.length}</strong>{" "}
                      คน · บริการ <strong>{restorePayload.services.length}</strong>{" "}
                      รายการ · ข้อมูลเว็บไซต์ครบถ้วน
                    </p>
                    <p className="text-xs text-rose-800/80">
                      การกู้คืนจะเขียนทับข้อมูลหน้าเว็บ ทำเนียบ
                      และบริการทั้งหมดทันที โดยไม่เปลี่ยนรหัสผ่านแอดมิน
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={restoring}
                    onClick={resetRestoreSelection}
                    aria-label="ยกเลิกไฟล์กู้คืน"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-100 hover:text-rose-800 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={resetRestoreSelection}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-display text-xs font-medium text-[#080B11] hover:border-slate-300 transition-colors"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => setConfirmAction("json-restore")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 font-display text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 transition-colors"
                  >
                    {restoring ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    <span>{restoring ? "กำลังกู้คืน..." : "กู้คืนข้อมูลทับ"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        tone="danger"
        busy={
          confirmAction === "csv-replace"
            ? importingCsv
            : confirmAction === "json-restore"
              ? restoring
              : false
        }
        title={
          confirmAction === "csv-replace"
            ? "ยืนยันแทนที่รายชื่อทำเนียบทั้งหมด?"
            : "ยืนยันกู้คืนข้อมูลทั้งระบบ?"
        }
        description={
          confirmAction === "csv-replace"
            ? `รายชื่อสมาชิกเดิมทั้งหมด ${hubData.members.length} คนจะถูกลบและแทนที่ด้วยข้อมูลใหม่ ${csvParsedRows.length} คนจากไฟล์ ${csvFileName}`
            : `ข้อมูลหน้าเว็บ ทำเนียบ และบริการทั้งหมดจะถูกเขียนทับด้วยไฟล์ ${restoreFileName} ทันที (ไม่เปลี่ยนรหัสผ่านแอดมิน)`
        }
        confirmLabel={
          confirmAction === "csv-replace"
            ? "ยืนยันแทนที่ทั้งหมด"
            : "ยืนยันกู้คืนข้อมูล"
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === "csv-replace") {
            void handleConfirmCsvImport();
          } else if (confirmAction === "json-restore") {
            void handleConfirmRestore();
          }
        }}
      />
    </div>
  );
}
