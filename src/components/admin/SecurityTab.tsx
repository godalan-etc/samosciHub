"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  buildMemberCsvTemplate,
  exportMembersToCsv,
  parseMembersFromCsv,
} from "@/lib/csv";
import { Member, PublicHubData } from "@/types/hub";

interface SecurityTabProps {
  hubData: PublicHubData;
  onHubRestored: (data: PublicHubData) => void;
  onMembersUpdated: (members: Member[]) => void;
  onNotify: (type: "success" | "error", text: string) => void;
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
      setCsvFileName("");
      setCsvParsedRows([]);
      setCsvErrors([]);
      if (csvInputRef.current) csvInputRef.current.value = "";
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
    <div>
      {/* Balanced Page Header */}
      <div className="pb-6 border-b border-slate-200/80">
        <h1 className="font-display text-xl font-bold text-[#080B11]">
          ตั้งค่าระบบ
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          จัดการรหัสผ่านผู้ดูแลระบบ นำเข้า/ส่งออก CSV ทำเนียบ และสำรองข้อมูล JSON
        </p>
      </div>

      {/* Borderless Hairline Sections */}
      <div className="divide-y divide-slate-200/80">
        {/* 1. Password Change Section */}
        <section className="py-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFE600] text-[#080B11]">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#080B11]">
                  เปลี่ยนรหัสผ่านแอดมิน
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  ใช้สำหรับส่งต่อสิทธิ์ดูแลระบบให้คณะกรรมการสโมสรรุ่นถัดไป
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-display text-xs font-medium text-slate-600 hover:text-[#080B11] hover:bg-slate-100 transition-colors"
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="sec-new-password"
                  className="block font-display text-xs font-semibold text-[#080B11] mb-1.5"
                >
                  รหัสผ่านใหม่ (6+ ตัวอักษร)
                </label>
                <input
                  id="sec-new-password"
                  type={showPasswords ? "text" : "password"}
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
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-[#080B11] focus:border-[#080B11] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#080B11] px-5 py-2.5 font-display text-xs sm:text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-50 transition-colors"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>{saving ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}</span>
            </button>
          </form>
        </section>

        {/* 2. CSV Import / Export Members Section */}
        <section className="py-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#080B11] text-[#FFE600]">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#080B11]">
                  นำเข้า / ส่งออกรายชื่อทำเนียบ (CSV)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  เหมาะสำหรับอัปโหลดรายชื่อกรรมการชุดใหม่ทั้งรุ่นจาก Excel หรือ Google Sheets
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-display text-xs font-medium text-[#080B11] hover:border-slate-300 hover:bg-white transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>แม่แบบ CSV</span>
              </button>
              <button
                type="button"
                disabled={hubData.members.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-display text-xs font-semibold text-[#080B11] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-45 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ส่งออก CSV ({hubData.members.length} คน)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="font-display text-xs font-semibold text-[#080B11]">
                รูปแบบการนำเข้าข้อมูล
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCsvMode("append")}
                  className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    csvMode === "append"
                      ? "border-[#080B11] bg-[#080B11] text-[#FFE600]"
                      : "border-slate-200 bg-white text-[#080B11] hover:border-slate-300"
                  }`}
                >
                  <p className="font-display text-xs font-bold">เพิ่มต่อท้าย</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      csvMode === "append" ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    เก็บรายชื่อเดิมไว้ทั้งหมด
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setCsvMode("replace")}
                  className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    csvMode === "replace"
                      ? "border-[#080B11] bg-[#FFE600] text-[#080B11]"
                      : "border-slate-200 bg-white text-[#080B11] hover:border-slate-300"
                  }`}
                >
                  <p className="font-display text-xs font-bold">แทนที่ทั้งหมด</p>
                  <p className="text-[11px] mt-0.5 text-slate-600">
                    ล้างชุดเดิมแล้วใส่ชุดใหม่
                  </p>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-display text-xs font-semibold text-[#080B11]">
                เลือกไฟล์ UTF-8 CSV จากเครื่อง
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
                className="w-full h-[60px] rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 flex items-center justify-center gap-2 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-slate-100/70 transition-colors"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {csvFileName || "คลิกเพื่อเลือกไฟล์ .csv ..."}
                </span>
              </button>
            </div>
          </div>

          {csvErrors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-1">
              <p className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  พบข้อสังเกตในบางแถว ({csvErrors.length} รายการ — แถวที่ไม่สมบูรณ์จะถูกข้าม):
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
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-xs font-bold text-[#080B11]">
                  ตัวอย่างพร้อมนำเข้า ({csvParsedRows.length} คน)
                </p>
                <span className="font-display text-xs text-slate-500">
                  กรรมการ{" "}
                  {csvParsedRows.filter((r) => r.group === "committee").length}{" "}
                  · อนุกรรมการ{" "}
                  {
                    csvParsedRows.filter((r) => r.group === "subcommittee")
                      .length
                  }
                </span>
              </div>

              <div className="rounded-xl border border-slate-200/80 overflow-x-auto">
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
                    {csvParsedRows.slice(0, 10).map((row, idx) => (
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
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold">
                              อนุกรรมการ
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#FFE600] px-2 py-0.5 text-[10px] font-semibold">
                              กรรมการฯ
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{row.role}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {row.department}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => {
                    setCsvFileName("");
                    setCsvParsedRows([]);
                    setCsvErrors([]);
                    if (csvInputRef.current) csvInputRef.current.value = "";
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-display text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-[#080B11] transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => void handleConfirmCsvImport()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#080B11] px-4 py-2 font-display text-xs font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-45 transition-colors"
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
                        ? `ยืนยันแทนที่ทั้งทำเนียบ (${csvParsedRows.length} คน)`
                        : `ยืนยันเพิ่มเข้าทำเนียบ (${csvParsedRows.length} คน)`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 3. Backup & Restore JSON Section */}
        <section className="py-7 space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#080B11] text-[#FFE600]">
              <FileJson className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#080B11]">
                สำรองและกู้คืนข้อมูลทั้งระบบ (JSON)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                ส่งออกข้อมูลทั้งหมดเป็นไฟล์ JSON (ไม่รวมรหัสผ่าน) หรือกู้คืนข้อมูลกลับเข้าสู่ระบบ
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-display text-xs sm:text-sm font-bold text-[#080B11]">
                ส่งออกข้อมูลสำรอง
              </p>
              <p className="font-display text-xs text-slate-500 tabular-nums">
                สมาชิก {hubData.members.length} คน · บริการ{" "}
                {hubData.services.length} รายการ
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#080B11] px-4 py-2 font-display text-xs font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ส่งออก Backup JSON</span>
            </button>
          </div>

          <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-4 space-y-3">
            <div>
              <p className="font-display text-xs sm:text-sm font-bold text-rose-900">
                กู้คืนข้อมูลจากไฟล์ JSON (Restore)
              </p>
              <p className="text-xs text-rose-800/80 mt-0.5">
                การกู้คืนจะเขียนทับ <code>siteConfig</code>, <code>members</code>{" "}
                และ <code>services</code> ทั้งหมดทันที (ไม่เปลี่ยนรหัสผ่านแอดมิน)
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
              className="w-full rounded-xl border border-dashed border-rose-300 bg-white/80 px-4 py-3 flex items-center justify-center gap-2 font-display text-xs font-semibold text-rose-900 hover:border-rose-500 hover:bg-white transition-colors"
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
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                <div className="space-y-1">
                  <p className="font-display text-xs font-bold text-amber-900">
                    พร้อมกู้คืนข้อมูลจากไฟล์ {restoreFileName}
                  </p>
                  <p className="text-xs text-amber-800">
                    พบสมาชิก <strong>{restorePayload.members.length}</strong> คน
                    · บริการ <strong>{restorePayload.services.length}</strong>{" "}
                    รายการ · การตั้งค่าเว็บไซต์ครบถ้วน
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
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-display text-xs font-medium text-[#080B11] hover:border-slate-300 transition-colors"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => void handleConfirmRestore()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 font-display text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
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
        </section>
      </div>
    </div>
  );
}
