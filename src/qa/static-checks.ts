import type { PageModel } from "@/builder/page-model";
import type { QaIssue } from "@/domain/qa";
import { contrastRatio } from "@/qa/contrast";

const MIN_TEXT_CONTRAST = 4.5; // WCAG AA, normal text
const MIN_ACCENT_CONTRAST = 3; // WCAG AA, large text / UI accents

export function runStaticChecks(model: PageModel): QaIssue[] {
  const issues: QaIssue[] = [];
  const { "--bg": bg, "--fg": fg, "--primary": primary } = model.cssVars;

  if (bg && fg) {
    const ratio = contrastRatio(bg, fg);
    if (ratio < MIN_TEXT_CONTRAST) {
      issues.push({
        severity: "error",
        code: "low-contrast:bg-fg",
        message: `Text/background contrast ${ratio.toFixed(2)}:1 is below the ${MIN_TEXT_CONTRAST}:1 minimum.`,
      });
    }
  }

  if (bg && primary) {
    const ratio = contrastRatio(bg, primary);
    if (ratio < MIN_ACCENT_CONTRAST) {
      issues.push({
        severity: "error",
        code: "low-contrast:bg-primary",
        message: `Primary/background contrast ${ratio.toFixed(2)}:1 is below the ${MIN_ACCENT_CONTRAST}:1 minimum.`,
      });
    }
  }

  return issues;
}
