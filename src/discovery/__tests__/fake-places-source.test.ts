import { describe, it, expect } from "vitest";
import { FakePlacesSource } from "@/discovery/fake-places-source";

describe("FakePlacesSource", () => {
  it("returns the injected results and records the query", async () => {
    const results = [
      { placeId: "p1", name: "Müller KFZ", address: "Leopoldstr. 1", phone: "+49 89 1", hasWebsite: false, rating: 4.5, photoRefs: [] },
    ];
    const source = new FakePlacesSource(results);
    const query = { region: "München", trade: "KFZ-Werkstatt", limit: 10 };
    expect(await source.search(query)).toEqual(results);
    expect(source.lastQuery).toEqual(query);
  });
});
