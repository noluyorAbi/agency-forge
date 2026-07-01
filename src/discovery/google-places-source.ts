import type { PlacesQuery, PlaceResult, PlacesSource } from "@/discovery/places-source";

interface GoogleTextSearchPlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  rating?: number;
  websiteUri?: string;
  photos?: Array<{ name: string }>;
}

export class GooglePlacesSource implements PlacesSource {
  constructor(private readonly apiKey = process.env.GOOGLE_PLACES_API_KEY) {
    if (!this.apiKey) throw new Error("GOOGLE_PLACES_API_KEY is not set");
  }

  async search(query: PlacesQuery): Promise<PlaceResult[]> {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": this.apiKey!,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.rating,places.websiteUri,places.photos",
      },
      body: JSON.stringify({
        textQuery: `${query.trade} in ${query.region}`,
        maxResultCount: Math.min(query.limit, 20),
      }),
    });
    if (!res.ok) throw new Error(`Google Places search failed: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as { places?: GoogleTextSearchPlace[] };

    return (data.places ?? []).map((p): PlaceResult => ({
      placeId: p.id,
      name: p.displayName?.text ?? "Unbekannt",
      address: p.formattedAddress ?? "",
      phone: p.nationalPhoneNumber ?? null,
      hasWebsite: Boolean(p.websiteUri),
      rating: p.rating ?? null,
      photoRefs: (p.photos ?? []).map((photo) => photo.name),
    }));
  }
}
