import { Router, type IRouter } from "express";
import { db, clientsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { parseId, isValidEmail, FIELD_LIMITS } from "../lib/validate.js";

const router: IRouter = Router();

router.get("/clients", async (req, res) => {
  try {
    const clients = await db.select().from(clientsTable).orderBy(clientsTable.createdAt);
    res.json(clients);
  } catch (err) {
    req.log.error({ err }, "Failed to list clients");
    res.status(500).json({ error: "Failed to list clients" });
  }
});

router.post("/clients", async (req, res) => {
  try {
    const { name, email, phone, address, notes } = req.body;
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ error: "Name is required" });
    }
    if (name.trim().length > FIELD_LIMITS.name) {
      return res.status(400).json({ error: `Name must be ${FIELD_LIMITS.name} characters or fewer` });
    }
    if (!email || typeof email !== "string" || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: "A valid email address is required" });
    }
    if (email.trim().length > FIELD_LIMITS.email) {
      return res.status(400).json({ error: `Email must be ${FIELD_LIMITS.email} characters or fewer` });
    }
    if (phone && typeof phone === "string" && phone.trim().length > FIELD_LIMITS.phone) {
      return res.status(400).json({ error: `Phone must be ${FIELD_LIMITS.phone} characters or fewer` });
    }
    if (address && typeof address === "string" && address.trim().length > FIELD_LIMITS.address) {
      return res.status(400).json({ error: `Address must be ${FIELD_LIMITS.address} characters or fewer` });
    }
    if (notes && typeof notes === "string" && notes.trim().length > FIELD_LIMITS.notes) {
      return res.status(400).json({ error: `Notes must be ${FIELD_LIMITS.notes} characters or fewer` });
    }
    const [client] = await db
      .insert(clientsTable)
      .values({
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim() || null,
        address: address?.trim() || null,
        notes: notes?.trim() || null,
      })
      .returning();
    res.status(201).json(client);
  } catch (err) {
    req.log.error({ err }, "Failed to create client");
    res.status(500).json({ error: "Failed to create client" });
  }
});

router.get("/clients/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client);
  } catch (err) {
    req.log.error({ err }, "Failed to get client");
    res.status(500).json({ error: "Failed to get client" });
  }
});

router.put("/clients/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const { name, email, phone, address, notes } = req.body;
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ error: "Name is required" });
    }
    if (name.trim().length > FIELD_LIMITS.name) {
      return res.status(400).json({ error: `Name must be ${FIELD_LIMITS.name} characters or fewer` });
    }
    if (!email || typeof email !== "string" || !isValidEmail(email.trim())) {
      return res.status(400).json({ error: "A valid email address is required" });
    }
    if (email.trim().length > FIELD_LIMITS.email) {
      return res.status(400).json({ error: `Email must be ${FIELD_LIMITS.email} characters or fewer` });
    }
    if (phone && typeof phone === "string" && phone.trim().length > FIELD_LIMITS.phone) {
      return res.status(400).json({ error: `Phone must be ${FIELD_LIMITS.phone} characters or fewer` });
    }
    if (address && typeof address === "string" && address.trim().length > FIELD_LIMITS.address) {
      return res.status(400).json({ error: `Address must be ${FIELD_LIMITS.address} characters or fewer` });
    }
    if (notes && typeof notes === "string" && notes.trim().length > FIELD_LIMITS.notes) {
      return res.status(400).json({ error: `Notes must be ${FIELD_LIMITS.notes} characters or fewer` });
    }
    const [client] = await db
      .update(clientsTable)
      .set({
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim() || null,
        address: address?.trim() || null,
        notes: notes?.trim() || null,
      })
      .where(eq(clientsTable.id, id))
      .returning();
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client);
  } catch (err) {
    req.log.error({ err }, "Failed to update client");
    res.status(500).json({ error: "Failed to update client" });
  }
});

router.delete("/clients/:id", async (req, res) => {
  try {
    const id = parseId(req.params.id, res);
    if (id === null) return;
    const [client] = await db.delete(clientsTable).where(eq(clientsTable.id, id)).returning();
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete client");
    res.status(500).json({ error: "Failed to delete client" });
  }
});

export default router;
