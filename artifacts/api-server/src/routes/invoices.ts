import { Router, type IRouter } from "express";
import { db, invoicesTable, clientsTable, paymentsTable, remindersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { parseId, isPositiveNumber, isAllowedCurrency, FIELD_LIMITS, ALLOWED_CURRENCIES } from "../lib/validate.js";

const router: IRouter = Router();

type InvoiceItem = { description: string; price: number };

function isValidItemsArray(items: unknown): items is InvoiceItem[] {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.every(
    (item) =>
      item !== null &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>).description === "string" &&
      ((item as Record<string, unknown>).description as string).trim().length > 0 &&
      isPositiveNumber((item as Record<string, unknown>).price),
  );
}

type EffectiveStatus = "draft" | "pending" | "due_soon" | "overdue" | "paid";
type UrgencyLevel = "low" | "medium" | "high" | "critical";

function computeEffectiveStatus(dbStatus: string, dueDate: string, amountDue: number): EffectiveStatus {
  if (dbStatus === "paid" || amountDue === 0) return "paid";
  if (dbStatus === "draft") return "draft";

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "overdue";
  if (diffDays <= 3) return "due_soon";
  return "pending";
}

function computeUrgencyLevel(status: EffectiveStatus, dueDate: string): UrgencyLevel {
  if (status === "paid" || status === "draft" || status === "pending") return "low";
  if (status === "due_soon") return "medium";

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const overdueDays = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));

  return overdueDays < 5 ? "high" : "critical";
}

