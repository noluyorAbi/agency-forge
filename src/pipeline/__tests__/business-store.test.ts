import { describe, it, expect } from "vitest";
import { InMemoryBusinessStore } from "@/pipeline/business-store";
import { IllegalTransitionError } from "@/pipeline/transition";
import type { BusinessRecord } from "@/domain/pipeline";

const NOW = "2026-07-01T10:00:00.000Z";

function newRecord(): BusinessRecord {
  return { id: "b1", slug: "mueller-kfz", status: "discovered", consent: null, history: [] };
}

describe("InMemoryBusinessStore", () => {
  it("creates and retrieves a record", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    expect((await store.get("b1"))?.slug).toBe("mueller-kfz");
  });

  it("applies a legal action and persists the result", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    const updated = await store.apply("b1", "preview", { now: NOW });
    expect(updated.status).toBe("previewed");
    expect((await store.get("b1"))?.status).toBe("previewed");
  });

  it("propagates IllegalTransitionError for an illegal action without mutating the record", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    await expect(store.apply("b1", "publish", { now: NOW })).rejects.toThrow(IllegalTransitionError);
    expect((await store.get("b1"))?.status).toBe("discovered");
  });

  it("throws for an unknown id", async () => {
    const store = new InMemoryBusinessStore();
    await expect(store.apply("missing", "preview", { now: NOW })).rejects.toThrow(/missing/);
  });

  it("lists all created records", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    await store.create({ ...newRecord(), id: "b2", slug: "other-kfz" });
    expect((await store.list()).map((r) => r.id).sort()).toEqual(["b1", "b2"]);
  });
});
