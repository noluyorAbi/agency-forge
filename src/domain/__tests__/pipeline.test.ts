import { describe, it, expect } from "vitest";
import { BusinessRecordSchema, BUSINESS_STATUSES } from "@/domain/pipeline";

describe("BusinessRecordSchema", () => {
  it("accepts a freshly discovered record with no consent", () => {
    const record = {
      id: "b1",
      slug: "mueller-kfz",
      status: "discovered",
      consent: null,
      history: [],
    };
    expect(BusinessRecordSchema.parse(record).status).toBe("discovered");
  });

  it("accepts a published record with consent", () => {
    const record = {
      id: "b1",
      slug: "mueller-kfz",
      status: "published",
      consent: { method: "postal-reply", grantedAt: "2026-07-01T10:00:00.000Z" },
      history: [{ action: "consent", at: "2026-07-01T10:00:00.000Z" }],
    };
    expect(BusinessRecordSchema.parse(record).consent?.method).toBe("postal-reply");
  });

  it("exposes exactly the 8 known statuses", () => {
    expect(BUSINESS_STATUSES).toEqual([
      "discovered", "previewed", "contacted", "consented", "published", "managed", "declined", "suppressed",
    ]);
  });
});
