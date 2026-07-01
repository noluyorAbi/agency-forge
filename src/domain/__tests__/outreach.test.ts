import { describe, it, expect } from "vitest";
import { OutreachDraftSchema, OUTREACH_CHANNELS, OUTREACH_STATUSES } from "@/domain/outreach";

describe("OutreachDraftSchema", () => {
  it("accepts a freshly drafted postal outreach", () => {
    const draft = {
      id: "o1",
      businessId: "b1",
      slug: "mueller-kfz",
      channel: "postal",
      contact: "Leopoldstr. 1, 80802 München",
      subject: "Ihre neue Website",
      body: "Sehr geehrte Damen und Herren, ...",
      previewUrl: "http://localhost:3000/preview/mueller-kfz?token=abc123",
      status: "pending_approval",
      createdAt: "2026-07-01T10:00:00.000Z",
      decidedAt: null,
    };
    expect(OutreachDraftSchema.parse(draft).status).toBe("pending_approval");
  });

  it("exposes exactly the known channels and statuses", () => {
    expect(OUTREACH_CHANNELS).toEqual(["postal", "email"]);
    expect(OUTREACH_STATUSES).toEqual(["pending_approval", "approved", "sent", "rejected"]);
  });
});
