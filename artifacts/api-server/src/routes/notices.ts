import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db, noticesTable, usersTable } from "@workspace/db";
import { requireAdmin, requireAuth } from "../lib/auth";
import { sendEmail } from "../lib/email";
import {
  CreateNoticeBody,
  CreateNoticeResponse,
  ListNoticesResponse,
  DeleteNoticeParams,
} from "@workspace/api-zod";

const router = Router();

router.post("/notices", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateNoticeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { title, content, isImportant } = parsed.data;
  const [notice] = await db
    .insert(noticesTable)
    .values({
      title,
      content,
      isImportant: isImportant ?? false,
      adminId: req.user!.userId,
    })
    .returning();

  const [admin] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId)).limit(1);

  if (isImportant) {
    const residents = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.role, "resident"));

    for (const resident of residents) {
      sendEmail(
        resident.email,
        `Important Notice: ${title}`,
        `<h2>${title}</h2><p>${content}</p><p><em>Posted by ${admin?.name ?? "Admin"}</em></p>`
      ).catch(() => {});
    }
  }

  res.status(201).json(
    CreateNoticeResponse.parse({
      id: notice.id,
      title: notice.title,
      content: notice.content,
      isImportant: notice.isImportant,
      adminId: notice.adminId,
      adminName: admin?.name ?? null,
      createdAt: notice.createdAt,
    })
  );
});

router.get("/notices", requireAuth, async (req, res): Promise<void> => {
  const notices = await db
    .select({
      id: noticesTable.id,
      title: noticesTable.title,
      content: noticesTable.content,
      isImportant: noticesTable.isImportant,
      adminId: noticesTable.adminId,
      adminName: usersTable.name,
      createdAt: noticesTable.createdAt,
    })
    .from(noticesTable)
    .leftJoin(usersTable, eq(noticesTable.adminId, usersTable.id))
    .orderBy(desc(noticesTable.isImportant), desc(noticesTable.createdAt));

  res.json(ListNoticesResponse.parse(notices));
});

router.delete("/notices/:id", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteNoticeParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db
    .delete(noticesTable)
    .where(eq(noticesTable.id, params.data.id))
    .returning();
  if (!deleted) {
    res.status(404).json({ error: "Notice not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
