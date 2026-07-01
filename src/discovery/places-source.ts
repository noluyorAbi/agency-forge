export interface PlacesQuery {
  region: string;
  trade: string;
  limit: number;
}

export interface PlaceResult {
  placeId: string;
  name: string;
  address: string;
  phone: string | null;
  hasWebsite: boolean;
  rating: number | null;
  photoRefs: string[];
}

export interface PlacesSource {
  search(query: PlacesQuery): Promise<PlaceResult[]>;
}
