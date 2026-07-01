import { describe, it, expect } from "vitest";
import { FakeVisionProvider } from "@/qa/fake-vision-provider";
import { runVisionCritique } from "@/qa/run-vision-critique";
import type { Screenshot } from "@/qa/vision-provider";

const screenshots: Screenshot[] = [
  { viewport: "desktop", path: "/tmp/desktop.png" },
  { viewport: "mobile", path: "/tmp/mobile.png" },
];

describe("runVisionCritique", () => {
  it("returns a validated critique on valid output", async () => {
    const raw = {
      pass: false,
      issues: [{ severity: "warning", code: "cramped-mobile-hero", message: "Hero text touches the viewport edge on mobile." }],
    };
    const critique = await runVisionCritique(screenshots, "mueller-kfz", new FakeVisionProvider([raw]));
    expect(critique.pass).toBe(false);
    expect(critique.issues[0].code).toBe("cramped-mobile-hero");
  });

  it("retries on invalid output then succeeds", async () => {
    const provider = new FakeVisionProvider([{ pass: "yes" }, { pass: true, issues: [] }]);
    const critique = await runVisionCritique(screenshots, "mueller-kfz", provider, { maxRetries: 2 });
    expect(critique).toEqual({ pass: true, issues: [] });
    expect(provider.calls).toBe(2);
  });

  it("throws after exhausting retries", async () => {
    const provider = new FakeVisionProvider([{ bad: 1 }, { bad: 2 }, { bad: 3 }]);
    await expect(runVisionCritique(screenshots, "x", provider, { maxRetries: 2 })).rejects.toThrow(/critique/i);
  });
});
