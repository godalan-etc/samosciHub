import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getPublicHubData, updateDb } from "@/lib/db";
import {
  sanitizeHttpUrl,
  sanitizeImageUrl,
  sanitizeSocialContact,
} from "@/lib/url-safety";
import { Member, ServiceStatus, ServiceWebsite, SiteConfig } from "@/types/hub";

export const dynamic = "force-dynamic";

const ALLOWED_STATUS: ServiceStatus[] = ["active", "coming_soon", "maintenance"];

export async function GET() {
  try {
    const data = await getPublicHubData();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "ไม่สามารถโหลดข้อมูลได้" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      siteConfig?: Partial<SiteConfig>;
      members?: Member[];
      services?: ServiceWebsite[];
    };

    let normalizedMembers: Member[] | undefined;
    if (Array.isArray(body.members)) {
      normalizedMembers = body.members.map((m, idx) => ({
        ...m,
        name: String(m.name ?? "").trim(),
        nickname: String(m.nickname ?? "").trim(),
        role: String(m.role ?? "").trim(),
        group: m.group === "subcommittee" ? "subcommittee" : "committee",
        department: String(m.department ?? "").trim() || "ฝ่ายบริหาร",
        yearAndMajor: String(m.yearAndMajor ?? "").trim() || "คณะวิทยาศาสตร์ ม.อ.",
        bio: String(m.bio ?? "").trim(),
        quote: String(m.quote ?? "").trim(),
        imageUrl: sanitizeImageUrl(m.imageUrl, "/assets/members/member-1.svg"),
        order: typeof m.order === "number" ? m.order : idx + 1,
        contacts: {
          instagram: sanitizeSocialContact(m.contacts?.instagram),
          facebook: sanitizeSocialContact(m.contacts?.facebook),
          line: String(m.contacts?.line ?? "").trim(),
          email: String(m.contacts?.email ?? "").trim(),
        },
      }));
    }

    let normalizedServices: ServiceWebsite[] | undefined;
    if (Array.isArray(body.services)) {
      normalizedServices = [];
      for (let i = 0; i < body.services.length; i += 1) {
        const s = body.services[i];
        const safeUrl = sanitizeHttpUrl(s.url);
        if (!safeUrl) {
          return NextResponse.json(
            { error: `ลิงก์ URL ของบริการ "${s.title || i + 1}" ต้องขึ้นต้นด้วย http:// หรือ https://` },
            { status: 400 }
          );
        }
        normalizedServices.push({
          ...s,
          title: String(s.title ?? "").trim(),
          description: String(s.description ?? "").trim(),
          url: safeUrl,
          imageUrl: sanitizeImageUrl(s.imageUrl, "/assets/services/service-1.svg"),
          category: String(s.category ?? "").trim() || "บริการทั่วไป",
          status: ALLOWED_STATUS.includes(s.status) ? s.status : "active",
          featured: Boolean(s.featured),
          order: typeof s.order === "number" ? s.order : i + 1,
        });
      }
    }

    const updated = await updateDb((current) => ({
      ...current,
      siteConfig: body.siteConfig
        ? { ...current.siteConfig, ...body.siteConfig }
        : current.siteConfig,
      members: normalizedMembers ?? current.members,
      services: normalizedServices ?? current.services,
    }));

    return NextResponse.json({
      siteConfig: updated.siteConfig,
      members: updated.members,
      services: updated.services,
      updatedAt: updated.updatedAt,
    });
  } catch {
    return NextResponse.json({ error: "บันทึกข้อมูลไม่สำเร็จ" }, { status: 400 });
  }
}
