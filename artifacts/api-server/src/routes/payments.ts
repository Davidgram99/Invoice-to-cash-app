import { Router, type IRouter } from "express";
import { db, paymentsTable, invoicesTable, clientsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { parseId } from "../lib/validate.js";

const router: IRouter = Router();

router.get("/payments", async (req, res) => {
  try {
    const payments = await db
      .select({
        id: paymentsTable.id,
        invoiceId: paymentsTable.invoiceId,
        amount: paymentsTable.amount,
        paymentDate: paymentsTable.paymentDate,
        notes: paymentsTable.notes,
        createdAt: paymentsTable.createdAt,
        invoiceNumber: invoicesTable.invoiceNumber,
        currency: invoicesTable.currency,
        clientName: clientsTable.name,
      })
      .from(paymentsTable)
      .leftJoin(invoicesTable, eq(paymentsTable.invoiceId, invoicesTable.id))
      .leftJoin(clientsTable, eq(invoicesTable.clientId, clientsTable.id))
      .orderBy(desc(paymentsTable.createdAt));

    const result = payments.map((p) => ({
      id: p.id,
      invoiceId: p.invoiceId,
      amount: parseFloat(p.amount),
      paymentDate: p.paymentDate,
      notes: p.notes,
      createdAt: p.createdAt.toISOString(),
      invoiceNumber: p.invoiceNumber ?? null,
      currency: p.currency ?? "USD",
      clientName: p.clientName ?? null,
    }));

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to list payments");
    res.status(500).json({ error: "Failed to list payments" });
  }
});

router.delete("/payments/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const [payment] = await db.delete(paymentsTable).where(eq(paymentsTable.id, id)).returning();
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete payment");
    res.status(500).json({ error: "Failed to delete payment" });
  }
});

export default router;
