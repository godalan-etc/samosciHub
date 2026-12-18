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
      <div className="min-h-screen bg-[#F4F4F0] bg-architectural-grid text-[#080B11] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 border border-[#080B11]/15 bg-white px-5 py-3.5 shadow-sm">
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
      <div className="min-h-screen bg-[#F4F4F0] bg-architectural-grid text-[#080B11] flex items-center justify-center p-4">
        <div className="w-full max-w-md border border-[#080B11]/15 bg-white shadow-[0_20px_60px_rgba(8,11,17,0.12)] overflow-hidden">
          <div className="bg-[#080B11] border-t-2 border-[#FFE600] px-7 py-5 flex items-center justify-between gap-4">
            <img
              src="/assets/logo-text.svg"
              alt="SAMO SCI PSU"
              className="h-8 w-auto object-contain brightness-0 invert"
            />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-display text-xs font-medium text-white/75 hover:text-[#FFE600] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>กลับหน้าหลัก</span>
            </Link>
          </div>

          <div className="p-7 space-y-6">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#080B11] flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#FFE600] text-[#080B11]">
                  <Lock className="h-4 w-4" />
                </span>
                <span>เข้าสู่ระบบหลังบ้านสโมสร</span>
              </h1>
              <p className="mt-2 text-sm text-[#475569]">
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
                    className="w-full border border-[#080B11]/20 bg-[#F4F4F0]/60 pl-4 pr-11 py-3 text-sm text-[#080B11] placeholder:text-slate-500 focus:border-[#080B11] focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center text-[#475569] hover:text-[#080B11] transition-colors"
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
                <p className="border border-rose-500/35 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#080B11] px-5 py-3 font-display text-sm font-semibold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] disabled:opacity-50 transition-colors"
              >
                {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {loggingIn ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบหลังบ้าน"}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const activeServicesCount =
    hubData?.services.filter((s) => s.status === "active").length ?? 0;
  const committeeCount =
    hubData?.members.filter((m) => m.group !== "subcommittee").length ?? 0;
  const subcommitteeCount =
    hubData?.members.filter((m) => m.group === "subcommittee").length ?? 0;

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

  const activeNavMeta =
    navItems.find((item) => item.id === activeTab) || navItems[0];

  const formattedUpdatedAt = hubData?.updatedAt
    ? new Intl.DateTimeFormat("th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(hubData.updatedAt))
    : null;

  return (
    <div className="min-h-screen bg-[#F4F4F0] bg-architectural-grid text-[#080B11] flex flex-col">
      {/* Desktop Fixed Dark Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#080B11] text-white border-r border-white/10 z-30">
        <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between gap-2">
          <img
            src="/assets/logo-text.svg"
            alt="SAMO SCI PSU"
            className="h-8 w-auto object-contain brightness-0 invert"
          />
          <span className="bg-[#FFE600] text-[#080B11] px-1.5 py-0.5 font-mono text-[10px] font-bold">
            CMS
          </span>
        </div>

        <nav
          aria-label="หมวดหมู่การจัดการระบบหลังบ้าน"
          className="flex-1 py-4 px-3 space-y-1 overflow-y-auto"
        >
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 border-l-2 font-display text-sm transition-colors ${
                  active
                    ? "bg-white/10 text-[#FFE600] border-[#FFE600] font-semibold"
                    : "text-white/70 hover:bg-white/5 hover:text-white border-transparent font-medium"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === "number" && (
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 ${
                      active
                        ? "bg-[#FFE600] text-[#080B11] font-bold"
                        : "bg-white/10 text-white/70"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <Link
            href="/"
            className="w-full flex items-center gap-2 border border-white/10 bg-white/5 px-3 py-2 font-display text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>ดูหน้าเว็บไซต์จริง</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 border border-rose-500/25 bg-rose-500/10 px-3 py-2 font-display text-xs font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Sticky Dark Header & Tabs */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#080B11] text-white border-b border-white/10">
        <div className="h-14 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/assets/logo-text.svg"
              alt="SAMO SCI PSU"
              className="h-7 w-auto object-contain brightness-0 invert"
            />
            <span className="bg-[#FFE600] text-[#080B11] px-1.5 py-0.5 font-mono text-[10px] font-bold">
              CMS
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-white/15 bg-white/5 px-2.5 py-1.5 font-display text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>หน้าเว็บ</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 font-display text-xs font-medium text-rose-300 hover:bg-rose-500/15 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>ออก</span>
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="หมวดหมู่การจัดการระบบหลังบ้าน"
          className="flex items-center gap-5 px-4 overflow-x-auto no-scrollbar border-t border-white/10"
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
                className={`shrink-0 inline-flex items-center gap-1.5 py-2.5 border-b-2 font-display text-xs sm:text-sm whitespace-nowrap transition-colors ${
                  active
                    ? "border-[#FFE600] font-semibold text-[#FFE600]"
                    : "border-transparent font-medium text-white/70 hover:text-white"
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "text-[#FFE600] font-bold" : "text-white/50"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 z-50 max-w-sm"
        >
          <div className="flex items-center gap-2.5 border border-[#080B11] bg-[#080B11] px-4 py-3 text-sm text-white shadow-2xl">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FFE600]" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <main className="lg:pl-64 flex-1 min-w-0">
        {/* Sticky Compact Workspace Top Bar */}
        <div className="sticky top-[99px] lg:top-0 z-20 border-b border-[#080B11]/15 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#080B11] tracking-[-0.02em]">
                {activeNavMeta.label}
              </h1>
              <p className="text-xs text-[#475569]">
                SAMO SCI 69
                {formattedUpdatedAt && (
                  <span> · อัปเดตล่าสุด {formattedUpdatedAt}</span>
                )}
              </p>
            </div>

            {hubData && (
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadHubData()}
                className="inline-flex items-center gap-1.5 border border-[#080B11]/20 bg-[#F4F4F0]/60 px-3 py-1.5 font-display text-xs font-semibold text-[#080B11] hover:border-[#080B11] hover:bg-[#FFE600] disabled:opacity-50 transition-colors"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>{refreshing ? "กำลังโหลด..." : "รีเฟรชข้อมูล"}</span>
              </button>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10 py-5 sm:py-6 space-y-5">
          {/* Compact 1-Row Studio KPI Strip (services & members tabs) */}
          {hubData && (activeTab === "services" || activeTab === "members") && (
            <section
              aria-label="ภาพรวมข้อมูลระบบ"
              className="grid grid-cols-2 lg:grid-cols-4 border border-[#080B11]/15 bg-white divide-x divide-y lg:divide-y-0 divide-[#080B11]/10"
            >
              <button
                type="button"
                onClick={() => handleSelectTab("services")}
                className="relative px-4 py-3 text-left hover:bg-[#F4F4F0]/70 transition-colors"
              >
                {activeTab === "services" && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#FFE600]"
                  />
                )}
                <p className="font-display text-[11px] font-medium text-[#475569]">
                  บริการที่เปิดใช้งาน
                </p>
                <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#080B11] tabular-nums">
                  {activeServicesCount} / {hubData.services.length}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab("members")}
                className="relative px-4 py-3 text-left hover:bg-[#F4F4F0]/70 transition-colors"
              >
                {activeTab === "members" && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#FFE600]"
                  />
                )}
                <p className="font-display text-[11px] font-medium text-[#475569]">
                  กรรมการสโมสรฯ
                </p>
                <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#080B11] tabular-nums">
                  {committeeCount}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab("members")}
                className="relative px-4 py-3 text-left hover:bg-[#F4F4F0]/70 transition-colors"
              >
                {activeTab === "members" && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#FFE600]"
                  />
                )}
                <p className="font-display text-[11px] font-medium text-[#475569]">
                  อนุกรรมการ
                </p>
                <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#080B11] tabular-nums">
                  {subcommitteeCount}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab("config")}
                className="relative px-4 py-3 text-left hover:bg-[#F4F4F0]/70 transition-colors"
              >
                <p className="font-display text-[11px] font-medium text-[#475569]">
                  รุ่น LINE ที่ตั้งค่า
                </p>
                <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#080B11] tabular-nums">
                  {hubData.siteConfig.lineBatches.length}
                </p>
              </button>
            </section>
          )}

          {/* Active Tab Content */}
          {!hubData ? (
            loadError ? (
              <div className="border border-[#080B11]/15 bg-white p-8 text-center space-y-4">
                <p className="text-sm font-medium text-rose-700">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void loadHubData()}
                  className="inline-flex items-center gap-2 bg-[#080B11] px-5 py-2.5 text-xs font-bold text-[#FFE600] hover:bg-[#FFE600] hover:text-[#080B11] transition-colors"
                >
                  <span>ลองโหลดใหม่</span>
                </button>
              </div>
            ) : (
              <div className="border border-[#080B11]/[0.12] bg-white py-16 flex items-center justify-center text-[#080B11] gap-2">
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
        <div className="min-h-screen bg-[#F4F4F0] bg-architectural-grid flex items-center justify-center text-[#080B11]">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <AdminConsoleInner />
    </Suspense>
  );
}
