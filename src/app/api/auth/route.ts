import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  computeAdminToken,
  hashPassword,
  isAdminAuthenticated,
  isPasswordHashed,
  verifyPassword,
} from "@/lib/auth";
import { getDb, updateDb } from "@/lib/db";
import { sameOriginErrorResponse, verifySameOrigin } from "@/lib/request-security";

export const dynamic = "force-dynamic";

const MAX_LOGIN_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  if (process.env.TRUST_PROXY === "true") {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first;
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  }
  return "direct";
}

function pruneExpiredAttempts(now: number): void {
  if (loginAttempts.size <= 200) return;
  for (const [key, entry] of loginAttempts.entries()) {
    if (now >= entry.resetAt) {
      loginAttempts.delete(key);
    }
  }
}

function recordFailedAttempt(key: string, now: number): number {
  pruneExpiredAttempts(now);
  const existing = loginAttempts.get(key);
  if (!existing || now >= existing.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return 1;
  }
  const nextCount = existing.count + 1;
  existing.count = nextCount;
  loginAttempts.set(key, existing);
  return nextCount;
}

function checkRateLimit(key: string, now: number): NextResponse | null {
  const rateEntry = loginAttempts.get(key);
  if (rateEntry && now < rateEntry.resetAt && rateEntry.count >= MAX_LOGIN_ATTEMPTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((rateEntry.resetAt - now) / 1000)
    );
    const retryMinutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    return NextResponse.json(
      {
        error: `พยายามดำเนินการผิดเกินกำหนด กรุณารออีก ${retryMinutes} นาที`,
        retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      }
    );
  }
  return null;
}

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
  try {
    const body = (await request.json()) as { password?: string; action?: string };

    if (body.action === "logout") {
      const res = NextResponse.json({ authenticated: false, message: "ออกจากระบบแล้ว" });
      res.cookies.set(ADMIN_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      });
      return res;
    }

    const ip = getClientIp(request);
    const now = Date.now();
    const blocked = checkRateLimit(ip, now);
    if (blocked) return blocked;

    const password = typeof body.password === "string" ? body.password : "";
    if (!password) {
      return NextResponse.json({ error: "กรุณากรอกรหัสผ่าน" }, { status: 400 });
    }

    const db = await getDb();
    if (!verifyPassword(password, db.adminPassword)) {
      const attempts = recordFailedAttempt(ip, now);
      const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `รหัสผ่านไม่ถูกต้อง (เหลือโอกาสอีก ${remaining} ครั้ง)`
              : "พยายามเข้าสู่ระบบผิดครบ 5 ครั้ง กรุณารอ 15 นาที",
        },
        { status: 401 }
      );
    }

    loginAttempts.delete(ip);

    let storedPassword = db.adminPassword;
    if (!isPasswordHashed(storedPassword)) {
      const hashed = hashPassword(password);
      await updateDb((current) => ({
        ...current,
        adminPassword: hashed,
      }));
      storedPassword = hashed;
    }

    const token = await computeAdminToken(storedPassword);
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
    return res;
  } catch {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "ไม่มีสิทธิ์เข้าถึง กรุณาเข้าสู่ระบบใหม่" }, { status: 401 });
  }

  try {
    const ip = getClientIp(request);
    const pwKey = `pw:${ip}`;
    const now = Date.now();
    const blocked = checkRateLimit(pwKey, now);
    if (blocked) return blocked;

    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const currentPassword = body.currentPassword ?? "";
    const newPassword = (body.newPassword ?? "").trim();

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร" },
        { status: 400 }
      );
    }

    const db = await getDb();
    if (!verifyPassword(currentPassword, db.adminPassword)) {
      const attempts = recordFailedAttempt(pwKey, now);
      const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `รหัสผ่านปัจจุบันไม่ถูกต้อง (เหลือโอกาสอีก ${remaining} ครั้ง)`
              : "ตรวจสอบรหัสผ่านปัจจุบันผิดครบ 5 ครั้ง กรุณารอ 15 นาที",
        },
        { status: 400 }
      );
    }

    loginAttempts.delete(pwKey);

    const hashedNewPassword = hashPassword(newPassword);
    await updateDb((current) => ({
      ...current,
      adminPassword: hashedNewPassword,
    }));

    const newToken = await computeAdminToken(hashedNewPassword);
    const res = NextResponse.json({ success: true, message: "เปลี่ยนรหัสผ่านสำเร็จ" });
    res.cookies.set(ADMIN_COOKIE_NAME, newToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "ไม่สามารถอัปเดตรหัสผ่านได้" }, { status: 500 });
  }
}
