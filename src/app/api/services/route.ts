import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { updateDb } from "@/lib/db";
import {
  cleanupOrphanedUploads,
  collectReferencedUploads,
  sameOriginErrorResponse,
  verifySameOrigin,
} from "@/lib/request-security";
import { sanitizeHttpUrl, sanitizeImageUrl } from "@/lib/url-safety";
import { ServiceStatus, ServiceWebsite } from "@/types/hub";

export const dynamic = "force-dynamic";

const ALLOWED_STATUS: ServiceStatus[] = ["active", "coming_soon", "maintenance"];

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<ServiceWebsite>;
    const safeUrl = sanitizeHttpUrl(body.url);
    if (!body.title?.trim() || !safeUrl) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อเว็บไซต์และลิงก์ URL (http:// หรือ https://)" },
        { status: 400 }
      );
    }

    const status: ServiceStatus =
      body.status && ALLOWED_STATUS.includes(body.status) ? body.status : "active";

    let createdService: ServiceWebsite | null = null;
    const updated = await updateDb((current) => {
      const nextOrder =
        current.services.length > 0
          ? Math.max(...current.services.map((s) => s.order)) + 1
          : 1;

      createdService = {
        id: `srv-${Date.now()}`,
        title: body.title!.trim(),
        description: body.description?.trim() || "",
        url: safeUrl,
        imageUrl: sanitizeImageUrl(body.imageUrl, "/assets/services/service-1.svg"),
        category: body.category?.trim() || "บริการทั่วไป",
        status,
        featured: Boolean(body.featured),
        order: typeof body.order === "number" ? body.order : nextOrder,
      };

      return {
        ...current,
        services: [...current.services, createdService],
      };
    });

    return NextResponse.json({
      service: createdService,
      services: [...updated.services].sort((a, b) => a.order - b.order),
    });
  } catch {
    return NextResponse.json({ error: "เพิ่มเว็บไซต์บริการไม่สำเร็จ" }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as
      | { services: ServiceWebsite[] }
      | Partial<ServiceWebsite>;

    if ("services" in body && Array.isArray(body.services)) {
      const normalizedServices: ServiceWebsite[] = [];
      for (const s of body.services) {
        const safeUrl = sanitizeHttpUrl(s.url);
        if (!safeUrl) {
          return NextResponse.json(
            { error: "ลิงก์ URL ต้องขึ้นต้นด้วย http:// หรือ https://" },
            { status: 400 }
          );
        }
        normalizedServices.push({
          ...s,
          url: safeUrl,
          imageUrl: sanitizeImageUrl(s.imageUrl, "/assets/services/service-1.svg"),
          status: ALLOWED_STATUS.includes(s.status) ? s.status : "active",
        });
      }
      const removedCandidates: Array<string | undefined> = [];
      const updated = await updateDb((current) => {
        for (const srv of current.services) {
          removedCandidates.push(srv.imageUrl);
        }
        return {
          ...current,
          services: normalizedServices,
        };
      });
      await cleanupOrphanedUploads(
        removedCandidates,
        collectReferencedUploads(updated.members, updated.services)
      );
      return NextResponse.json({
        services: [...updated.services].sort((a, b) => a.order - b.order),
      });
    }

    const item = body as Partial<ServiceWebsite>;
    if (!item.id) {
      return NextResponse.json({ error: "ไม่พบรหัสบริการ" }, { status: 400 });
    }

    let nextUrl: string | undefined;
    if (item.url !== undefined) {
      const safeUrl = sanitizeHttpUrl(item.url);
      if (!safeUrl) {
        return NextResponse.json(
          { error: "ลิงก์ URL ต้องขึ้นต้นด้วย http:// หรือ https://" },
          { status: 400 }
        );
      }
      nextUrl = safeUrl;
    }

    const removedCandidates: Array<string | undefined> = [];
    const updated = await updateDb((current) => ({
      ...current,
      services: current.services.map((srv) => {
        if (srv.id !== item.id) return srv;
        removedCandidates.push(srv.imageUrl);
        return {
              ...srv,
              ...item,
              title: item.title !== undefined ? item.title.trim() : srv.title,
              description:
                item.description !== undefined ? item.description.trim() : srv.description,
              url: nextUrl !== undefined ? nextUrl : srv.url,
              imageUrl:
                item.imageUrl !== undefined && item.imageUrl.trim()
                  ? sanitizeImageUrl(item.imageUrl, srv.imageUrl)
                  : srv.imageUrl,
              category:
                item.category !== undefined ? item.category.trim() : srv.category,
              status:
                item.status !== undefined && ALLOWED_STATUS.includes(item.status)
                  ? item.status
                  : ALLOWED_STATUS.includes(srv.status)
                    ? srv.status
                    : "active",
            };
      }),
    }));

    await cleanupOrphanedUploads(
      removedCandidates,
      collectReferencedUploads(updated.members, updated.services)
    );

    return NextResponse.json({
      services: [...updated.services].sort((a, b) => a.order - b.order),
    });
  } catch {
    return NextResponse.json({ error: "อัปเดตเว็บไซต์บริการไม่สำเร็จ" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ไม่พบรหัสบริการที่ต้องการลบ" }, { status: 400 });
    }

    const removedCandidates: Array<string | undefined> = [];
    const updated = await updateDb((current) => {
      for (const srv of current.services) {
        if (srv.id === id) removedCandidates.push(srv.imageUrl);
      }
      return {
        ...current,
        services: current.services.filter((srv) => srv.id !== id),
      };
    });

    await cleanupOrphanedUploads(
      removedCandidates,
      collectReferencedUploads(updated.members, updated.services)
    );

    return NextResponse.json({
      services: [...updated.services].sort((a, b) => a.order - b.order),
    });
  } catch {
    return NextResponse.json({ error: "ลบเว็บไซต์บริการไม่สำเร็จ" }, { status: 400 });
  }
}
