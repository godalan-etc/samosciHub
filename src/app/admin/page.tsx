"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Settings,
  Users,
  XCircle,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { MembersTab } from "@/components/admin/MembersTab";
import { SecurityTab } from "@/components/admin/SecurityTab";
import { ServicesTab } from "@/components/admin/ServicesTab";
import { SiteConfigTab } from "@/components/admin/SiteConfigTab";
import { PublicHubData } from "@/types/hub";

type AdminTab = "services" | "members" | "config" | "security";

function AdminConsoleInner() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as AdminTab) || "services";

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(
    ["services", "members", "config", "security"].includes(initialTab)
      ? initialTab
      : "services"
  );
  const [hubData, setHubData] = useState<PublicHubData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [configDirty, setConfigDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<AdminTab | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((type: "success" | "error", text: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadHubData = useCallback(async () => {
    setLoadError(null);
    setRefreshing(true);
    try {
      const res = await fetch("/api/hub", { cache: "no-store" });
      if (!res.ok) {
        setLoadError("โหลดข้อมูลเว็บไซต์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        notify("error", "โหลดข้อมูลเว็บไซต์ไม่สำเร็จ");
        return;
      }
      const data = (await res.json()) as PublicHubData;
      setHubData(data);
    } catch {
      setLoadError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อโหลดข้อมูลได้");
      notify("error", "โหลดข้อมูลเว็บไซต์ไม่สำเร็จ");
    } finally {
      setRefreshing(false);
    }
  }, [notify]);

  const applyTabChange = useCallback((nextTab: AdminTab) => {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const handleSelectTab = useCallback(
    (nextTab: AdminTab) => {
      if (nextTab === activeTab) return;
      if (activeTab === "config" && configDirty) {
        setPendingTab(nextTab);
        return;
      }
      applyTabChange(nextTab);
    },
    [activeTab, configDirty, applyTabChange]
  );

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("/api/auth", { cache: "no-store" });
        const data = (await res.json()) as { authenticated?: boolean };
        if (data.authenticated) {
          setAuthenticated(true);
          await loadHubData();
        }
      } finally {
        setCheckingAuth(false);
      }
    };
    void check();
  }, [loadHubData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.authenticated) {
        setLoginError(data.error || "รหัสผ่านไม่ถูกต้อง");
        return;
      }
      setAuthenticated(true);
      setPassword("");
      setShowPassword(false);
      await loadHubData();
    } catch {
      setLoginError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (!res.ok) {
        notify("error", "ออกจากระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      setAuthenticated(false);
      setHubData(null);
      setLoadError(null);
    } catch {
      notify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F4F4F0] text-[#080B11] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 border border-[#080B11]/10 bg-white px-5 py-3.5 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#080B11]" />
          <span className="font-display text-sm font-medium text-[#080B11]">
            กำลังตรวจสอบสิทธิ์ระบบหลังบ้าน...
          </span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#F4F4F0] text-[#080B11] flex items-center justify-center p-4">
        <div className="w-full max-w-sm border border-[#080B11]/10 border-t-2 border-t-[#FFE600] bg-white p-7 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[#080B11]/10 pb-4">
            <img
              src="/assets/logo-text.svg"
              alt="SAMO SCI PSU"
              className="h-8 w-auto object-contain"
            />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-display text-xs font-medium text-[#475569] hover:text-[#080B11] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>กลับหน้าหลัก</span>
            </Link>
          </div>

          <div>
            <h1 className="font-display text-xl font-bold text-[#080B11] flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-[#FFE600] text-[#080B11]">
                <Lock className="h-3.5 w-3.5" />
              </span>
              <span>เข้าสู่ระบบหลังบ้านสโมสร</span>
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#475569]">
              จัดการเว็บไซต์บริการ รายชื่อกรรมการ และช่องทางติดต่อ
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block font-display text-xs font-semibold text-[#080B11] mb-1.5"
              >
                รหัสผ่านผู้ดูแลระบบ
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านแอดมิน..."
                  className="w-full border border-[#080B11]/15 bg-[#F4F4F0]/50 pl-4 pr-11 py-2.5 text-sm text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center text-[#64748B] hover:text-[#080B11] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#080B11] px-5 py-2.5 font-display text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-50 transition-colors"
            >
              {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {loggingIn ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบหลังบ้าน"}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: "services",
      label: "เว็บไซต์บริการ",
      icon: <Globe className="h-4 w-4 shrink-0" />,
      count: hubData?.services.length,
    },
    {
      id: "members",
      label: "ทำเนียบสโมสรฯ",
      icon: <Users className="h-4 w-4 shrink-0" />,
      count: hubData?.members.length,
    },
    {
      id: "config",
      label: "เนื้อหา & ช่องทางติดต่อ",
      icon: <Settings className="h-4 w-4 shrink-0" />,
    },
    {
      id: "security",
      label: "ความปลอดภัย & สำรองข้อมูล",
      icon: <KeyRound className="h-4 w-4 shrink-0" />,
    },
  ];

  const formattedUpdatedAt = hubData?.updatedAt
    ? new Intl.DateTimeFormat("th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(hubData.updatedAt))
    : null;

  return (
    <div className="min-h-screen bg-[#F4F4F0] text-[#080B11] flex flex-col">
      {/* Clean Sticky Top Header & Navigation */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#080B11]/10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/logo-text.svg"
              alt="SAMO SCI PSU"
              className="h-7 w-auto object-contain"
            />
            <span className="bg-[#FFE600] text-[#080B11] px-1.5 py-0.5 font-mono text-[10px] font-bold">
              CMS
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {formattedUpdatedAt && (
              <span className="hidden md:inline text-xs text-[#64748B]">
                อัปเดตล่าสุด {formattedUpdatedAt}
              </span>
            )}

            {hubData && (
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadHubData()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-display text-xs font-medium text-[#475569] hover:text-[#080B11] hover:bg-[#F4F4F0] disabled:opacity-50 transition-colors"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">
                  {refreshing ? "กำลังโหลด..." : "รีเฟรช"}
                </span>
              </button>
            )}

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-display text-xs font-medium text-[#475569] hover:text-[#080B11] hover:bg-[#F4F4F0] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>หน้าเว็บจริง</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-display text-xs font-medium text-[#64748B] hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </button>
          </div>
        </div>

        <nav
          role="tablist"
          aria-label="หมวดหมู่การจัดการระบบหลังบ้าน"
          className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex items-center gap-6 overflow-x-auto no-scrollbar border-t border-[#080B11]/[0.08]"
        >
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(item.id)}
                className={`shrink-0 inline-flex items-center gap-2 py-3 border-b-2 font-display text-xs sm:text-sm whitespace-nowrap transition-colors ${
                  active
                    ? "border-[#080B11] font-semibold text-[#080B11]"
                    : "border-transparent font-medium text-[#64748B] hover:text-[#080B11]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 ${
                      active
                        ? "bg-[#FFE600] text-[#080B11] font-bold"
                        : "bg-[#F4F4F0] text-[#64748B]"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 z-50 max-w-sm"
        >
          <div className="flex items-center gap-2.5 border border-[#080B11] bg-[#080B11] px-4 py-3 text-sm text-white shadow-xl">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FFE600]" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Full-Width Airy Workspace */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Active Tab Content */}
          {!hubData ? (
            loadError ? (
              <div className="border border-[#080B11]/10 bg-white p-8 text-center space-y-4">
                <p className="text-sm font-medium text-rose-700">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void loadHubData()}
                  className="inline-flex items-center gap-2 bg-[#080B11] px-5 py-2.5 font-display text-xs font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] transition-colors"
                >
                  <span>ลองโหลดใหม่</span>
                </button>
              </div>
            ) : (
              <div className="border border-[#080B11]/10 bg-white py-16 flex items-center justify-center text-[#080B11] gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="font-display text-sm font-medium">
                  กำลังโหลดข้อมูล...
                </span>
              </div>
            )
          ) : (
            <>
              {activeTab === "services" && (
                <ServicesTab
                  services={hubData.services}
                  onUpdated={(services) =>
                    setHubData((prev) => (prev ? { ...prev, services } : prev))
                  }
                  onNotify={notify}
                />
              )}

              {activeTab === "members" && (
                <MembersTab
                  members={hubData.members}
                  onUpdated={(members) =>
                    setHubData((prev) => (prev ? { ...prev, members } : prev))
                  }
                  onNotify={notify}
                />
              )}

              {activeTab === "config" && (
                <SiteConfigTab
                  config={hubData.siteConfig}
                  onDirtyChange={setConfigDirty}
                  onUpdated={(siteConfig) =>
                    setHubData((prev) =>
                      prev ? { ...prev, siteConfig } : prev
                    )
                  }
                  onNotify={notify}
                />
              )}

              {activeTab === "security" && (
                <SecurityTab
                  hubData={hubData}
                  onHubRestored={(restored) => setHubData(restored)}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </div>
      </main>
      <ConfirmDialog
        open={Boolean(pendingTab)}
        tone="warning"
        title="มีการแก้ไขที่ยังไม่บันทึก"
        description="คุณมีการเปลี่ยนแปลงข้อมูลในแท็บเนื้อหาและช่องทางติดต่อที่ยังไม่ได้กดบันทึก ต้องการละทิ้งการแก้ไขแล้วสลับแท็บหรือไม่?"
        confirmLabel="ละทิ้งการแก้ไขและเปลี่ยนแท็บ"
        cancelLabel="กลับไปแก้ไขต่อ"
        onCancel={() => setPendingTab(null)}
        onConfirm={() => {
          if (pendingTab) {
            setConfigDirty(false);
            applyTabChange(pendingTab);
          }
          setPendingTab(null);
        }}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F4F0] flex items-center justify-center text-[#080B11]">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <AdminConsoleInner />
    </Suspense>
  );
}
