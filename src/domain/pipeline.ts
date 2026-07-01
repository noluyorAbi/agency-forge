import { z } from "zod";

export const BUSINESS_STATUSES = [
  "discovered",
  "previewed",
  "contacted",
  "consented",
  "published",
  "managed",
  "declined",
  "suppressed",
] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const ACTIONS = ["preview", "contact", "consent", "publish", "decline", "suppress", "reactivate"] as const;
export type Action = (typeof ACTIONS)[number];

export const ConsentSchema = z.object({
  method: z.string().min(1),
  grantedAt: z.string().min(1),
});

export const HistoryEntrySchema = z.object({
  action: z.enum(ACTIONS),
  at: z.string().min(1),
});

export const BusinessRecordSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  status: z.enum(BUSINESS_STATUSES),
  consent: ConsentSchema.nullable(),
  history: z.array(HistoryEntrySchema),
});

export type Consent = z.infer<typeof ConsentSchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;
export type BusinessRecord = z.infer<typeof BusinessRecordSchema>;
