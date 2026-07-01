import type { OutreachDraft } from "@/domain/outreach";
import type { SuppressionStore } from "@/pipeline/suppression-store";

export class OutreachRejectedError extends Error {}

export interface OutreachQueue {
  enqueue(draft: OutreachDraft): Promise<void>;
  get(id: string): Promise<OutreachDraft | null>;
  approve(id: string, now: string): Promise<OutreachDraft>;
  reject(id: string, now: string): Promise<OutreachDraft>;
  markSent(id: string, now: string): Promise<OutreachDraft>;
  listPendingApproval(): Promise<OutreachDraft[]>;
}

export class InMemoryOutreachQueue implements OutreachQueue {
  private readonly drafts = new Map<string, OutreachDraft>();

  constructor(private readonly suppression: SuppressionStore) {}

  async enqueue(draft: OutreachDraft): Promise<void> {
    if (await this.suppression.isSuppressed(draft.contact)) {
      throw new OutreachRejectedError(`contact "${draft.contact}" is suppressed; refusing to enqueue`);
    }
    this.drafts.set(draft.id, draft);
  }

  async get(id: string): Promise<OutreachDraft | null> {
    return this.drafts.get(id) ?? null;
  }

  private require(id: string): OutreachDraft {
    const draft = this.drafts.get(id);
    if (!draft) throw new OutreachRejectedError(`no outreach draft with id "${id}"`);
    return draft;
  }

  async approve(id: string, now: string): Promise<OutreachDraft> {
    const draft = this.require(id);
    if (draft.status !== "pending_approval") {
      throw new OutreachRejectedError(`cannot approve draft "${id}" from status "${draft.status}"`);
    }
    const next: OutreachDraft = { ...draft, status: "approved", decidedAt: now };
    this.drafts.set(id, next);
    return next;
  }

  async reject(id: string, now: string): Promise<OutreachDraft> {
    const draft = this.require(id);
    if (draft.status !== "pending_approval") {
      throw new OutreachRejectedError(`cannot reject draft "${id}" from status "${draft.status}"`);
    }
    const next: OutreachDraft = { ...draft, status: "rejected", decidedAt: now };
    this.drafts.set(id, next);
    return next;
  }

  async markSent(id: string, now: string): Promise<OutreachDraft> {
    const draft = this.require(id);
    if (draft.status !== "approved") {
      throw new OutreachRejectedError(`cannot mark draft "${id}" sent from status "${draft.status}"`);
    }
    const next: OutreachDraft = { ...draft, status: "sent", decidedAt: now };
    this.drafts.set(id, next);
    return next;
  }

  async listPendingApproval(): Promise<OutreachDraft[]> {
    return [...this.drafts.values()].filter((d) => d.status === "pending_approval");
  }
}
