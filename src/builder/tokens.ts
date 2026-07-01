import type { DesignSpec } from "@/domain/design-spec";

export function designSpecToCssVars(spec: DesignSpec): Record<string, string> {
  const { palette, typography } = spec;
  return {
    "--bg": palette.bg,
    "--fg": palette.fg,
    "--primary": palette.primary,
    "--accent": palette.accent,
    "--muted": palette.muted,
    "--font-display": `"${typography.displayFont}"`,
    "--font-body": `"${typography.bodyFont}"`,
  };
}
