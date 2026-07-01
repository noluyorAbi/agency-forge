import { describe, it, expect } from "vitest";
import { runStaticChecks } from "@/qa/static-checks";
import type { PageModel } from "@/builder/page-model";

function modelWith(cssVars: Record<string, string>): PageModel {
  return { slug: "x", cssVars, sections: [] };
}

describe("runStaticChecks", () => {
  it("flags low text contrast as an error", () => {
    const model = modelWith({
      "--bg": "#ffffff",
      "--fg": "#f0f0f0",
      "--primary": "#e2b714",
      "--accent": "#c0392b",
      "--muted": "#888888",
    });
    const issues = runStaticChecks(model);
    expect(issues.some((i) => i.code === "low-contrast:bg-fg" && i.severity === "error")).toBe(true);
  });

  it("flags low primary/bg contrast as an error", () => {
    const model = modelWith({
      "--bg": "#ffffff",
      "--fg": "#000000",
      "--primary": "#fefefe",
      "--accent": "#c0392b",
      "--muted": "#888888",
    });
    const issues = runStaticChecks(model);
    expect(issues.some((i) => i.code === "low-contrast:bg-primary")).toBe(true);
  });

  it("returns no issues for a high-contrast palette", () => {
    const model = modelWith({
      "--bg": "#0b0b0b",
      "--fg": "#f5f5f5",
      "--primary": "#e2b714",
      "--accent": "#c0392b",
      "--muted": "#aaaaaa",
    });
    expect(runStaticChecks(model)).toEqual([]);
  });
});
