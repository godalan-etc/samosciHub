import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { updateDb } from "@/lib/db";
import {
  cleanupOrphanedUploads,
  collectReferencedUploads,
  sameOriginErrorResponse,
  verifySameOrigin,
} from "@/lib/request-security";
import { sanitizeImageUrl, sanitizeSocialContact } from "@/lib/url-safety";
import { Member, MemberGroup } from "@/types/hub";

export const dynamic = "force-dynamic";

function normalizeGroup(value: unknown): MemberGroup {
  return value === "subcommittee" ? "subcommittee" : "committee";
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return sameOriginErrorResponse();
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<Member>;
    if (!body.name?.trim() || !body.role?.trim()) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อ-สกุล และตำแหน่ง" },
        { status: 400 }
      );
    }

    let createdMember: Member | null = null;
    const updated = await updateDb((current) => {
      const nextOrder =
        current.members.length > 0
          ? Math.max(...current.members.map((m) => m.order)) + 1
          : 1;

      createdMember = {
        id: `mem-${Date.now()}`,
        name: body.name!.trim(),
        nickname: body.nickname?.trim() || "",
        role: body.role!.trim(),
        group: normalizeGroup(body.group),
        department: body.department?.trim() || "ฝ่ายบริหาร",
        yearAndMajor: body.yearAndMajor?.trim() || "คณะวิทยาศาสตร์ ม.อ.",
        bio: body.bio?.trim() || "",
        quote: body.quote?.trim() || "",
        imageUrl: sanitizeImageUrl(body.imageUrl, "/assets/members/member-1.svg"),
        order: typeof body.order === "number" ? body.order : nextOrder,
        contacts: {
          instagram: sanitizeSocialContact(body.contacts?.instagram),
          facebook: sanitizeSocialContact(body.contacts?.facebook),
          line: body.contacts?.line?.trim() || "",
          email: body.contacts?.email?.trim() || "",
        },
      };

      return {
        ...current,
        members: [...current.members, createdMember],
      };
    });

    return NextResponse.json({
      member: createdMember,
      members: [...updated.members].sort((a, b) => a.order - b.order),
    });
  } catch {
    return NextResponse.json({ error: "เพิ่มข้อมูลกรรมการไม่สำเร็จ" }, { status: 400 });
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
      | { members: Member[] }
      | Partial<Member>;

    if ("members" in body && Array.isArray(body.members)) {
      const baseStamp = Date.now();
      const sanitizedMembers: Member[] = [];
      for (let i = 0; i < body.members.length; i += 1) {
        const m = body.members[i];
        const cleanName = String(m?.name ?? "").trim();
        const cleanRole = String(m?.role ?? "").trim();
        if (!cleanName || !cleanRole) {
          return NextResponse.json(
            {
              error: `ข้อมูลสมาชิกลำดับที่ ${i + 1} ไม่ครบถ้วน (ต้องระบุชื่อ-นามสกุลและตำแหน่ง)`,
            },
            { status: 400 }
          );
        }
        sanitizedMembers.push({
          ...m,
          id: String(m?.id ?? "").trim() || `mem-${baseStamp}-${i + 1}`,
          name: cleanName,
          nickname: String(m?.nickname ?? "").trim(),
          role: cleanRole,
          group: normalizeGroup(m?.group),
          department: String(m?.department ?? "").trim() || "ฝ่ายบริหาร",
          yearAndMajor:
            String(m?.yearAndMajor ?? "").trim() || "คณะวิทยาศาสตร์ ม.อ.",
          bio: String(m?.bio ?? "").trim(),
          quote: String(m?.quote ?? "").trim(),
          imageUrl: sanitizeImageUrl(
            m?.imageUrl,
            "/assets/members/member-1.svg"
          ),
          order: typeof m?.order === "number" ? m.order : i + 1,
          contacts: {
            instagram: sanitizeSocialContact(m?.contacts?.instagram),
            facebook: sanitizeSocialContact(m?.contacts?.facebook),
            line: String(m?.contacts?.line ?? "").trim(),
            email: String(m?.contacts?.email ?? "").trim(),
          },
        });
      }

      const removedCandidates: Array<string | undefined> = [];
      const updated = await updateDb((current) => {
        for (const mem of current.members) {
          removedCandidates.push(mem.imageUrl);
        }
        return {
          ...current,
          members: sanitizedMembers,
        };
      });
      await cleanupOrphanedUploads(
        removedCandidates,
        collectReferencedUploads(updated.members, updated.services)
      );
      return NextResponse.json({
        members: [...updated.members].sort((a, b) => a.order - b.order),
      });
    }

    const item = body as Partial<Member>;
    if (!item.id) {
      return NextResponse.json({ error: "ไม่พบรหัสกรรมการ" }, { status: 400 });
    }

    const removedCandidates: Array<string | undefined> = [];
    const updated = await updateDb((current) => ({
      ...current,
      members: current.members.map((mem) => {
        if (mem.id !== item.id) return mem;
        removedCandidates.push(mem.imageUrl);
        return {
              ...mem,
              ...item,
              name: item.name !== undefined ? item.name.trim() : mem.name,
              nickname:
                item.nickname !== undefined ? item.nickname.trim() : mem.nickname,
              role: item.role !== undefined ? item.role.trim() : mem.role,
              group:
                item.group !== undefined
                  ? normalizeGroup(item.group)
                  : normalizeGroup(mem.group),
              department:
                item.department !== undefined ? item.department.trim() : mem.department,
              yearAndMajor:
                item.yearAndMajor !== undefined
                  ? item.yearAndMajor.trim()
                  : mem.yearAndMajor,
              bio: item.bio !== undefined ? item.bio.trim() : mem.bio,
              quote: item.quote !== undefined ? item.quote.trim() : mem.quote,
              imageUrl:
                item.imageUrl !== undefined && item.imageUrl.trim()
                  ? sanitizeImageUrl(item.imageUrl, mem.imageUrl)
                  : mem.imageUrl,
              contacts: item.contacts
                ? {
                    ...mem.contacts,
                    ...item.contacts,
                    instagram:
                      item.contacts.instagram !== undefined
                        ? sanitizeSocialContact(item.contacts.instagram)
                        : mem.contacts.instagram,
                    facebook:
                      item.contacts.facebook !== undefined
                        ? sanitizeSocialContact(item.contacts.facebook)
                        : mem.contacts.facebook,
                    line:
                      item.contacts.line !== undefined
                        ? item.contacts.line.trim()
                        : mem.contacts.line,
                    email:
                      item.contacts.email !== undefined
                        ? item.contacts.email.trim()
                        : mem.contacts.email,
                  }
                : mem.contacts,
            };
      }),
    }));

    await cleanupOrphanedUploads(
      removedCandidates,
      collectReferencedUploads(updated.members, updated.services)
    );

    return NextResponse.json({
      members: [...updated.members].sort((a, b) => a.order - b.order),
    });
  } catch {
    return NextResponse.json({ error: "อัปเดตข้อมูลกรรมการไม่สำเร็จ" }, { status: 400 });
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
      return NextResponse.json({ error: "ไม่พบรหัสกรรมการที่ต้องการลบ" }, { status: 400 });
    }

    const removedCandidates: Array<string | undefined> = [];
    const updated = await updateDb((current) => {
      for (const mem of current.members) {
        if (mem.id === id) removedCandidates.push(mem.imageUrl);
      }
      return {
        ...current,
        members: current.members.filter((mem) => mem.id !== id),
      };
    });

    await cleanupOrphanedUploads(
      removedCandidates,
      collectReferencedUploads(updated.members, updated.services)
    );

    return NextResponse.json({
      members: [...updated.members].sort((a, b) => a.order - b.order),
    });
  } catch {
    return NextResponse.json({ error: "ลบข้อมูลกรรมการไม่สำเร็จ" }, { status: 400 });
  }
}
