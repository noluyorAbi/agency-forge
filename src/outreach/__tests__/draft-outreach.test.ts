import { describe, it, expect } from "vitest";
import { draftOutreach } from "@/outreach/draft-outreach";
import type { BusinessRecord } from "@/domain/pipeline";
import type { BusinessContent } from "@/domain/business";

const record: BusinessRecord = { id: "b1", slug: "mueller-kfz", status: "previewed", consent: null, history: [] };
const content: BusinessContent = {
  name: "Müller KFZ-Werkstatt",
  trade: "KFZ-Werkstatt",
  city: "München",
  tagline: "Ihre Werkstatt in Schwabing",
  about: "Seit 1998.",
  services: [{ name: "Inspektion", description: "Nach Vorgabe." }],
  phone: "+49 89 1234567",
  address: "Leopoldstr. 1, 80802 München",
};
const NOW = "2026-07-01T10:00:00.000Z";
const previewUrl = "http://localhost:3000/preview/mueller-kfz?token=abc123";

describe("draftOutreach", () => {
  it("defaults to the postal channel", () => {
    const draft = draftOutreach({ id: "o1", record, content, contact: content.address, previewUrl, now: NOW });
    expect(draft.channel).toBe("postal");
    expect(draft.status).toBe("pending_approval");
    expect(draft.decidedAt).toBeNull();
  });

  it("references the real business name, trade, and the preview link in the body", () => {
    const draft = draftOutreach({ id: "o1", record, content, contact: content.address, previewUrl, now: NOW });
    expect(draft.body).toContain("Müller KFZ-Werkstatt");
    expect(draft.body).toContain(previewUrl);
  });

  it("allows an explicit email channel for post-opt-in follow-up", () => {
    const draft = draftOutreach({
      id: "o2", record, content, contact: "owner@example.com", previewUrl, channel: "email", now: NOW,
    });
    expect(draft.channel).toBe("email");
    expect(draft.contact).toBe("owner@example.com");
  });
});
