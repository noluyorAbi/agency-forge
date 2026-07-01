import type { Action, BusinessRecord } from "@/domain/pipeline";
import { transition } from "@/pipeline/transition";

export interface BusinessStore {
  get(id: string): Promise<BusinessRecord | null>;
  create(record: BusinessRecord): Promise<void>;
  apply(id: string, action: Action, opts: { now: string; consentMethod?: string }): Promise<BusinessRecord>;
  list(): Promise<BusinessRecord[]>;
}

export class InMemoryBusinessStore implements BusinessStore {
  private readonly records = new Map<string, BusinessRecord>();

  async get(id: string): Promise<BusinessRecord | null> {
    return this.records.get(id) ?? null;
  }

  async create(record: BusinessRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async apply(id: string, action: Action, opts: { now: string; consentMethod?: string }): Promise<BusinessRecord> {
    const existing = this.records.get(id);
    if (!existing) throw new Error(`no business record with id "${id}" (missing)`);
    const next = transition(existing, action, opts);
    this.records.set(id, next);
    return next;
  }

  async list(): Promise<BusinessRecord[]> {
    return [...this.records.values()];
  }
}
