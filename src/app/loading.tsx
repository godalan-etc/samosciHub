export default function LoadingPage() {
  return (
    <div className="min-h-screen bg-[#080B11] text-white flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-xs space-y-4">
        <div className="flex items-center justify-between font-mono text-xs uppercase tracking-widest text-[#FFE600]">
          <span>SAMO SCI 69</span>
          <span>LOADING</span>
        </div>
        <div className="h-[2px] w-full bg-white/15 overflow-hidden">
          <div className="h-full w-1/2 bg-[#FFE600] animate-pulse" />
        </div>
        <p className="font-display text-sm text-slate-300">
          กำลังโหลดข้อมูลสโมสรฯ...
        </p>
      </div>
    </div>
  );
}
