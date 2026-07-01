import { describe, it, expect } from "vitest";
import { BusinessInputSchema } from "@/domain/business";
import { DesignSpecSchema, SECTION_TYPES } from "@/domain/design-spec";

const validBusiness = {
  slug: "mueller-kfz",
  content: {
    name: "Müller KFZ-Werkstatt",
    trade: "KFZ-Werkstatt",
    city: "München",
    tagline: "Ihre Werkstatt in Schwabing",
    about: "Seit 1998 in München.",
    services: [{ name: "Inspektion", description: "Nach Herstellervorgabe." }],
    phone: "+49 89 1234567",
    address: "Leopoldstraße 1, 80802 München",
  },
  photos: ["https://example.com/a.jpg"],
};

describe("BusinessInputSchema", () => {
  it("accepts a valid business", () => {
    expect(BusinessInputSchema.parse(validBusiness).slug).toBe("mueller-kfz");
  });
  it("rejects an empty services array", () => {
    const bad = { ...validBusiness, content: { ...validBusiness.content, services: [] } };
    expect(() => BusinessInputSchema.parse(bad)).toThrow();
  });
});

describe("DesignSpecSchema", () => {
  it("accepts a valid spec and only known section types", () => {
    const spec = {
      businessSlug: "mueller-kfz",
      palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
      typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
      sections: ["hero", "services", "contact"],
      tone: "industrial",
    };
    expect(DesignSpecSchema.parse(spec).sections).toEqual(SECTION_TYPES);
  });
  it("rejects an unknown section type", () => {
    const spec = {
      businessSlug: "x",
      palette: { bg: "#000", fg: "#fff", primary: "#111", accent: "#222", muted: "#333" },
      typography: { displayFont: "A", bodyFont: "B" },
      sections: ["hero", "pricing"],
      tone: "x",
    };
    expect(() => DesignSpecSchema.parse(spec)).toThrow();
  });
});
