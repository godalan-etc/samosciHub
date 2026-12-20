import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getHubKv } from "@/lib/cf-kv";

export const dynamic = "force-dynamic";

const SAFE_NAME_RE = /^[a-zA-Z0-9._-]+$/;

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  if (!name || !SAFE_NAME_RE.test(name)) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const kv = await getHubKv();
  if (kv) {
    const { value, metadata } = await kv.getWithMetadata<{
      contentType?: string;
    }>(`upload:${name}`, "arrayBuffer");
    if (!value) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return new Response(value, {
      status: 200,
      headers: {
        "Content-Type": metadata?.contentType || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  try {
    const filePath = path.join(process.cwd(), "public", "uploads", name);
    const data = await fs.readFile(filePath);
    const ext = path.extname(name).toLowerCase();
    return new Response(data, {
      status: 200,
      headers: {
        "Content-Type": EXT_TO_CONTENT_TYPE[ext] || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
