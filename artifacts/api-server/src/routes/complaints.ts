import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import multer from "multer";
import path from "path";
import fs from "fs";
import { db, complaintsTable, usersTable, complaintHistoryTable, systemConfigTable } from "@workspace/db";
import { requireAdmin, requireAuth, requireResident } from "../lib/auth";
import { isOverdue } from "../lib/overdue";
import { sendEmail } from "../lib/email";
import {
  CreateComplaintBody,
  CreateComplaintResponse,
  ListComplaintsQueryParams,
  ListComplaintsResponse,
  ListMyComplaintsResponse,
  GetComplaintParams,
  GetComplaintResponse,
  UpdateComplaintStatusParams,
  UpdateComplaintStatusBody,
  UpdateComplaintStatusResponse,
} from "@workspace/api-zod";

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const uploadsDir = path.resolve(workspaceRoot, "artifacts/api-server/uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

const router = Router();

async function buildComplaintWithDetails(
  complaint: { id: number; title: string; description: string; category: string; status: string; priority: string; imageUrl: string | null; residentId: number; createdAt: Date; updatedAt: Date },
  residentName: string | null,
  residentEmail: string | null,
  thresholdDays: number
) {
  const history = await db
    .select({
      id: complaintHistoryTable.id,
      complaintId: complaintHistoryTable.complaintId,
      status: complaintHistoryTable.status,
      note: complaintHistoryTable.note,
      actorId: complaintHistoryTable.actorId,
      actorName: usersTable.name,
      timestamp: complaintHistoryTable.timestamp,
    })
    .from(complaintHistoryTable)
    .leftJoin(usersTable, eq(complaintHistoryTable.actorId, usersTable.id))
    .where(eq(complaintHistoryTable.complaintId, complaint.id))
    .orderBy(complaintHistoryTable.timestamp);

  return {
    ...complaint,
    residentName,
    residentEmail,
    isOverdue: isOverdue(complaint.createdAt, complaint.status, thresholdDays),
    history,
  };
}

router.post("/complaints", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateComplaintBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { title, description, category, priority } = parsed.data;
  const [complaint] = await db
    .insert(complaintsTable)
    .values({
      title,
      description,
      category: category as any,
      priority: (priority ?? "medium") as any,
      residentId: req.user!.userId,
    })
    .returning();

  await db.insert(complaintHistoryTable).values({
    complaintId: complaint.id,
    status: "open",
    note: "Complaint submitted",
    actorId: req.user!.userId,
  });

  res.status(201).json(CreateComplaintResponse.parse(complaint));
});

router.get("/complaints/my", requireAuth, async (req, res): Promise<void> => {
  const [config] = await db.select().from(systemConfigTable).limit(1);
  const thresholdDays = config?.overdueDaysThreshold ?? 3;

  const complaints = await db
    .select()
    .from(complaintsTable)
    .where(eq(complaintsTable.residentId, req.user!.userId))
    .orderBy(desc(complaintsTable.createdAt));

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId)).limit(1);

  const result = await Promise.all(
    complaints.map((c) => buildComplaintWithDetails(c, user?.name ?? null, user?.email ?? null, thresholdDays))
  );

  res.json(ListMyComplaintsResponse.parse(result));
});

