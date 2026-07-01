import type { PlacesQuery, PlaceResult, PlacesSource } from "@/discovery/places-source";

export class FakePlacesSource implements PlacesSource {
  public lastQuery: PlacesQuery | undefined;
  constructor(private readonly results: PlaceResult[]) {}
  async search(query: PlacesQuery): Promise<PlaceResult[]> {
    this.lastQuery = query;
    return this.results;
  }
}
