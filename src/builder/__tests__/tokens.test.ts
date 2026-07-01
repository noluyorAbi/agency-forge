import { describe, it, expect } from "vitest";
import { designSpecToCssVars } from "@/builder/tokens";
import type { DesignSpec } from "@/domain/design-spec";

const spec: DesignSpec = {
  businessSlug: "x",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero"],
  tone: "industrial",
};

describe("designSpecToCssVars", () => {
  it("maps palette and fonts to css custom properties", () => {
    expect(designSpecToCssVars(spec)).toEqual({
      "--bg": "#0b0b0b",
      "--fg": "#f5f5f5",
      "--primary": "#e2b714",
      "--accent": "#c0392b",
      "--muted": "#888888",
      "--font-display": '"Bodoni Moda"',
      "--font-body": '"Inter"',
    });
  });
});
