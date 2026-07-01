import { describe, it, expect } from "vitest";
import { buildPageModel } from "@/builder/page-model";
import type { DesignSpec } from "@/domain/design-spec";
import type { BusinessContent } from "@/domain/business";

const spec: DesignSpec = {
  businessSlug: "mueller-kfz",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero", "services", "contact"],
  tone: "industrial",
};
const content: BusinessContent = {
  name: "Müller KFZ-Werkstatt",
  trade: "KFZ-Werkstatt",
  city: "München",
  tagline: "Ihre Werkstatt in Schwabing",
  about: "Seit 1998 in München.",
  services: [{ name: "Inspektion", description: "Nach Herstellervorgabe." }],
  phone: "+49 89 1234567",
  address: "Leopoldstraße 1, 80802 München",
};

describe("buildPageModel", () => {
  it("orders sections per the spec and wires props from content", () => {
    const model = buildPageModel(spec, content);
    expect(model.slug).toBe("mueller-kfz");
    expect(model.sections.map((s) => s.type)).toEqual(["hero", "services", "contact"]);
    const hero = model.sections[0];
    expect(hero.type === "hero" && hero.props.name).toBe("Müller KFZ-Werkstatt");
    const contact = model.sections[2];
    expect(contact.type === "contact" && contact.props.phone).toBe("+49 89 1234567");
    expect(model.cssVars["--primary"]).toBe("#e2b714");
  });

  it("respects a reordered, partial section list", () => {
    const model = buildPageModel({ ...spec, sections: ["contact", "hero"] }, content);
    expect(model.sections.map((s) => s.type)).toEqual(["contact", "hero"]);
  });
});
