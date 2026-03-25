import type { Response } from "express";

export function parseId(raw: string, res: Response): number | null {
  const id = parseInt(raw, 10);
  if (isNaN(id) || id <= 0) {
    res.status(400).json({ error: "Invalid ID parameter" });
    return null;
  }
  return id;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isPositiveNumber(value: unknown): boolean {
  const n = Number(value);
  return isFinite(n) && n > 0;
}

export const ALLOWED_CURRENCIES = ["USD", "GBP", "EUR"] as const;
export type AllowedCurrency = (typeof ALLOWED_CURRENCIES)[number];

export function isAllowedCurrency(value: unknown): value is AllowedCurrency {
  return typeof value === "string" && (ALLOWED_CURRENCIES as readonly string[]).includes(value);
}

export const FIELD_LIMITS = {
  name: 200,
  email: 320,
  phone: 50,
  address: 500,
  notes: 2000,
  invoiceNumber: 50,
  itemDescription: 500,
  maxItems: 100,
  maxPaymentAmount: 10_000_000,
} as const;

export function truncateOrReject(
  value: unknown,
  field: string,
  maxLen: number,
  res: Response,
): string | null {
  if (typeof value !== "string") {
    res.status(400).json({ error: `${field} must be a string` });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    res.status(400).json({ error: `${field} must be ${maxLen} characters or fewer` });
    return null;
  }
  return trimmed;
}
