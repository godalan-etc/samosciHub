import { sanitizeImageUrl, sanitizeSocialContact } from "@/lib/url-safety";
import { Member, MemberGroup } from "@/types/hub";

export const MEMBER_CSV_HEADERS = [
  "name",
  "nickname",
  "role",
  "group",
  "department",
  "yearAndMajor",
  "bio",
  "quote",
  "line",
  "instagram",
  "facebook",
  "email",
  "imageUrl",
] as const;

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && next === "\n") {
        i += 1;
      }
      currentRow.push(currentField);
      currentField = "";
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim() !== "")) {
    rows.push(currentRow);
  }

  return rows;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildMemberCsvTemplate(): string {
  const sampleRows: string[][] = [
    [
      "ตัวอย่าง ชื่อ-นามสกุล (กรรมการ)",
      "ชื่อเล่น",
      "นายกสโมสรนักศึกษา",
      "committee",
      "ฝ่ายบริหาร",
      "ชั้นปีที่ 3 · วิทยาการคอมพิวเตอร์",
      "กำกับดูแลภาพรวมการดำเนินงานของสโมสรนักศึกษา",
      "ลงมือทำเพื่อชาววิทยาศาสตร์ ม.อ.",
      "line_id_sample",
      "https://instagram.com/sample",
      "",
      "sample@psu.ac.th",
      "/assets/members/member-1.svg",
    ],
    [
      "ตัวอย่าง ชื่อ-นามสกุล (อนุกรรมการ)",
      "ชื่อเล่น",
      "อนุกรรมการฝ่ายวิชาการ",
      "subcommittee",
      "ฝ่ายวิชาการ",
      "ชั้นปีที่ 2 · คณิตศาสตร์ประยุกต์",
      "ช่วยประสานงานคลังสรุปและติวก่อนสอบ",
      "",
      "sub_line_sample",
      "",
      "",
      "",
      "/assets/members/member-9.svg",
    ],
  ];

  const lines = [
    MEMBER_CSV_HEADERS.join(","),
    ...sampleRows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  return `\uFEFF${lines.join("\r\n")}`;
}

export function exportMembersToCsv(members: Member[]): string {
  const sorted = [...members].sort((a, b) => a.order - b.order);
  const rows = sorted.map((m) => [
    m.name || "",
    m.nickname || "",
    m.role || "",
    m.group === "subcommittee" ? "subcommittee" : "committee",
    m.department || "",
    m.yearAndMajor || "",
    m.bio || "",
    m.quote || "",
    m.contacts?.line || "",
    m.contacts?.instagram || "",
    m.contacts?.facebook || "",
    m.contacts?.email || "",
    m.imageUrl || "",
  ]);

  const lines = [
    MEMBER_CSV_HEADERS.join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  return `\uFEFF${lines.join("\r\n")}`;
}

function normalizeCsvGroup(raw: string): MemberGroup {
  const val = raw.trim().toLowerCase();
  if (val === "subcommittee" || val.includes("อนุกรรมการ") || val === "sub") {
    return "subcommittee";
  }
  return "committee";
}

export interface ParsedMembersCsvResult {
  rows: Omit<Member, "id" | "order">[];
  errors: string[];
}

export function parseMembersFromCsv(csvText: string): ParsedMembersCsvResult {
  const grid = parseCsv(csvText);
  if (grid.length < 2) {
    return {
      rows: [],
      errors: ["ไม่พบแถวข้อมูลในไฟล์ CSV (ต้องมีแถวหัวตารางและข้อมูลอย่างน้อย 1 แถว)"],
    };
  }

  const rawHeaders = grid[0].map((h) => h.trim().toLowerCase());
  const colIndex = new Map<string, number>();
  rawHeaders.forEach((header, idx) => {
    colIndex.set(header, idx);
  });

  if (!colIndex.has("name") || !colIndex.has("role")) {
    return {
      rows: [],
      errors: ["ไม่พบคอลัมน์ 'name' หรือ 'role' ในแถวหัวตาราง กรุณาใช้ไฟล์แม่แบบ CSV ของระบบ"],
    };
  }

  const getCell = (row: string[], key: string): string => {
    const idx = colIndex.get(key.toLowerCase());
    if (idx === undefined || idx >= row.length) return "";
    return row[idx].trim();
  };

  const rows: Omit<Member, "id" | "order">[] = [];
  const errors: string[] = [];

  for (let r = 1; r < grid.length; r += 1) {
    const rawRow = grid[r];
    const rowNumber = r + 1;
    const name = getCell(rawRow, "name");
    const role = getCell(rawRow, "role");

    if (!name || !role) {
      errors.push(`แถวที่ ${rowNumber}: ขาดชื่อ-สกุล (name) หรือตำแหน่ง (role)`);
      continue;
    }

    const group = normalizeCsvGroup(getCell(rawRow, "group"));
    const fallbackImg =
      group === "subcommittee"
        ? "/assets/members/member-9.svg"
        : "/assets/members/member-1.svg";

    rows.push({
      name,
      nickname: getCell(rawRow, "nickname"),
      role,
      group,
      department: getCell(rawRow, "department") || "ฝ่ายบริหาร",
      yearAndMajor: getCell(rawRow, "yearAndMajor") || "คณะวิทยาศาสตร์ ม.อ.",
      bio: getCell(rawRow, "bio"),
      quote: getCell(rawRow, "quote"),
      imageUrl: sanitizeImageUrl(getCell(rawRow, "imageUrl"), fallbackImg),
      contacts: {
        line: getCell(rawRow, "line"),
        instagram: sanitizeSocialContact(getCell(rawRow, "instagram")),
        facebook: sanitizeSocialContact(getCell(rawRow, "facebook")),
        email: getCell(rawRow, "email"),
      },
    });
  }

  return { rows, errors };
}
