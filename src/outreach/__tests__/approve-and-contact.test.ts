import { describe, it, expect } from "vitest";
import { approveAndContact } from "@/outreach/approve-and-contact";
import { InMemoryOutreachQueue } from "@/outreach/outreach-queue";
import { InMemorySuppressionStore } from "@/pipeline/suppression-store";
import { InMemoryBusinessStore } from "@/pipeline/business-store";
import { IllegalTransitionError } from "@/pipeline/transition";
import { draftOutreach } from "@/outreach/draft-outreach";
import type { BusinessRecord } from "@/domain/pipeline";

const NOW = "2026-07-01T10:00:00.000Z";

function previewedRecord(): BusinessRecord {
  return { id: "b1", slug: "mueller-kfz", status: "previewed", consent: null, history: [] };
}

const content = {
  name: "X",
  trade: "KFZ",
  city: "München",
  tagline: "t",
  about: "a",
  services: [{ name: "s", description: "d" }],
  phone: "+49 89 1",
  address: "Leopoldstr. 1",
};

describe("approveAndContact", () => {
  it("approves the draft and moves the business to contacted together", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    const businesses = new InMemoryBusinessStore();
    const record = previewedRecord();
    await businesses.create(record);
    await queue.enqueue(
      draftOutreach({
        id: "o1",
        record,
        content,
        contact: "Leopoldstr. 1",
        previewUrl: "http://localhost:3000/preview/mueller-kfz?token=x",
        now: NOW,
      }),
    );

    const { draft, business } = await approveAndContact(queue, businesses, "o1", NOW);
    expect(draft.status).toBe("approved");
    expect(business.status).toBe("contacted");
    expect((await businesses.get("b1"))?.status).toBe("contacted");
  });

  it("rolls back the draft approval if the business transition is illegal", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    const businesses = new InMemoryBusinessStore();
    const record = { ...previewedRecord(), status: "discovered" as const };
    await businesses.create(record);
    await queue.enqueue(
      draftOutreach({
        id: "o1",
        record,
        content,
        contact: "Leopoldstr. 1",
        previewUrl: "http://localhost:3000/preview/mueller-kfz?token=x",
        now: NOW,
      }),
    );

    await expect(approveAndContact(queue, businesses, "o1", NOW)).rejects.toThrow(IllegalTransitionError);
    expect((await queue.get("o1"))?.status).toBe("pending_approval");
    expect((await businesses.get("b1"))?.status).toBe("discovered");
  });
});