function generateReminderMessage(
  status: EffectiveStatus,
  clientName: string,
  invoiceNumber: string,
  total: number,
  currency: string,
  dueDate: string,
): string {
  const symbols: Record<string, string> = { USD: "$", GBP: "£", EUR: "€" };
  const symbol = symbols[currency] ?? "$";
  const formatted = `${symbol}${total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const formattedDate = new Date(dueDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const overdueDays = Math.abs(diffDays);

  if (status === "due_soon") {
    return diffDays === 0
      ? `Hi ${clientName}, invoice ${invoiceNumber} for ${formatted} is due TODAY. Please process payment immediately to avoid late status.`
      : `Hi ${clientName}, this is a reminder that invoice ${invoiceNumber} for ${formatted} is due in ${diffDays} day(s) on ${formattedDate}. Please arrange payment at your earliest convenience.`;
  }

  if (status === "overdue") {
    return `Hi ${clientName}, invoice ${invoiceNumber} for ${formatted} was due on ${formattedDate} and is now ${overdueDays} day(s) overdue. Immediate payment is required to resolve this outstanding balance. Please contact us if you have any questions.`;
  }

  return `Hi ${clientName}, this is a friendly reminder that invoice ${invoiceNumber} for ${formatted} is due on ${formattedDate}. Please ensure payment is arranged before the due date.`;
}

async function buildInvoiceResponse(invoice: typeof invoicesTable.$inferSelect) {
  const [client] = await db.select({ name: clientsTable.name }).from(clientsTable).where(eq(clientsTable.id, invoice.clientId));
  const payments = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceId, invoice.id)).orderBy(paymentsTable.createdAt);
  const reminders = await db.select().from(remindersTable).where(eq(remindersTable.invoiceId, invoice.id)).orderBy(desc(remindersTable.sentAt));

  const items = (invoice.items as InvoiceItem[]) || [];
  const total = items.reduce((sum, item) => sum + item.price, 0);
  const amountPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
  const amountDue = Math.max(0, total - amountPaid);

  const effectiveStatus = computeEffectiveStatus(invoice.status, invoice.dueDate, amountDue);
  const urgencyLevel = computeUrgencyLevel(effectiveStatus, invoice.dueDate);

  const paymentsMapped = payments.map((p) => ({
    id: p.id,
    invoiceId: p.invoiceId,
    amount: parseFloat(p.amount),
    paymentDate: p.paymentDate,
    notes: p.notes,
    createdAt: p.createdAt.toISOString(),
    invoiceNumber: null as string | null,
    currency: invoice.currency,
    clientName: null as string | null,
  }));

  const remindersMapped = reminders.map((r) => ({
    id: r.id,
    invoiceId: r.invoiceId,
    message: r.message,
    invoiceStatus: r.invoiceStatus,
    sentAt: r.sentAt.toISOString(),
  }));

  return {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clientId: invoice.clientId,
    clientName: client?.name ?? null,
    status: effectiveStatus,
    urgencyLevel,
    currency: invoice.currency,
    items,
    notes: invoice.notes,
    dueDate: invoice.dueDate,
    total,
    amountPaid,
    amountDue,
    payments: paymentsMapped,
    reminders: remindersMapped,
    createdAt: invoice.createdAt.toISOString(),
  };
}

router.get("/invoices/dashboard", async (req, res) => {
  try {
    const invoices = await db.select().from(invoicesTable).orderBy(desc(invoicesTable.createdAt));
    const payments = await db.select().from(paymentsTable);

    const paymentsByInvoice = payments.reduce(
      (acc, p) => {
        if (!acc[p.invoiceId]) acc[p.invoiceId] = 0;
        acc[p.invoiceId] += parseFloat(p.amount);
        return acc;
      },
      {} as Record<number, number>,
    );

    let totalPaid = 0;
    let totalOverdue = 0;
    let totalDue = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;
    let draftCount = 0;
    let pendingCount = 0;

    for (const inv of invoices) {
      const items = (inv.items as InvoiceItem[]) || [];
      const total = items.reduce((sum, item) => sum + item.price, 0);
      const paid = paymentsByInvoice[inv.id] || 0;
      const due = Math.max(0, total - paid);
      const amountDue = due;
      const effectiveStatus = computeEffectiveStatus(inv.status, inv.dueDate, amountDue);

      if (effectiveStatus === "paid") totalPaid += total;
      if (effectiveStatus === "overdue") { totalOverdue += due; overdueCount++; }
      if (effectiveStatus === "due_soon") dueSoonCount++;
      if (effectiveStatus === "draft") draftCount++;
      if (effectiveStatus === "pending") pendingCount++;
      if (effectiveStatus !== "paid") totalDue += due;
    }

    const recentInvoices = invoices.slice(0, 5);
    const recentResult = await Promise.all(recentInvoices.map(buildInvoiceResponse));

    res.json({
      totalInvoices: invoices.length,
      totalPaid,
      totalOverdue,
      totalDue,
      overdueCount,
      dueSoonCount,
      draftCount,
      pendingCount,
      sentCount: pendingCount,
      recentInvoices: recentResult,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard stats");
    res.status(500).json({ error: "Failed to get dashboard stats" });
  }
});

router.get("/invoices", async (req, res) => {
  try {
    const invoices = await db.select().from(invoicesTable).orderBy(desc(invoicesTable.createdAt));
    const result = await Promise.all(invoices.map(buildInvoiceResponse));
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to list invoices");
    res.status(500).json({ error: "Failed to list invoices" });
  }
});

router.post("/invoices", async (req, res) => {
  try {
    const { clientId, invoiceNumber, currency, items, notes, dueDate } = req.body;

    if (!clientId || typeof clientId !== "number" || !Number.isInteger(clientId) || clientId <= 0) {
      return res.status(400).json({ error: "clientId must be a positive integer" });
    }
    if (!invoiceNumber || typeof invoiceNumber !== "string" || invoiceNumber.trim().length === 0) {
      return res.status(400).json({ error: "invoiceNumber is required" });
    }
    if (invoiceNumber.trim().length > FIELD_LIMITS.invoiceNumber) {
      return res.status(400).json({ error: `invoiceNumber must be ${FIELD_LIMITS.invoiceNumber} characters or fewer` });
    }
    if (!isAllowedCurrency(currency)) {
      return res.status(400).json({ error: `currency must be one of: ${ALLOWED_CURRENCIES.join(", ")}` });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "items must be a non-empty array" });
    }
    if (items.length > FIELD_LIMITS.maxItems) {
      return res.status(400).json({ error: `items cannot exceed ${FIELD_LIMITS.maxItems} entries` });
    }
    if (!isValidItemsArray(items)) {
      return res.status(400).json({ error: "each item must have a description (non-empty string) and a positive price" });
    }
    for (const item of items as InvoiceItem[]) {
      if (item.description.trim().length > FIELD_LIMITS.itemDescription) {
        return res.status(400).json({ error: `item description must be ${FIELD_LIMITS.itemDescription} characters or fewer` });
      }
    }
    if (!dueDate || typeof dueDate !== "string" || isNaN(Date.parse(dueDate))) {
      return res.status(400).json({ error: "dueDate must be a valid date string" });
    }
    if (notes !== undefined && notes !== null && typeof notes === "string" && notes.trim().length > FIELD_LIMITS.notes) {
      return res.status(400).json({ error: `notes must be ${FIELD_LIMITS.notes} characters or fewer` });
    }

    const sanitizedItems = (items as InvoiceItem[]).map((item) => ({
      description: item.description.trim(),
      price: item.price,
    }));

    const [invoice] = await db
      .insert(invoicesTable)
      .values({
        clientId,
        invoiceNumber: invoiceNumber.trim(),
        currency,
        items: sanitizedItems,
        notes: notes?.trim() || null,
        dueDate,
        status: "draft",
      })
      .returning();

    const result = await buildInvoiceResponse(invoice);
    res.status(201).json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to create invoice");
    res.status(500).json({ error: "Failed to create invoice" });
  }
});

router.get("/invoices/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });
    const result = await buildInvoiceResponse(invoice);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get invoice");
    res.status(500).json({ error: "Failed to get invoice" });
  }
});

router.delete("/invoices/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const [invoice] = await db.delete(invoicesTable).where(eq(invoicesTable.id, id)).returning();
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete invoice");
    res.status(500).json({ error: "Failed to delete invoice" });
  }
});

router.post("/invoices/:id/mark-sent", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const [invoice] = await db
      .update(invoicesTable)
      .set({ status: "sent" })
      .where(eq(invoicesTable.id, id))
      .returning();
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });
    const result = await buildInvoiceResponse(invoice);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to mark invoice as sent");
    res.status(500).json({ error: "Failed to mark invoice as sent" });
  }
});

router.post("/invoices/:id/remind", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;

    const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });

    const [client] = await db.select({ name: clientsTable.name }).from(clientsTable).where(eq(clientsTable.id, invoice.clientId));
    const payments = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceId, id));

    const items = (invoice.items as InvoiceItem[]) || [];
    const total = items.reduce((sum, item) => sum + item.price, 0);
    const amountPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    const amountDue = Math.max(0, total - amountPaid);
    const effectiveStatus = computeEffectiveStatus(invoice.status, invoice.dueDate, amountDue);

    if (effectiveStatus === "paid") {
      return res.status(400).json({ error: "Cannot send reminder for a paid invoice" });
    }
    if (effectiveStatus === "draft") {
      return res.status(400).json({ error: "Cannot send reminder for a draft invoice — mark it as sent first" });
    }

    const clientName = client?.name ?? "Valued Client";
    const message = generateReminderMessage(effectiveStatus, clientName, invoice.invoiceNumber, total, invoice.currency, invoice.dueDate);

    const [reminder] = await db
      .insert(remindersTable)
      .values({
        invoiceId: id,
        message,
        invoiceStatus: effectiveStatus,
      })
      .returning();

    req.log.info(
      { invoiceId: id, invoiceNumber: invoice.invoiceNumber, clientName, status: effectiveStatus },
      `[NUDGE EMAIL SIMULATED] To: ${client?.name} — ${message}`,
    );

    res.status(201).json({
      id: reminder.id,
      invoiceId: reminder.invoiceId,
      message: reminder.message,
      invoiceStatus: reminder.invoiceStatus,
      sentAt: reminder.sentAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to send reminder");
    res.status(500).json({ error: "Failed to send reminder" });
  }
});

router.post("/invoices/:id/payments", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;

    const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!invoice) return res.status(404).json({ error: "Invoice not found" });

    const { amount, paymentDate, notes } = req.body;
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: "amount must be a positive number" });
    }
    if (!paymentDate || typeof paymentDate !== "string" || isNaN(Date.parse(paymentDate))) {
      return res.status(400).json({ error: "paymentDate must be a valid date string" });
    }

    const [payment] = await db
      .insert(paymentsTable)
      .values({
        invoiceId: id,
        amount: String(parseFloat(amount)),
        paymentDate,
        notes: notes?.trim() || null,
      })
      .returning();

    const items = (invoice.items as InvoiceItem[]) || [];
    const total = items.reduce((sum, item) => sum + item.price, 0);

    const allPayments = await db.select().from(paymentsTable).where(eq(paymentsTable.invoiceId, id));
    const amountPaid = allPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);

    if (amountPaid >= total) {
      await db.update(invoicesTable).set({ status: "paid" }).where(eq(invoicesTable.id, id));
    }

    res.status(201).json({
      id: payment.id,
      invoiceId: payment.invoiceId,
      amount: parseFloat(payment.amount),
      paymentDate: payment.paymentDate,
      notes: payment.notes,
      createdAt: payment.createdAt.toISOString(),
      invoiceNumber: null,
      currency: invoice.currency,
      clientName: null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to record payment");
    res.status(500).json({ error: "Failed to record payment" });
  }
});

export default router;
