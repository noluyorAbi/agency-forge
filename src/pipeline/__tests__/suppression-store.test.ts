import { describe, it, expect } from "vitest";
import { InMemorySuppressionStore } from "@/pipeline/suppression-store";

describe("InMemorySuppressionStore", () => {
  it("is not suppressed by default", async () => {
    const store = new InMemorySuppressionStore();
    expect(await store.isSuppressed("owner@example.com")).toBe(false);
  });

  it("reports suppressed after suppress() is called, case-insensitively", async () => {
    const store = new InMemorySuppressionStore();
    await store.suppress("Owner@Example.com", "opted out");
    expect(await store.isSuppressed("owner@example.com")).toBe(true);
  });
});
