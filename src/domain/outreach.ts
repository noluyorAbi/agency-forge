import { z } from "zod";

export const OUTREACH_CHANNELS = ["postal", "email"] as const;
export type OutreachChannel = (typeof OUTREACH_CHANNELS)[number];

export const OUTREACH_STATUSES = ["pending_approval", "approved", "sent", "rejected"] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const OutreachDraftSchema = z.object({
  id: z.string().min(1),
  businessId: z.string().min(1),
  slug: z.string().min(1),
  channel: z.enum(OUTREACH_CHANNELS),
  contact: z.string().min(1),
  subject: z.string().min(1),
  body: z.string().min(1),
  previewUrl: z.string().url(),
  status: z.enum(OUTREACH_STATUSES),
  createdAt: z.string().min(1),
  decidedAt: z.string().min(1).nullable(),
});

export type OutreachDraft = z.infer<typeof OutreachDraftSchema>;
