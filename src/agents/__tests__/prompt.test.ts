import { describe, it, expect } from "vitest";
import { buildDesignPrompt } from "@/agents/prompt";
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

describe("buildDesignPrompt", () => {
  it("includes the business name, trade, and the allowed section types", () => {
    const p = buildDesignPrompt(input);
    expect(p).toContain("Müller KFZ-Werkstatt");
    expect(p).toContain("KFZ-Werkstatt");
    expect(p).toContain("hero");
    expect(p).toContain("services");
    expect(p).toContain("contact");
  });
  it("instructs JSON-only output", () => {
    expect(buildDesignPrompt(input).toLowerCase()).toContain("json");
  });
  it("includes feedback lines when provided, asking for a fix", () => {
    const p = buildDesignPrompt(input, { feedback: ["Text/background contrast 2.10:1 is below the 4.5:1 minimum."] });
    expect(p).toContain("Vorherige Probleme");
    expect(p).toContain("Text/background contrast 2.10:1");
  });
  it("omits the feedback section when there is none", () => {
    expect(buildDesignPrompt(input)).not.toContain("Vorherige Probleme");
  });
});
