import { z } from "zod";
import { ServiceSchema } from "@/domain/business";

export const ContentPatchSchema = z
  .object({
    name: z.string().min(1),
    trade: z.string().min(1),
    city: z.string().min(1),
    tagline: z.string().min(1),
    about: z.string().min(1),
    services: z.array(ServiceSchema).min(1),
    phone: z.string().min(1),
    email: z.string().email(),
    address: z.string().min(1),
  })
  .partial()
  .strict();

export type ContentPatch = z.infer<typeof ContentPatchSchema>;

export const DiffEntrySchema = z.object({
  field: z.string().min(1),
  before: z.string(),
  after: z.string(),
});
export type DiffEntry = z.infer<typeof DiffEntrySchema>;

export const CmsChangeSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  instruction: z.string().min(1),
  diff: z.array(DiffEntrySchema),
  appliedAt: z.string().min(1),
});
export type CmsChange = z.infer<typeof CmsChangeSchema>;
