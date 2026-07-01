export interface SuppressionStore {
  isSuppressed(contact: string): Promise<boolean>;
  suppress(contact: string, reason: string): Promise<void>;
}

export class InMemorySuppressionStore implements SuppressionStore {
  private readonly entries = new Map<string, string>();

  async isSuppressed(contact: string): Promise<boolean> {
    return this.entries.has(contact.toLowerCase());
  }

  async suppress(contact: string, reason: string): Promise<void> {
    this.entries.set(contact.toLowerCase(), reason);
  }
}
