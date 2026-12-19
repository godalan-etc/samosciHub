import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getPublicHubData, updateDb } from "@/lib/db";
import {
  cleanupOrphanedUploads,
  collectReferencedUploads,
  sameOriginErrorResponse,
  verifySameOrigin,
} from "@/lib/request-security";
import {
  sanitizeHttpUrl,
  sanitizeImageUrl,
  sanitizeSocialContact,
} from "@/lib/url-safety";
import {
  Member,
  ServiceStatus,
  ServiceWebsite,
  SiteConfig,
  WhatWeDoItem,
} from "@/types/hub";

export const dynamic = "force-dynamic";

const ALLOWED_STATUS: ServiceStatus[] = ["active", "coming_soon", "maintenance"];
const MAX_MEMBERS = 200;
const MAX_SERVICES = 100;
const MAX_LINE_BATCHES = 30;
const MAX_MISSIONS = 12;

const SITE_CONFIG_STRING_KEYS = [
  "heroBadge",
  "heroTitle",
  "heroSubtitle",
  "heroTagline",
  "whoWeAreTitle",
  "whoWeAreSubtitle",
  "whoWeAreDescription",
  "whatWeDoTitle",
  "whatWeDoSubtitle",
  "lineTitle",
  "lineSubtitle",
  "lineResponseTime",
  "igHandle",
  "igResponseTime",
  "fbName",
  "fbResponseTime",
] as const;

export async function GET() {
  try {
    const data = await getPublicHubData();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "ไม่สามารถโหลดข้อมูลได้" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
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
      if (body.members.length > MAX_MEMBERS) {
        return NextResponse.json(
          { error: `จำนวนสมาชิกต้องไม่เกิน ${MAX_MEMBERS} รายการ` },
          { status: 400 }
        );
      }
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
      if (body.services.length > MAX_SERVICES) {
        return NextResponse.json(
          { error: `จำนวนเว็บไซต์บริการต้องไม่เกิน ${MAX_SERVICES} รายการ` },
          { status: 400 }
        );
      }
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

    let normalizedSiteConfig: Partial<SiteConfig> | undefined;
    if (body.siteConfig !== undefined) {
      if (
        !body.siteConfig ||
        typeof body.siteConfig !== "object" ||
        Array.isArray(body.siteConfig)
      ) {
        return NextResponse.json(
          { error: "รูปแบบข้อมูล siteConfig ไม่ถูกต้อง" },
          { status: 400 }
        );
      }

      const rawConfig = body.siteConfig;
      normalizedSiteConfig = {};
      for (const key of SITE_CONFIG_STRING_KEYS) {
        if (rawConfig[key] !== undefined) {
          normalizedSiteConfig[key] = String(rawConfig[key] ?? "").trim();
        }
      }

      if (rawConfig.igUrl !== undefined) {
        const rawIg = String(rawConfig.igUrl ?? "").trim();
        const safeIg = sanitizeHttpUrl(rawIg);
        if (rawIg && !safeIg) {
          return NextResponse.json(
            { error: "ลิงก์ Instagram ต้องขึ้นต้นด้วย http:// หรือ https://" },
            { status: 400 }
          );
        }
        normalizedSiteConfig.igUrl = safeIg;
      }

      if (rawConfig.fbUrl !== undefined) {
        const rawFb = String(rawConfig.fbUrl ?? "").trim();
        const safeFb = sanitizeHttpUrl(rawFb);
        if (rawFb && !safeFb) {
          return NextResponse.json(
            { error: "ลิงก์ Facebook ต้องขึ้นต้นด้วย http:// หรือ https://" },
            { status: 400 }
          );
        }
        normalizedSiteConfig.fbUrl = safeFb;
      }

      if (rawConfig.lineBatches !== undefined) {
        if (!Array.isArray(rawConfig.lineBatches)) {
          return NextResponse.json(
            { error: "ข้อมูลรายการรุ่น LINE ต้องเป็นรายการ (Array)" },
            { status: 400 }
          );
        }
        if (rawConfig.lineBatches.length > MAX_LINE_BATCHES) {
          return NextResponse.json(
            { error: `จำนวนรุ่น LINE ต้องไม่เกิน ${MAX_LINE_BATCHES} รายการ` },
            { status: 400 }
          );
        }
        const sanitizedBatches = [];
        for (let i = 0; i < rawConfig.lineBatches.length; i += 1) {
          const b = rawConfig.lineBatches[i];
          const rawLineUrl = String(b?.lineUrl ?? "").trim();
          const safeLineUrl = sanitizeHttpUrl(rawLineUrl);
          if (rawLineUrl && !safeLineUrl) {
            return NextResponse.json(
              {
                error: `ลิงก์ LINE รุ่น "${b?.title || b?.batchNumber || i + 1}" ต้องขึ้นต้นด้วย http:// หรือ https://`,
              },
              { status: 400 }
            );
          }
          sanitizedBatches.push({
            id: String(b?.id ?? "").trim() || `batch-${Date.now()}-${i + 1}`,
            batchNumber: String(b?.batchNumber ?? "").trim(),
            title: String(b?.title ?? "").trim(),
            lineId: String(b?.lineId ?? "").trim(),
            lineUrl: safeLineUrl,
            description: String(b?.description ?? "").trim(),
          });
        }
        normalizedSiteConfig.lineBatches = sanitizedBatches;
      }

      if (rawConfig.whatWeDoItems !== undefined) {
        if (!Array.isArray(rawConfig.whatWeDoItems)) {
          return NextResponse.json(
            { error: "ข้อมูลพันธกิจหลัก 4 ข้อต้องเป็นรายการ (Array)" },
            { status: 400 }
          );
        }
        if (rawConfig.whatWeDoItems.length > MAX_MISSIONS) {
          return NextResponse.json(
            { error: `จำนวนพันธกิจต้องไม่เกิน ${MAX_MISSIONS} ข้อ` },
            { status: 400 }
          );
        }
        const normalizedMissions: WhatWeDoItem[] = rawConfig.whatWeDoItems.map(
          (item, i) => ({
            id: String(item?.id ?? "").trim() || `mission-${i + 1}`,
            badge: String(item?.badge ?? "").trim() || `0${i + 1}`,
            title: String(item?.title ?? "").trim(),
            description: String(item?.description ?? "").trim(),
            icon: String(item?.icon ?? "").trim() || "compass",
          })
        );
        normalizedSiteConfig.whatWeDoItems = normalizedMissions;
      }
    }

    const removedUploadCandidates: Array<string | undefined> = [];
    const updated = await updateDb((current) => {
      if (normalizedMembers) {
        for (const mem of current.members) {
          removedUploadCandidates.push(mem.imageUrl);
        }
      }
      if (normalizedServices) {
        for (const srv of current.services) {
          removedUploadCandidates.push(srv.imageUrl);
        }
      }
      return {
        ...current,
        siteConfig: normalizedSiteConfig
          ? { ...current.siteConfig, ...normalizedSiteConfig }
          : current.siteConfig,
        members: normalizedMembers ?? current.members,
        services: normalizedServices ?? current.services,
      };
    });

    if (removedUploadCandidates.length > 0) {
      await cleanupOrphanedUploads(
        removedUploadCandidates,
        collectReferencedUploads(updated.members, updated.services)
      );
    }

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
