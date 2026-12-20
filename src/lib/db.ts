import fs from "fs/promises";
import path from "path";
import { getHubKv } from "@/lib/cf-kv";
import { INITIAL_HUB_DATA } from "@/lib/seed-data";
import { HubDatabase, Member, PublicHubData } from "@/types/hub";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "hub-data.json");
const KV_HUB_DATA_KEY = "hub-data";

let writeQueue: Promise<void> = Promise.resolve();

function normalizeMember(member: Member): Member {
  return {
    ...member,
    group: member.group === "subcommittee" ? "subcommittee" : "committee",
  };
}

function mergeHubData(parsed: Partial<HubDatabase>): HubDatabase {
  return {
    siteConfig: {
      ...INITIAL_HUB_DATA.siteConfig,
      ...(parsed.siteConfig || {}),
      whatWeDoItems:
        parsed.siteConfig?.whatWeDoItems ??
        INITIAL_HUB_DATA.siteConfig.whatWeDoItems,
      lineBatches:
        parsed.siteConfig?.lineBatches ?? INITIAL_HUB_DATA.siteConfig.lineBatches,
    },
    members: Array.isArray(parsed.members)
      ? parsed.members.map(normalizeMember)
      : INITIAL_HUB_DATA.members.map(normalizeMember),
    services: Array.isArray(parsed.services)
      ? parsed.services
      : INITIAL_HUB_DATA.services,
    adminPassword: parsed.adminPassword || INITIAL_HUB_DATA.adminPassword,
    updatedAt: parsed.updatedAt || INITIAL_HUB_DATA.updatedAt,
  };
}

async function ensureDbFile(): Promise<HubDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<HubDatabase>;
    return mergeHubData(parsed);
  } catch {
    await fs.writeFile(
      DB_FILE,
      JSON.stringify(INITIAL_HUB_DATA, null, 2),
      "utf8"
    );
    return INITIAL_HUB_DATA;
  }
}

export async function getDb(): Promise<HubDatabase> {
  const kv = await getHubKv();
  if (kv) {
    const raw = await kv.get(KV_HUB_DATA_KEY, "text");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<HubDatabase>;
        return mergeHubData(parsed);
      } catch {
        // Fallback to re-seed if stored JSON is corrupted
      }
    }
    await kv.put(KV_HUB_DATA_KEY, JSON.stringify(INITIAL_HUB_DATA));
    return INITIAL_HUB_DATA;
  }
  return ensureDbFile();
}

export async function getPublicHubData(): Promise<PublicHubData> {
  const db = await getDb();
  const sortedMembers = [...db.members].sort((a, b) => a.order - b.order);
  const sortedServices = [...db.services].sort((a, b) => a.order - b.order);
  return {
    siteConfig: db.siteConfig,
    members: sortedMembers,
    services: sortedServices,
    updatedAt: db.updatedAt,
  };
}

async function writeDb(nextDb: HubDatabase): Promise<HubDatabase> {
  const payload: HubDatabase = {
    ...nextDb,
    updatedAt: new Date().toISOString(),
  };

  const kv = await getHubKv();
  if (kv) {
    await kv.put(KV_HUB_DATA_KEY, JSON.stringify(payload));
    return payload;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempFile = `${DB_FILE}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(payload, null, 2), "utf8");
  await fs.rename(tempFile, DB_FILE);
  return payload;
}

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function updateDb(
  updater: (current: HubDatabase) => HubDatabase | Promise<HubDatabase>
): Promise<HubDatabase> {
  return enqueueWrite(async () => {
    const current = await getDb();
    const updated = await updater(current);
    return writeDb(updated);
  });
}
