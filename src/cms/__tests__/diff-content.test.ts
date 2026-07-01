import { describe, it, expect } from "vitest";
import { diffContent } from "@/cms/diff-content";
import type { BusinessContent } from "@/domain/business";

const base: BusinessContent = {
  name: "Müller KFZ",
  trade: "KFZ-Werkstatt",
  city: "München",
  tagline: "t",
  about: "a",
  services: [{ name: "Inspektion", description: "d" }],
  phone: "+49 89 1",
  address: "Leopoldstr. 1",
};

describe("diffContent", () => {
  it("returns no entries when nothing changed", () => {
    expect(diffContent(base, { ...base })).toEqual([]);
  });

  it("returns one entry per changed scalar field", () => {
    const after = { ...base, phone: "+49 89 2", tagline: "neu" };
    const diff = diffContent(base, after);
    expect(diff).toEqual(
      expect.arrayContaining([
        { field: "phone", before: "+49 89 1", after: "+49 89 2" },
        { field: "tagline", before: "t", after: "neu" },
      ]),
    );
    expect(diff).toHaveLength(2);
  });

  it("reports a services change as a single entry", () => {
    const after = {
      ...base,
      services: [{ name: "Inspektion", description: "d" }, { name: "HU", description: "e" }],
    };
    const diff = diffContent(base, after);
    expect(diff.map((d) => d.field)).toEqual(["services"]);
  });
});
