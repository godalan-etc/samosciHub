"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, X } from "lucide-react";

type GuideSectionId =
  | "services"
  | "members"
  | "config"
  | "security"
  | "handover";

interface AdminGuideDrawerProps {
  open: boolean;
  initialSection: "services" | "members" | "config" | "security";
  onClose: () => void;
}

const GUIDE_TABS: { id: GuideSectionId; label: string }[] = [
  { id: "services", label: "เว็บไซต์บริการ" },
  { id: "members", label: "ทำเนียบสโมสรฯ" },
  { id: "config", label: "เนื้อหา & ติดต่อ" },
  { id: "security", label: "ตั้งค่าระบบ" },
  { id: "handover", label: "ส่งต่อรุ่นถัดไป" },
];

export function AdminGuideDrawer({
  open,
  initialSection,
  onClose,
}: AdminGuideDrawerProps) {
  const [section, setSection] = useState<GuideSectionId>(initialSection);

  useEffect(() => {
    if (open) {
      setSection(initialSection);
    }
  }, [open, initialSection]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="คู่มือการใช้งานระบบหลังบ้าน"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-[#080B11]/35 backdrop-blur-[2px] animate-modal-backdrop"
    >
      <div className="w-full max-w-xl bg-white md:rounded-l-2xl h-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-white border-b border-slate-200/80 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
              <BookOpen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#080B11]">
                คู่มือการใช้งานระบบหลังบ้าน
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                สรุปขั้นตอนจัดการเว็บไซต์สำหรับคณะกรรมการสโมสรฯ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดคู่มือการใช้งาน"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-[#080B11] hover:bg-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5-Tab Section Selector */}
        <div
          role="tablist"
          aria-label="หมวดหมู่คู่มือการใช้งาน"
          className="px-6 py-3 border-b border-slate-100 flex flex-wrap items-center gap-1.5 shrink-0"
        >
          {GUIDE_TABS.map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(tab.id)}
                className={`rounded-md px-3 py-1.5 font-display text-xs sm:text-sm transition-colors ${
                  active
                    ? "bg-slate-100 text-slate-900 font-semibold"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 font-medium"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Guide Content */}
        <div
          role="tabpanel"
          className="flex-1 overflow-y-auto p-6 space-y-5 text-sm text-slate-600 leading-relaxed"
        >
          {section === "services" && (
            <>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#080B11]">
                  การจัดการเว็บไซต์บริการ
                </h3>
                <p className="text-sm text-slate-500">
                  เพิ่ม แก้ไข จัดลำดับ และควบคุมสถานะบริการดิจิทัลที่แสดงบนหน้าแรก
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  ขั้นตอนหลัก
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    กดปุ่ม <strong>+ เพิ่มบริการ</strong> มุมขวาบนเพื่อสร้างรายการใหม่
                    หรือคลิกที่แถวรายการเดิมเพื่อเปิดหน้าต่างแก้ไข
                  </li>
                  <li>
                    ปรับลำดับการแสดงผลได้จากปุ่ม <strong>เลื่อนขึ้น / เลื่อนลง</strong>{" "}
                    หรือลบบริการออกจากปุ่มล่างซ้ายภายในหน้าต่างแก้ไข
                  </li>
                  <li>
                    ใช้แถบสถานะ (ทั้งหมด / เปิดใช้งาน / เร็ว ๆ นี้) และตัวกรอง{" "}
                    <strong>หมวดหมู่</strong> เพื่อค้นหารายการที่ต้องการได้เร็วขึ้น
                  </li>
                  <li>
                    บนหน้าจอกว้าง สามารถกดไอคอนเปิดลิงก์ท้ายแถวเพื่อทดสอบเปิดหน้าเว็บจริงได้ทันที
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  สถานะและการอัปโหลดรูปภาพ
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>เปิดใช้งาน:</strong> แสดงปกติและกดเข้าลิงก์ได้ ·{" "}
                    <strong>เร็ว ๆ นี้:</strong> แสดงป้ายเตรียมเปิด ·{" "}
                    <strong>ปิดปรับปรุง:</strong> แจ้งสถานะชั่วคราว
                  </li>
                  <li>
                    ติ๊ก <strong>ปักหมุดเป็นบริการแนะนำ</strong>{" "}
                    เพื่อติดป้ายแนะนำหน้าแรกในรายการบริการสำคัญ
                  </li>
                  <li>
                    รองรับไฟล์รูป <strong>PNG, JPG, WebP, GIF</strong> ขนาดไม่เกิน{" "}
                    <strong>5 MB</strong> (ระบบไม่อนุญาตให้อัปโหลดไฟล์{" "}
                    <code>.svg</code> เพื่อความปลอดภัย)
                  </li>
                </ul>
              </div>
            </>
          )}

          {section === "members" && (
            <>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#080B11]">
                  การจัดการทำเนียบสโมสรฯ
                </h3>
                <p className="text-sm text-slate-500">
                  จัดการรายชื่อกรรมการและอนุกรรมการ พร้อมรูปโปรไฟล์และช่องทางติดต่อ
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  การแบ่งกลุ่มและการกรองรายชื่อ
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    สมาชิกแบ่งเป็น 2 กลุ่มคือ <strong>กรรมการสโมสรฯ</strong> และ{" "}
                    <strong>อนุกรรมการ</strong> ซึ่งหน้าเว็บหลักจะแยกแสดงเป็นหมวดชัดเจน
                  </li>
                  <li>
                    ใช้แถบกรองกลุ่มด้านบนคู่กับตัวเลือก <strong>ทุกฝ่าย</strong>{" "}
                    หรือช่องค้นหาเพื่อตรวจดูรายชื่อแยกตามฝ่ายได้ทันที
                  </li>
                  <li>
                    คลิกที่รายชื่อเพื่อแก้ไขข้อมูล เลื่อนลำดับ หรือลบรายการในหน้าต่างด้านขวา
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  รูปโปรไฟล์และการนำเข้าแบบกลุ่ม
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    แนะนำใช้รูปแนวตั้งสัดส่วน <strong>4:5</strong>{" "}
                    (ไฟล์ PNG/JPG/WebP/GIF ไม่เกิน 5 MB)
                  </li>
                  <li>
                    หากยังไม่มีรูปจริง ระบบจะใช้อักษรย่อชื่อบนวงกลมสีเทาในหน้าแอดมิน
                    และรูปชั่วคราวบนหน้าเว็บให้โดยอัตโนมัติ
                  </li>
                  <li>
                    หากต้องการเพิ่มรายชื่อกรรมการทั้งรุ่นพร้อมกัน ให้ใช้เมนู{" "}
                    <strong>ตั้งค่าระบบ &gt; รายชื่อทำเนียบ (CSV)</strong>
                  </li>
                </ul>
              </div>
            </>
          )}

          {section === "config" && (
            <>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#080B11]">
                  การแก้ไขเนื้อหา &amp; ช่องทางติดต่อ
                </h3>
                <p className="text-sm text-slate-500">
                  ปรับข้อความหน้าแรก ข้อมูลองค์กร พันธกิจ 4 ข้อ และลิงก์ติดต่อหลัก
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  หมวดย่อยทั้ง 4 แท็บ
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>ช่องทางติดต่อ &amp; LINE:</strong> แก้ชื่อบัญชี ลิงก์ เวลาตอบกลับ
                    และเพิ่ม/ลบลิงก์ไลน์แยกรุ่น (<code>SCI PSU XX</code>)
                  </li>
                  <li>
                    <strong>หน้าแรก (Hero):</strong> แก้หัวข้อหลัก หัวข้อรอง
                    และคำโปรยที่แสดงคู่กับโมเดลอาคาร 3 มิติ
                  </li>
                  <li>
                    <strong>เกี่ยวกับสโมสร / พันธกิจ 4 ข้อ:</strong>{" "}
                    ปรับคำแนะนำองค์กรและรายละเอียดคอลัมน์พันธกิจทั้ง 4 ด้าน
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  แนวทางเวลาตอบกลับและการบันทึก
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    มาตรฐานเวลาตอบกลับของสโมสร: <strong>LINE</strong> ทันทีหรือภายใน 1
                    ชม. · <strong>IG</strong> ภายใน 1 สัปดาห์ · <strong>FB</strong>{" "}
                    ภายใน 2 สัปดาห์
                  </li>
                  <li>
                    เมื่อแก้ไขข้อมูลใด ๆ แถบสีเข้มด้านล่างจะปรากฏขึ้นทันที
                    ให้กด <strong>บันทึกการตั้งค่า</strong> เพื่ออัปเดตขึ้นหน้าเว็บจริง
                    หรือกด <strong>ยกเลิกการแก้ไข</strong> เพื่อคืนค่าเดิม
                  </li>
                </ul>
              </div>
            </>
          )}

          {section === "security" && (
            <>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#080B11]">
                  การใช้งานหน้าตั้งค่าระบบ
                </h3>
                <p className="text-sm text-slate-500">
                  จัดการรหัสผ่าน นำเข้า-ส่งออก CSV และสำรองข้อมูลทั้งเว็บไซต์
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  รหัสผ่านผู้ดูแลระบบ
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    กดปุ่ม <strong>เปลี่ยนรหัสผ่าน</strong> เพื่อเปิดฟอร์ม
                    ต้องกรอกรหัสผ่านปัจจุบัน และตั้งรหัสใหม่ความยาวอย่างน้อย{" "}
                    <strong>6 ตัวอักษร</strong>
                  </li>
                  <li>
                    ควรจดรหัสผ่านใหม่ไว้ในที่ปลอดภัยก่อนกดยืนยันในหน้าต่างแจ้งเตือน
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2.5">
                <p className="font-display text-sm font-semibold text-[#080B11]">
                  นำเข้า CSV และสำรองข้อมูล JSON
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>CSV ทำเนียบ:</strong> ดาวน์โหลด <strong>แม่แบบ CSV</strong>{" "}
                    ไปกรอกด้วย UTF-8 แล้วเลือกนำเข้าแบบ <strong>เพิ่มต่อท้าย</strong>{" "}
                    หรือ <strong>แทนที่ทั้งหมด</strong> (มีหน้าต่างยืนยันก่อนเขียนทับ)
                  </li>
                  <li>
                    <strong>สำรองข้อมูล (JSON):</strong> ดาวน์โหลดข้อมูลหน้าเว็บ
                    ทำเนียบ และบริการทั้งหมดเก็บไว้ (ไม่รวมรหัสผ่านแอดมิน)
                    และสามารถกู้คืนกลับได้ทันทีเมื่อต้องการ
                  </li>
                </ul>
              </div>
            </>
          )}

          {section === "handover" && (
            <>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#080B11]">
                  เช็กลิสต์ส่งต่อระบบให้กรรมการรุ่นถัดไป
                </h3>
                <p className="text-sm text-slate-500">
                  ทำตาม 5 ขั้นตอนตามลำดับเพื่อให้เปลี่ยนผ่านข้อมูลประจำปีได้อย่างปลอดภัย
                </p>
              </div>

              <ol className="space-y-2.5">
                {[
                  {
                    title: "1. สำรองข้อมูลชุดปัจจุบันเก็บไว้ก่อน",
                    desc: "เข้าไปที่ ตั้งค่าระบบ > สำรองข้อมูล (JSON) เพื่อดาวน์โหลดไฟล์สำรองของรุ่นก่อนหน้าเก็บไว้ในไดรฟ์กลางของสโมสร",
                  },
                  {
                    title: "2. เปลี่ยนรหัสผ่านผู้ดูแลระบบสำหรับรุ่นใหม่",
                    desc: "เข้าไปที่ ตั้งค่าระบบ > เปลี่ยนรหัสผ่าน แล้วส่งต่อรหัสใหม่ให้แอดมิน/ฝ่ายประชาสัมพันธ์ชุดใหม่เท่านั้น",
                  },
                  {
                    title: "3. อัปเดตทำเนียบสโมสรฯ รุ่นใหม่และอัปโหลดรูปจริง",
                    desc: "นำเข้ารายชื่อรุ่นใหม่ผ่านไฟล์ CSV (แบบแทนที่ทั้งหมด) แล้วทยอยอัปโหลดรูปโปรไฟล์จริงในหน้า ทำเนียบสโมสรฯ",
                  },
                  {
                    title: "4. เพิ่มรุ่น LINE ใหม่และตรวจลิงก์บริการ",
                    desc: "เพิ่มรุ่น LINE ใหม่ใน เนื้อหา & ติดต่อ (SCI PSU XX) และตรวจสอบลิงก์/สถานะในหน้า เว็บไซต์บริการ ให้เป็นปัจจุบัน",
                  },
                  {
                    title: "5. เปิดดูหน้าเว็บจริงทั้งบนคอมพิวเตอร์และมือถือ",
                    desc: "กดปุ่ม ดูหน้าเว็บ ด้านล่างซ้ายของเมนูเพื่อตรวจเช็กความถูกต้องของการ์ดทำเนียบ ลิงก์บริการ และช่องทางติดต่อทั้งหมด",
                  },
                ].map((step) => (
                  <li
                    key={step.title}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-1"
                  >
                    <p className="flex items-center gap-2 font-display text-sm font-bold text-[#080B11]">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{step.title}</span>
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 pl-6">
                      {step.desc}
                    </p>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200/80 bg-white flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-400">
            กด ESC หรือคลิกพื้นที่ด้านนอกเพื่อปิด
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 font-display text-sm font-medium text-slate-700 hover:border-slate-300 hover:text-[#080B11] transition-colors"
          >
            ปิดคู่มือ
          </button>
        </div>
      </div>
    </div>
  );
}
