import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { invoicesTable } from "./invoices";

export const remindersTable = pgTable("reminders", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoicesTable.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  invoiceStatus: text("invoice_status").notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

export type Reminder = typeof remindersTable.$inferSelect;
