import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promoteToProduction, demoteFromProduction } from "@/pipeline/promote-to-production";
import { InMemoryBusinessStore } from "@/pipeline/business-store";
import { IllegalTransitionError } from "@/pipeline/transition";
import * as publishedStore from "@/builder/published-site-store";
import type { BusinessRecord } from "@/domain/pipeline";

const NOW = "2026-07-01T10:00:00.000Z";
let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

function consentedRecord(): BusinessRecord {
  return {
    id: "b1",
    slug: "mueller-kfz",
    status: "consented",
    consent: { method: "postal-reply", grantedAt: NOW },
    history: [],
  };
}

describe("promoteToProduction", () => {
  it("publishes the business and marks the slug published together", async () => {
    dir = mkdtempSync(join(tmpdir(), "forge-promote-"));
    const businesses = new InMemoryBusinessStore();
    await businesses.create(consentedRecord());

    const record = await promoteToProduction(businesses, "b1", "mueller-kfz", NOW, { dir });
    expect(record.status).toBe("published");
    expect(publishedStore.isPublished("mueller-kfz", dir)).toBe(true);
  });

  it("never marks published if the business has no consent", async () => {
    dir = mkdtempSync(join(tmpdir(), "forge-promote-"));
    const businesses = new InMemoryBusinessStore();
    await businesses.create({ ...consentedRecord(), status: "contacted", consent: null });

    await expect(promoteToProduction(businesses, "b1", "mueller-kfz", NOW, { dir })).rejects.toThrow(
      IllegalTransitionError,
    );
    expect(publishedStore.isPublished("mueller-kfz", dir)).toBe(false);
  });
});

describe("demoteFromProduction", () => {
  it("suppresses the business and clears the public marker", async () => {
    dir = mkdtempSync(join(tmpdir(), "forge-promote-"));
    const businesses = new InMemoryBusinessStore();
    await businesses.create(consentedRecord());
    await promoteToProduction(businesses, "b1", "mueller-kfz", NOW, { dir });

    const record = await demoteFromProduction(businesses, "b1", "mueller-kfz", NOW, { dir });
    expect(record.status).toBe("suppressed");
    expect(publishedStore.isPublished("mueller-kfz", dir)).toBe(false);
  });
});
