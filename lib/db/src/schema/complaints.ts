import { pgTable, text, serial, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const complaintCategoryEnum = pgEnum("complaint_category", [
  "plumbing",
  "electrical",
  "security",
  "cleanliness",
  "others",
]);

export const complaintStatusEnum = pgEnum("complaint_status", [
  "open",
  "in_progress",
  "resolved",
]);

export const complaintPriorityEnum = pgEnum("complaint_priority", [
  "low",
  "medium",
  "high",
]);

export const complaintsTable = pgTable("complaints", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: complaintCategoryEnum("category").notNull(),
  status: complaintStatusEnum("status").notNull().default("open"),
  priority: complaintPriorityEnum("priority").notNull().default("medium"),
  imageUrl: text("image_url"),
  residentId: integer("resident_id")
    .notNull()
    .references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertComplaintSchema = createInsertSchema(complaintsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertComplaint = z.infer<typeof insertComplaintSchema>;
export type Complaint = typeof complaintsTable.$inferSelect;
