import crypto from "crypto";
import { cookies } from "next/headers";
import { getCloudflareEnvVar } from "@/lib/cf-kv";
import { getDb } from "@/lib/db";

export const ADMIN_COOKIE_NAME = "samosci_admin_token";

const SCRYPT_PREFIX = "scrypt$";
const DEV_FALLBACK_SECRET = "samosci-psu-hub-blueprint-secret-key-2026";
let ephemeralProductionSecret: string | null = null;

async function getSessionSecret(): Promise<string> {
  const cfOrEnvSecret = (await getCloudflareEnvVar("ADMIN_SESSION_SECRET"))?.trim();
  if (cfOrEnvSecret) {
    return cfOrEnvSecret;
  }
  if (process.env.NODE_ENV === "production") {
    if (!ephemeralProductionSecret) {
      ephemeralProductionSecret = crypto.randomBytes(32).toString("hex");
      console.warn(
        "[SAMO SCI] WARNING: ADMIN_SESSION_SECRET is not set in production. Using an ephemeral process secret; sessions will reset on restart."
      );
    }
    return ephemeralProductionSecret;
  }
  return DEV_FALLBACK_SECRET;
}

export function isPasswordHashed(stored: string): boolean {
  return typeof stored === "string" && stored.startsWith(SCRYPT_PREFIX);
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  if (!plain || !stored) return false;
  if (isPasswordHashed(stored)) {
    const parts = stored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, hash] = parts;
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
    return safeEqual(derived, hash);
  }
  return safeEqual(plain, stored);
}

export async function computeAdminToken(
  adminPassword: string
): Promise<string> {
  const secret = await getSessionSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(`samosci-admin:${adminPassword}`)
    .digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    if (!token) return false;
    const db = await getDb();
    const expectedToken = await computeAdminToken(db.adminPassword);
    return safeEqual(token, expectedToken);
  } catch {
    return false;
  }
}
