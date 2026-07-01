import { describe, it, expect } from "vitest";
import { runQaAgent } from "@/qa/qa-agent";
import { FakeProvider } from "@/agents/fake-provider";
import { FakeVisionProvider } from "@/qa/fake-vision-provider";
import type { BusinessInput } from "@/domain/business";
import type { DesignSpec } from "@/domain/design-spec";

const input: BusinessInput = {
  slug: "mueller-kfz",
  content: {
    name: "Müller KFZ",
    trade: "KFZ-Werkstatt",
    city: "München",
    tagline: "Schwabing",
    about: "Seit 1998.",
    services: [{ name: "Inspektion", description: "Nach Vorgabe." }],
    phone: "+49 89 1234567",
    address: "Leopoldstr. 1",
  },
  photos: [],
};

const lowContrastSpec: DesignSpec = {
  businessSlug: "mueller-kfz",
  palette: { bg: "#ffffff", fg: "#f0f0f0", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Inter", bodyFont: "Inter" },
  sections: ["hero"],
  tone: "industrial",
};

const goodSpecRaw = {
  businessSlug: "mueller-kfz",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#aaaaaa" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero"],
  tone: "industrial",
};

const noopCapture = async () => [];

describe("runQaAgent", () => {
  it("passes immediately when static checks pass and vision is skipped", async () => {
    const { report } = await runQaAgent({
      input,
      initialSpec: goodSpecRaw as DesignSpec,
      designProvider: new FakeProvider([goodSpecRaw]),
      visionProvider: null,
      captureScreenshots: noopCapture,
    });
    expect(report.pass).toBe(true);
    expect(report.iterations).toBe(1);
  });

  it("fixes a low-contrast spec by looping back into the design provider", async () => {
    const designProvider = new FakeProvider([goodSpecRaw]);
    const { report, spec } = await runQaAgent({
      input,
      initialSpec: lowContrastSpec,
      designProvider,
      visionProvider: null,
      captureScreenshots: noopCapture,
      maxIters: 3,
    });
    expect(report.pass).toBe(true);
    expect(report.iterations).toBe(2);
    expect(spec.palette.bg).toBe("#0b0b0b");
    expect(designProvider.lastFeedback?.some((f) => f.includes("contrast"))).toBe(true);
  });

  it("gives up after maxIters and reports failure with the last issues", async () => {
    const designProvider = new FakeProvider([lowContrastSpec]);
    const { report } = await runQaAgent({
      input,
      initialSpec: lowContrastSpec,
      designProvider,
      visionProvider: null,
      captureScreenshots: noopCapture,
      maxIters: 2,
    });
    expect(report.pass).toBe(false);
    expect(report.iterations).toBe(2);
    expect(report.issues.length).toBeGreaterThan(0);
  });

  it("merges vision-critique issues and only treats errors as blocking", async () => {
    const visionProvider = new FakeVisionProvider([
      { pass: false, issues: [{ severity: "warning", code: "cramped-mobile", message: "tight on mobile" }] },
    ]);
    const { report } = await runQaAgent({
      input,
      initialSpec: goodSpecRaw as DesignSpec,
      designProvider: new FakeProvider([goodSpecRaw]),
      visionProvider,
      captureScreenshots: async () => [{ viewport: "desktop", path: "/tmp/d.png" }],
    });
    expect(report.pass).toBe(true);
    expect(report.issues.some((i) => i.code === "cramped-mobile")).toBe(true);
  });

  it("passes the current iteration's model to captureScreenshots, not a stale one", async () => {
    const seenPalettes: string[] = [];
    const visionProvider = new FakeVisionProvider([
      { pass: false, issues: [{ severity: "error", code: "manual-flag", message: "force a retry" }] },
      { pass: true, issues: [] },
    ]);
    await runQaAgent({
      input,
      initialSpec: lowContrastSpec,
      designProvider: new FakeProvider([goodSpecRaw]),
      visionProvider,
      captureScreenshots: async (slug, model) => {
        expect(slug).toBe(input.slug);
        seenPalettes.push(model.cssVars["--bg"]);
        return [{ viewport: "desktop", path: "/tmp/d.png" }];
      },
      maxIters: 3,
    });
    expect(seenPalettes).toEqual(["#ffffff", "#0b0b0b"]);
  });
});
