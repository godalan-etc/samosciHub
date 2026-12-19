"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Settings,
  Users,
  XCircle,
} from "lucide-react";
import { AdminGuideDrawer } from "@/components/admin/AdminGuideDrawer";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { MembersTab } from "@/components/admin/MembersTab";
import { SecurityTab } from "@/components/admin/SecurityTab";
import { ServicesTab } from "@/components/admin/ServicesTab";
import { SiteConfigTab } from "@/components/admin/SiteConfigTab";
import { PublicHubData } from "@/types/hub";

type AdminTab = "services" | "members" | "config" | "security";

type PendingLeaveAction =
  | { type: "tab"; tab: AdminTab }
  | { type: "logout" };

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
  const [configDirty, setConfigDirty] = useState(false);
  const [pendingAction, setPendingAction] =
    useState<PendingLeaveAction | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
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

  const handleUnauthorized = useCallback(() => {
    setConfigDirty(false);
    setPendingAction(null);
    setAuthenticated(false);
    setPassword("");
    setHubData(null);
    notify("error", "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง");
  }, [notify]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadHubData = useCallback(async () => {
    setLoadError(null);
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
        setPendingAction({ type: "tab", tab: nextTab });
        return;
      }
      applyTabChange(nextTab);
    },
    [activeTab, configDirty, applyTabChange]
  );

  useEffect(() => {
    if (!(activeTab === "config" && configDirty)) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [activeTab, configDirty]);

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

  const executeLogout = async () => {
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
      setConfigDirty(false);
      setAuthenticated(false);
      setHubData(null);
      setLoadError(null);
    } catch {
      notify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    }
  };

  const handleLogout = () => {
    if (activeTab === "config" && configDirty) {
      setPendingAction({ type: "logout" });
      return;
    }
    void executeLogout();
  };

  if (checkingAuth) {
    return (
      <div className="admin-surface min-h-screen bg-slate-50/60 text-[#080B11] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm">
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
      <div className="admin-surface min-h-screen bg-slate-50/60 text-[#080B11] flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <img
              src="/assets/logo-text.svg"
              alt="SAMO SCI PSU"
              className="h-8 w-auto object-contain"
            />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-display text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-[#080B11] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>กลับหน้าหลัก</span>
            </Link>
          </div>

          <div>
            <h1 className="font-display text-xl font-bold text-[#080B11] flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <Lock className="h-4 w-4" />
              </span>
              <span>เข้าสู่ระบบหลังบ้านสโมสร</span>
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-500">
              จัดการเว็บไซต์บริการ รายชื่อกรรมการ และช่องทางติดต่อ
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block font-display text-sm font-semibold text-[#080B11] mb-1.5"
              >
                รหัสผ่านผู้ดูแลระบบ
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านแอดมิน..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-4 pr-11 py-2.5 text-sm text-[#080B11] placeholder:text-slate-400 focus:border-[#080B11] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-[#080B11] transition-colors"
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
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 font-display text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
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
      label: "เนื้อหา & ติดต่อ",
      icon: <Settings className="h-4 w-4 shrink-0" />,
    },
    {
      id: "security",
      label: "ตั้งค่าระบบ",
      icon: <KeyRound className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <div className="admin-surface min-h-screen bg-white text-[#080B11] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar (Linear/Notion Minimal) */}
      <aside className="hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen w-64 shrink-0 bg-slate-50/70 border-r border-slate-200/80">
        {/* Brand */}
        <div className="px-4 h-16 flex items-center gap-2.5 border-b border-slate-200/60 shrink-0">
          <img
            src="/assets/logo-text.svg"
            alt="SAMO SCI PSU"
            className="h-7 w-auto object-contain"
          />
          <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-500">
            CMS
          </span>
        </div>

        {/* Navigation */}
        <nav
          role="tablist"
          aria-orientation="vertical"
          aria-label="หมวดหมู่การจัดการระบบหลังบ้าน"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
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
                className={`w-full flex items-center justify-between gap-2 rounded-md px-3 py-2.5 font-display text-sm transition-colors ${
                  active
                    ? "bg-slate-200/75 text-slate-900 font-semibold"
                    : "text-slate-600 hover:bg-slate-200/40 hover:text-slate-900 font-medium"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === "number" && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? "text-slate-700 font-semibold" : "text-slate-400"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="px-3 py-3 border-t border-slate-200/60 space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="w-full flex items-center gap-2.5 rounded-md px-3 py-2.5 font-display text-sm font-medium text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 transition-colors"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>คู่มือการใช้งาน</span>
          </button>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-2.5 rounded-md px-3 py-2.5 font-display text-sm font-medium text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>ดูหน้าเว็บ</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 rounded-md px-3 py-2.5 font-display text-sm font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <img
              src="/assets/logo-text.svg"
              alt="SAMO SCI PSU"
              className="h-6 w-auto object-contain"
            />
            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
              CMS
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="คู่มือการใช้งาน"
              title="คู่มือการใช้งาน"
              className="inline-flex items-center justify-center rounded-md p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-display text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>ดูหน้าเว็บ</span>
            </a>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="ออกจากระบบ"
              className="inline-flex items-center justify-center rounded-md p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Mobile Nav Tabs */}
        <nav
          role="tablist"
          aria-label="หมวดหมู่การจัดการระบบหลังบ้านมือถือ"
          className="border-t border-slate-100 px-3 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar"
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
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-display text-xs whitespace-nowrap transition-colors ${
                  active
                    ? "bg-slate-200/75 text-slate-900 font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "text-slate-700 font-semibold" : "text-slate-400"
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
          <div className="flex items-center gap-2.5 rounded-xl bg-[#080B11] px-4 py-3 text-sm text-white shadow-xl">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Clean Pure-White Workspace */}
      <main className="flex-1 min-w-0 bg-white">
        <div className="mx-auto max-w-5xl px-6 sm:px-10 py-8 sm:py-10">
          {/* Active Tab Content */}
          {!hubData ? (
            loadError ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-8 text-center space-y-4">
                <p className="text-sm font-medium text-rose-700">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void loadHubData()}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 font-display text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  <span>ลองโหลดใหม่</span>
                </button>
              </div>
            ) : (
              <div className="py-20 flex items-center justify-center text-slate-500 gap-2.5">
                <Loader2 className="h-5 w-5 animate-spin text-[#080B11]" />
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
                  onUnauthorized={handleUnauthorized}
                />
              )}

              {activeTab === "members" && (
                <MembersTab
                  members={hubData.members}
                  onUpdated={(members) =>
                    setHubData((prev) => (prev ? { ...prev, members } : prev))
                  }
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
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
                  onUnauthorized={handleUnauthorized}
                />
              )}

              {activeTab === "security" && (
                <SecurityTab
                  hubData={hubData}
                  onHubRestored={(restored) => setHubData(restored)}
                  onMembersUpdated={(members) =>
                    setHubData((prev) => (prev ? { ...prev, members } : prev))
                  }
                  onNotify={notify}
                  onUnauthorized={handleUnauthorized}
                />
              )}
            </>
          )}
        </div>
      </main>
      <AdminGuideDrawer
        open={guideOpen}
        initialSection={activeTab}
        onClose={() => setGuideOpen(false)}
      />
      <ConfirmDialog
        open={Boolean(pendingAction)}
        tone="warning"
        title="มีการแก้ไขที่ยังไม่บันทึก"
        description="คุณมีการเปลี่ยนแปลงข้อมูลในแท็บเนื้อหาและช่องทางติดต่อที่ยังไม่ได้กดบันทึก ต้องการละทิ้งการแก้ไขหรือไม่?"
        confirmLabel={
          pendingAction?.type === "logout"
            ? "ละทิ้งการแก้ไขและออกจากระบบ"
            : "ละทิ้งการแก้ไขและเปลี่ยนแท็บ"
        }
        cancelLabel="กลับไปแก้ไขต่อ"
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (!action) return;
          setConfigDirty(false);
          if (action.type === "tab") {
            applyTabChange(action.tab);
          } else if (action.type === "logout") {
            void executeLogout();
          }
        }}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center text-[#080B11]">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <AdminConsoleInner />
    </Suspense>
  );
}
