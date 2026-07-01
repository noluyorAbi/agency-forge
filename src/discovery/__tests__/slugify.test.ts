import { describe, it, expect } from "vitest";
import { slugify } from "@/discovery/slugify";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Driveway Garage")).toBe("driveway-garage");
  });
  it("transliterates German umlauts and sharp s", () => {
    expect(slugify("Müller KFZ-Werkstatt")).toBe("mueller-kfz-werkstatt");
    expect(slugify("Straße Café")).toBe("strasse-cafe");
  });
  it("strips punctuation and collapses repeated hyphens", () => {
    expect(slugify("Klaus & Söhne GmbH!!")).toBe("klaus-soehne-gmbh");
  });
  it("produces a slug matching the BusinessRecord slug pattern", () => {
    expect(slugify("Müller KFZ-Werkstatt")).toMatch(/^[a-z0-9-]+$/);
  });
});
