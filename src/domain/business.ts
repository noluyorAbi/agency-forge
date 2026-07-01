import { z } from "zod";

export const ServiceSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
});

export const BusinessContentSchema = z.object({
  name: z.string().min(1),
  trade: z.string().min(1),
  city: z.string().min(1),
  tagline: z.string().min(1),
  about: z.string().min(1),
  services: z.array(ServiceSchema).min(1),
  phone: z.string().min(1),
  email: z.string().email().optional(),
  address: z.string().min(1),
});

export const BusinessInputSchema = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  content: BusinessContentSchema,
  photos: z.array(z.string().url()),
});

export type Service = z.infer<typeof ServiceSchema>;
export type BusinessContent = z.infer<typeof BusinessContentSchema>;
export type BusinessInput = z.infer<typeof BusinessInputSchema>;
