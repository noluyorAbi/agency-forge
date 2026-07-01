import { describe, it, expect } from "vitest";
import { runDiscovery } from "@/discovery/run-discovery";
import { FakePlacesSource } from "@/discovery/fake-places-source";
import type { PlaceResult } from "@/discovery/places-source";

const NOW = "2026-07-01T10:00:00.000Z";

function place(overrides: Partial<PlaceResult> = {}): PlaceResult {
  return {
    placeId: "p1",
    name: "Müller KFZ",
    address: "Leopoldstr. 1",
    phone: "+49 89 1",
    hasWebsite: false,
    rating: 4.5,
    photoRefs: [],
    ...overrides,
  };
}

describe("runDiscovery", () => {
  it("drops businesses that already have a website", async () => {
    const source = new FakePlacesSource([place({ placeId: "p1", hasWebsite: true }), place({ placeId: "p2" })]);
    const candidates = await runDiscovery(
      { region: "München", trade: "KFZ-Werkstatt", limit: 10 },
      source,
      { seenPlaceIds: new Set(), idFor: (id) => id, now: NOW },
    );
    expect(candidates.map((c) => c.source.placeId)).toEqual(["p2"]);
  });

  it("dedups against already-seen place ids and updates the set", async () => {
    const seen = new Set(["p1"]);
    const source = new FakePlacesSource([place({ placeId: "p1" }), place({ placeId: "p2" })]);
    const candidates = await runDiscovery(
      { region: "München", trade: "KFZ-Werkstatt", limit: 10 },
      source,
      { seenPlaceIds: seen, idFor: (id) => id, now: NOW },
    );
    expect(candidates.map((c) => c.source.placeId)).toEqual(["p2"]);
    expect(seen.has("p2")).toBe(true);
  });

  it("builds a discovered BusinessRecord with a slug derived from the name", async () => {
    const source = new FakePlacesSource([place({ name: "Müller KFZ-Werkstatt" })]);
    const [candidate] = await runDiscovery(
      { region: "München", trade: "KFZ-Werkstatt", limit: 10 },
      source,
      { seenPlaceIds: new Set(), idFor: (id) => id, now: NOW },
    );
    expect(candidate.record.slug).toBe("mueller-kfz-werkstatt");
    expect(candidate.record.status).toBe("discovered");
    expect(candidate.record.consent).toBeNull();
    expect(candidate.record.id).toBe("p1");
  });

  it("suffixes colliding slugs from the same batch", async () => {
    const source = new FakePlacesSource([
      place({ placeId: "p1", name: "Müller KFZ" }),
      place({ placeId: "p2", name: "Müller KFZ" }),
    ]);
    const candidates = await runDiscovery(
      { region: "München", trade: "KFZ-Werkstatt", limit: 10 },
      source,
      { seenPlaceIds: new Set(), idFor: (id) => id, now: NOW },
    );
    expect(candidates.map((c) => c.record.slug)).toEqual(["mueller-kfz", "mueller-kfz-2"]);
  });
});
