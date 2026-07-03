import { Router } from "express";
import { eq, and, ne, sql, desc } from "drizzle-orm";
import { db, complaintsTable, usersTable, complaintHistoryTable, systemConfigTable } from "@workspace/db";
import { requireAdmin } from "../lib/auth";
import { isOverdue } from "../lib/overdue";
import { GetDashboardStatsResponse } from "@workspace/api-zod";

const router = Router();

router.get("/admin/dashboard", requireAdmin, async (req, res): Promise<void> => {
  const [config] = await db.select().from(systemConfigTable).limit(1);
  const thresholdDays = config?.overdueDaysThreshold ?? 3;

  const allComplaints = await db
    .select({
      id: complaintsTable.id,
      title: complaintsTable.title,
      description: complaintsTable.description,
      category: complaintsTable.category,
      status: complaintsTable.status,
      priority: complaintsTable.priority,
      imageUrl: complaintsTable.imageUrl,
      residentId: complaintsTable.residentId,
      residentName: usersTable.name,
      residentEmail: usersTable.email,
      createdAt: complaintsTable.createdAt,
      updatedAt: complaintsTable.updatedAt,
    })
    .from(complaintsTable)
    .leftJoin(usersTable, eq(complaintsTable.residentId, usersTable.id))
    .orderBy(desc(complaintsTable.createdAt));

  const byCategoryMap = new Map<string, number>();
  let totalOpen = 0;
  let totalInProgress = 0;
  let totalResolved = 0;
  let totalOverdue = 0;

  for (const c of allComplaints) {
    if (c.status === "open") totalOpen++;
    else if (c.status === "in_progress") totalInProgress++;
    else if (c.status === "resolved") totalResolved++;

    if (isOverdue(c.createdAt, c.status, thresholdDays)) totalOverdue++;

    byCategoryMap.set(c.category, (byCategoryMap.get(c.category) ?? 0) + 1);
  }

  const byCategory = Array.from(byCategoryMap.entries()).map(([category, count]) => ({
    category,
    count,
  }));

  const recentComplaints = allComplaints.slice(0, 10).map((c) => ({
    ...c,
    isOverdue: isOverdue(c.createdAt, c.status, thresholdDays),
    history: [] as any[],
  }));

  res.json(
    GetDashboardStatsResponse.parse({
      totalOpen,
      totalInProgress,
      totalResolved,
      totalOverdue,
      byCategory,
      recentComplaints,
    })
  );
});

export default router;
