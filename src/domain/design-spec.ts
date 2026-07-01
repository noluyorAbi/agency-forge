import { z } from "zod";

export const SECTION_TYPES = ["hero", "services", "contact"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

const HexColor = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "must be a hex color");

export const PaletteSchema = z.object({
  bg: HexColor,
  fg: HexColor,
  primary: HexColor,
  accent: HexColor,
  muted: HexColor,
});

export const TypographySchema = z.object({
  displayFont: z.string().min(1),
  bodyFont: z.string().min(1),
});

export const DesignSpecSchema = z.object({
  businessSlug: z.string().min(1),
  palette: PaletteSchema,
  typography: TypographySchema,
  sections: z.array(z.enum(SECTION_TYPES)).min(1),
  tone: z.string().min(1),
});

export type Palette = z.infer<typeof PaletteSchema>;
export type Typography = z.infer<typeof TypographySchema>;
export type DesignSpec = z.infer<typeof DesignSpecSchema>;