router.get("/complaints", requireAdmin, async (req, res): Promise<void> => {
  const [config] = await db.select().from(systemConfigTable).limit(1);
  const thresholdDays = config?.overdueDaysThreshold ?? 3;

  const queryParams = ListComplaintsQueryParams.safeParse(req.query);
  const filters = queryParams.success ? queryParams.data : {};

  const rows = await db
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

  let result = await Promise.all(
    rows.map((r) =>
      buildComplaintWithDetails(
        { id: r.id, title: r.title, description: r.description, category: r.category, status: r.status, priority: r.priority, imageUrl: r.imageUrl ?? null, residentId: r.residentId, createdAt: r.createdAt, updatedAt: r.updatedAt },
        r.residentName ?? null,
        r.residentEmail ?? null,
        thresholdDays
      )
    )
  );

  if (filters.category) {
    result = result.filter((c) => c.category === filters.category);
  }
  if (filters.status) {
    result = result.filter((c) => c.status === filters.status);
  }
  if (filters.priority) {
    result = result.filter((c) => c.priority === filters.priority);
  }
  if (filters.overdueOnly === "true") {
    result = result.filter((c) => c.isOverdue);
  }

  result.sort((a, b) => {
    if (a.isOverdue && !b.isOverdue) return -1;
    if (!a.isOverdue && b.isOverdue) return 1;
    return 0;
  });

  res.json(ListComplaintsResponse.parse(result));
});

router.get("/complaints/:id", requireAuth, async (req, res): Promise<void> => {
  const [config] = await db.select().from(systemConfigTable).limit(1);
  const thresholdDays = config?.overdueDaysThreshold ?? 3;

  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetComplaintParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [complaint] = await db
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
    .where(eq(complaintsTable.id, params.data.id))
    .limit(1);

  if (!complaint) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }

  if (req.user!.role === "resident" && complaint.residentId !== req.user!.userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const result = await buildComplaintWithDetails(
    { id: complaint.id, title: complaint.title, description: complaint.description, category: complaint.category, status: complaint.status, priority: complaint.priority, imageUrl: complaint.imageUrl ?? null, residentId: complaint.residentId, createdAt: complaint.createdAt, updatedAt: complaint.updatedAt },
    complaint.residentName ?? null,
    complaint.residentEmail ?? null,
    thresholdDays
  );

  res.json(GetComplaintResponse.parse(result));
});

router.patch("/complaints/:id/status", requireAdmin, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateComplaintStatusParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateComplaintStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select({
      id: complaintsTable.id,
      residentId: complaintsTable.residentId,
      status: complaintsTable.status,
      title: complaintsTable.title,
    })
    .from(complaintsTable)
    .where(eq(complaintsTable.id, params.data.id))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }

  const updateData: Record<string, any> = {};
  if (parsed.data.status) updateData.status = parsed.data.status;
  if (parsed.data.priority) updateData.priority = parsed.data.priority;

  const [updated] = await db
    .update(complaintsTable)
    .set(updateData)
    .where(eq(complaintsTable.id, params.data.id))
    .returning();

  await db.insert(complaintHistoryTable).values({
    complaintId: params.data.id,
    status: parsed.data.status ?? existing.status,
    note: parsed.data.note ?? null,
    actorId: req.user!.userId,
  });

  const [resident] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, existing.residentId))
    .limit(1);

  if (resident) {
    const newStatus = parsed.data.status ?? existing.status;
    sendEmail(
      resident.email,
      `Your complaint has been updated`,
      `<h2>Complaint Update: ${existing.title}</h2>
       <p>Status: <strong>${newStatus.replace("_", " ").toUpperCase()}</strong></p>
       ${parsed.data.note ? `<p>Note from admin: ${parsed.data.note}</p>` : ""}
       <p>Log in to view the full details.</p>`
    ).catch(() => {});
  }

  res.json(UpdateComplaintStatusResponse.parse(updated));
});

router.post("/complaints/:id/photo", requireAuth, upload.single("photo"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid complaint ID" });
    return;
  }

  const [complaint] = await db
    .select()
    .from(complaintsTable)
    .where(eq(complaintsTable.id, id))
    .limit(1);

  if (!complaint) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }

  if (req.user!.role === "resident" && complaint.residentId !== req.user!.userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  const imageUrl = `/api/uploads/${req.file.filename}`;
  const [updated] = await db
    .update(complaintsTable)
    .set({ imageUrl })
    .where(eq(complaintsTable.id, id))
    .returning();

  res.json(updated);
});

export default router;
