import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { complaintsTable } from "./complaints";
import { usersTable } from "./users";

export const complaintHistoryTable = pgTable("complaint_history", {
  id: serial("id").primaryKey(),
  complaintId: integer("complaint_id")
    .notNull()
    .references(() => complaintsTable.id),
  status: text("status").notNull(),
  note: text("note"),
  actorId: integer("actor_id")
    .notNull()
    .references(() => usersTable.id),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export const insertComplaintHistorySchema = createInsertSchema(complaintHistoryTable).omit({
  id: true,
  timestamp: true,
});
export type InsertComplaintHistory = z.infer<typeof insertComplaintHistorySchema>;
export type ComplaintHistory = typeof complaintHistoryTable.$inferSelect;
