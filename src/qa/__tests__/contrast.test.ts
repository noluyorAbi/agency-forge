import { describe, it, expect } from "vitest";
import { contrastRatio } from "@/qa/contrast";

describe("contrastRatio", () => {
  it("returns 21 for black vs white (max WCAG contrast)", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });
  it("returns 1 for identical colors", () => {
    expect(contrastRatio("#336699", "#336699")).toBeCloseTo(1, 5);
  });
  it("is symmetric", () => {
    expect(contrastRatio("#111111", "#eeeeee")).toBeCloseTo(contrastRatio("#eeeeee", "#111111"), 5);
  });
});
