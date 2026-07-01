import { describe, it, expect } from "vitest";
import { FakeProvider } from "@/agents/fake-provider";
import { runDesignSystemAgent } from "@/agents/design-system-agent";
import type { BusinessInput } from "@/domain/business";

const input: BusinessInput = {
  slug: "mueller-kfz",
  content: {
    name: "Müller KFZ-Werkstatt",
    trade: "KFZ-Werkstatt",
    city: "München",
    tagline: "Ihre Werkstatt in Schwabing",
    about: "Seit 1998.",
    services: [{ name: "Inspektion", description: "Nach Vorgabe." }],
    phone: "+49 89 1234567",
    address: "Leopoldstr. 1, 80802 München",
  },
  photos: [],
};

const validRaw = {
  businessSlug: "ignored-will-be-overwritten",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero", "services", "contact"],
  tone: "industrial",
};

describe("runDesignSystemAgent", () => {
  it("returns a validated spec and forces the slug from input", async () => {
    const spec = await runDesignSystemAgent(input, new FakeProvider([validRaw]));
    expect(spec.businessSlug).toBe("mueller-kfz");
    expect(spec.sections).toEqual(["hero", "services", "contact"]);
  });

  it("retries on invalid output then succeeds", async () => {
    const provider = new FakeProvider([{ palette: "broken" }, validRaw]);
    const spec = await runDesignSystemAgent(input, provider, { maxRetries: 2 });
    expect(spec.tone).toBe("industrial");
    expect(provider.calls).toBe(2);
  });

  it("throws after exhausting retries", async () => {
    const provider = new FakeProvider([{ bad: 1 }, { bad: 2 }, { bad: 3 }]);
    await expect(runDesignSystemAgent(input, provider, { maxRetries: 2 })).rejects.toThrow(/design spec/i);
  });

  it("forwards feedback to the provider", async () => {
    const provider = new FakeProvider([validRaw]);
    await runDesignSystemAgent(input, provider, { feedback: ["contrast too low"] });
    expect(provider.lastFeedback).toEqual(["contrast too low"]);
  });
});
