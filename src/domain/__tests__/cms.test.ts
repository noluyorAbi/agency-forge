import { describe, it, expect } from "vitest";
import { ContentPatchSchema, CmsChangeSchema } from "@/domain/cms";

describe("ContentPatchSchema", () => {
  it("accepts a partial patch with just one field", () => {
    expect(ContentPatchSchema.parse({ phone: "+49 89 999" }).phone).toBe("+49 89 999");
  });
  it("accepts an empty patch", () => {
    expect(ContentPatchSchema.parse({})).toEqual({});
  });
  it("rejects unknown fields", () => {
    expect(() => ContentPatchSchema.parse({ notAField: "x" })).toThrow();
  });
  it("rejects an empty-string value for a non-empty field", () => {
    expect(() => ContentPatchSchema.parse({ phone: "" })).toThrow();
  });
});

describe("CmsChangeSchema", () => {
  it("accepts a change record with a diff", () => {
    const change = {
      id: "c1",
      slug: "mueller-kfz",
      instruction: "Telefonnummer aendern",
      diff: [{ field: "phone", before: "+49 89 1", after: "+49 89 2" }],
      appliedAt: "2026-07-01T10:00:00.000Z",
    };
    expect(CmsChangeSchema.parse(change).diff).toHaveLength(1);
  });
});
