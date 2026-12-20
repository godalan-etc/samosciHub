import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getHubKv } from "@/lib/cf-kv";

const DISK_UPLOADS_PREFIX = "/uploads/";
const KV_UPLOADS_PREFIX = "/api/uploads/";

function isManagedUploadUrl(url?: string): url is string {
  return Boolean(
    url && (url.startsWith(DISK_UPLOADS_PREFIX) || url.startsWith(KV_UPLOADS_PREFIX))
  );
}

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
    if (isManagedUploadUrl(m.imageUrl)) {
      refs.add(m.imageUrl);
    }
  }
  for (const s of services) {
    if (isManagedUploadUrl(s.imageUrl)) {
      refs.add(s.imageUrl);
    }
  }
  return refs;
}

/**
 * Deletes uploaded files under public/uploads/ or Cloudflare KV that are no longer referenced.
 */
export async function cleanupOrphanedUploads(
  candidateUrls: Array<string | undefined>,
  remainingReferencedUrls: Set<string>
): Promise<void> {
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  const seen = new Set<string>();
  let kvCached: Awaited<ReturnType<typeof getHubKv>> | undefined;

  for (const rawUrl of candidateUrls) {
    if (!isManagedUploadUrl(rawUrl) || seen.has(rawUrl)) {
      continue;
    }
    seen.add(rawUrl);

    if (remainingReferencedUrls.has(rawUrl)) {
      continue;
    }

    const isKvUrl = rawUrl.startsWith(KV_UPLOADS_PREFIX);
    const relative = rawUrl.slice(
      isKvUrl ? KV_UPLOADS_PREFIX.length : DISK_UPLOADS_PREFIX.length
    );
    if (
      !relative ||
      relative.includes("..") ||
      relative.includes("/") ||
      relative.includes("\\")
    ) {
      continue;
    }

    const fileName = path.basename(relative);

    if (isKvUrl) {
      if (kvCached === undefined) {
        kvCached = await getHubKv();
      }
      if (kvCached) {
        try {
          await kvCached.delete(`upload:${fileName}`);
        } catch {
          // Ignore KV delete errors
        }
      }
      continue;
    }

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
