import { describe, it, expect } from "vitest";
import { InMemoryOutreachQueue, OutreachRejectedError } from "@/outreach/outreach-queue";
import { InMemorySuppressionStore } from "@/pipeline/suppression-store";
import type { OutreachDraft } from "@/domain/outreach";

const NOW = "2026-07-01T10:00:00.000Z";

function draft(overrides: Partial<OutreachDraft> = {}): OutreachDraft {
  return {
    id: "o1",
    businessId: "b1",
    slug: "mueller-kfz",
    channel: "postal",
    contact: "Leopoldstr. 1",
    subject: "s",
    body: "b",
    previewUrl: "http://localhost:3000/preview/mueller-kfz?token=x",
    status: "pending_approval",
    createdAt: NOW,
    decidedAt: null,
    ...overrides,
  };
}

describe("InMemoryOutreachQueue", () => {
  it("enqueues and retrieves a draft", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    expect((await queue.get("o1"))?.status).toBe("pending_approval");
  });

  it("rejects enqueueing a suppressed contact outright", async () => {
    const suppression = new InMemorySuppressionStore();
    await suppression.suppress("Leopoldstr. 1", "opted out");
    const queue = new InMemoryOutreachQueue(suppression);
    await expect(queue.enqueue(draft())).rejects.toThrow(OutreachRejectedError);
    expect(await queue.get("o1")).toBeNull();
  });

  it("moves pending_approval -> approved -> sent only through explicit calls", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    const approved = await queue.approve("o1", NOW);
    expect(approved.status).toBe("approved");
    expect(approved.decidedAt).toBe(NOW);
    const sent = await queue.markSent("o1", NOW);
    expect(sent.status).toBe("sent");
  });

  it("has no path from pending_approval directly to sent", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    await expect(queue.markSent("o1", NOW)).rejects.toThrow(OutreachRejectedError);
  });

  it("supports rejecting a pending draft", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    const rejected = await queue.reject("o1", NOW);
    expect(rejected.status).toBe("rejected");
  });

  it("lists only drafts pending approval", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft({ id: "o1" }));
    await queue.enqueue(draft({ id: "o2" }));
    await queue.approve("o2", NOW);
    expect((await queue.listPendingApproval()).map((d) => d.id)).toEqual(["o1"]);
  });
});
