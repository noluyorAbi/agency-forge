import type { PlacesQuery, PlacesSource, PlaceResult } from "@/discovery/places-source";
import { slugify } from "@/discovery/slugify";
import type { BusinessRecord } from "@/domain/pipeline";

export interface DiscoveryCandidate {
  record: BusinessRecord;
  source: PlaceResult;
}

export interface RunDiscoveryOpts {
  seenPlaceIds: Set<string>;
  idFor: (placeId: string) => string;
  now: string;
}

export async function runDiscovery(
  query: PlacesQuery,
  source: PlacesSource,
  opts: RunDiscoveryOpts,
): Promise<DiscoveryCandidate[]> {
  const results = await source.search(query);
  const survivors = results.filter((r) => !r.hasWebsite && !opts.seenPlaceIds.has(r.placeId));

  const usedSlugs = new Set<string>();
  const candidates: DiscoveryCandidate[] = [];

  for (const place of survivors) {
    opts.seenPlaceIds.add(place.placeId);

    const base = slugify(place.name);
    let slug = base;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(slug);

    const record: BusinessRecord = {
      id: opts.idFor(place.placeId),
      slug,
      status: "discovered",
      consent: null,
      history: [],
    };
    candidates.push({ record, source: place });
  }

  return candidates;
}
