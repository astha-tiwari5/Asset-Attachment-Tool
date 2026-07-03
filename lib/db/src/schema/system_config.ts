import { pgTable, serial, integer } from "drizzle-orm/pg-core";

export const systemConfigTable = pgTable("system_config", {
  id: serial("id").primaryKey(),
  overdueDaysThreshold: integer("overdue_days_threshold").notNull().default(3),
});

export type SystemConfig = typeof systemConfigTable.$inferSelect;
