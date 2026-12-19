"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <div className="min-h-screen bg-[#080B11] bg-architectural-grid-dark text-white flex flex-col justify-between px-6 py-12">
      <div className="mx-auto w-full max-w-4xl">
        <Link href="/" className="inline-flex items-center gap-3 group">
          <Image
            src="/assets/logo-text-white.svg"
            alt="SAMO SCI PSU"
            width={150}
            height={36}
            className="h-9 w-auto"
          />
        </Link>
      </div>

      <main className="mx-auto w-full max-w-4xl my-auto py-16">
        <div className="border border-white/15 border-t-2 border-t-[#FFE600] bg-[#0D131F] p-8 sm:p-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#FFE600] mb-3">
            SYSTEM ERROR // เกิดข้อผิดพลาดในการแสดงผล
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4">
            ขออภัย ระบบไม่สามารถแสดงผลหน้านี้ได้ชั่วคราว
          </h1>
          <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed mb-8">
            อาจเกิดจากปัญหาการเชื่อมต่อชั่วคราวหรือข้อมูลบางส่วนโหลดไม่สำเร็จ
            กรุณาลองโหลดใหม่อีกครั้ง หรือกลับไปยังหน้าหลักของสโมสรนักศึกษา
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-2 bg-[#FFE600] px-5 py-3 font-display text-sm font-semibold text-[#080B11] hover:bg-white transition-colors duration-150"
            >
              <span>ลองใหม่อีกครั้ง</span>
              <span aria-hidden="true">↻</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-2 border border-white/20 px-5 py-3 font-display text-sm font-semibold text-white hover:border-[#FFE600] hover:text-[#FFE600] transition-colors duration-150"
            >
              <span>กลับสู่หน้าหลัก SAMO SCI 69</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-4xl font-mono text-xs text-slate-500">
        SAMO SCI 69 · คณะวิทยาศาสตร์ มหาวิทยาลัยสงขลานครินทร์ วิทยาเขตหาดใหญ่
      </footer>
    </div>
  );
}
