import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const UPLOADS_PREFIX = "/uploads/";

export function getTrustedHost(req: Request): string | null {
  if (process.env.TRUST_PROXY === "true") {
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    if (forwardedHost) return forwardedHost;
  }
  return req.headers.get("host")?.trim() || null;
}

/**
 * Verifies same-origin for mutating requests using Sec-Fetch-Site, Origin, and Referer.
 */
export function verifySameOrigin(req: Request): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") {
    return false;
  }

  const host = getTrustedHost(req);
  const origin = req.headers.get("origin");
  if (origin) {
    if (!host) return false;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    if (!host) return false;
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return true;
}

export function sameOriginErrorResponse(): NextResponse {
  return NextResponse.json(
    { error: "ไม่อนุญาตให้ส่งคำขอข้ามโดเมน" },
    { status: 403 }
  );
}

export function collectReferencedUploads(
  members: Array<{ imageUrl?: string }>,
  services: Array<{ imageUrl?: string }>
): Set<string> {
  const refs = new Set<string>();
  for (const m of members) {
    if (m.imageUrl && m.imageUrl.startsWith(UPLOADS_PREFIX)) {
      refs.add(m.imageUrl);
    }
  }
  for (const s of services) {
    if (s.imageUrl && s.imageUrl.startsWith(UPLOADS_PREFIX)) {
      refs.add(s.imageUrl);
    }
  }
  return refs;
}

/**
 * Deletes uploaded files under public/uploads/ that are no longer referenced by any record.
 */
export async function cleanupOrphanedUploads(
  candidateUrls: Array<string | undefined>,
  remainingReferencedUrls: Set<string>
): Promise<void> {
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  const seen = new Set<string>();

  for (const rawUrl of candidateUrls) {
    if (!rawUrl || !rawUrl.startsWith(UPLOADS_PREFIX) || seen.has(rawUrl)) {
      continue;
    }
    seen.add(rawUrl);

    if (remainingReferencedUrls.has(rawUrl)) {
      continue;
    }

    const relative = rawUrl.slice(UPLOADS_PREFIX.length);
    if (
      !relative ||
      relative.includes("..") ||
      relative.includes("/") ||
      relative.includes("\\")
    ) {
      continue;
    }

    const fileName = path.basename(relative);
    const resolved = path.join(uploadsDir, fileName);
    if (!resolved.startsWith(uploadsDir + path.sep)) {
      continue;
    }

    try {
      await fs.unlink(resolved);
    } catch {
      // Ignore missing files (ENOENT) or already-removed uploads
    }
  }
}
