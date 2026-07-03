import { db, systemConfigTable } from "@workspace/db";

let cachedThreshold: number | null = null;

export async function getOverdueDaysThreshold(): Promise<number> {
  if (cachedThreshold !== null) return cachedThreshold;
  const [config] = await db.select().from(systemConfigTable).limit(1);
  cachedThreshold = config?.overdueDaysThreshold ?? 3;
  return cachedThreshold;
}

export function isOverdue(createdAt: Date, status: string, thresholdDays: number): boolean {
  if (status === "resolved") return false;
  const now = Date.now();
  const created = new Date(createdAt).getTime();
  const diffDays = (now - created) / (1000 * 60 * 60 * 24);
  return diffDays > thresholdDays;
}
