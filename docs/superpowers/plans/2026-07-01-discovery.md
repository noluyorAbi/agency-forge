# Discovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Given a region + trade, produce a deduplicated list of candidate `BusinessRecord`s (status `discovered`) for businesses that plausibly have no website, from a lawful, rate-limited source — without silently building/publishing anything for them (that only happens later, after consent, per the pipeline built in the prior plan).

**Architecture:** A `PlacesSource` interface (`search(query) -> PlaceResult[]`) isolates the discovery logic from any specific provider. `FakePlacesSource` drives tests. `GooglePlacesSource` is the real adapter — like `AnthropicProvider`/Vercel/Supabase before it, calling Google's API costs real money and needs the user's own API key/billing, so it is scaffolded but not exercised live in this plan. `runDiscovery` is the pure orchestration: filter out businesses that already have a website, dedup against place IDs already seen, slugify names into `BusinessRecord.slug`, and hand back fresh `discovered` records ready for `BusinessStore.create`.

**Tech Stack:** TypeScript, Zod, Vitest. No new runtime dependency for the fake path; `GooglePlacesSource` uses the built-in `fetch`.

## Global Constraints

(Same as prior plans: strict TypeScript, deterministic + unit-tested except the real network adapter, no placeholders, one commit per task minimum. Market/locale: München, Germany — discovery queries default to German region/trade terms.)

---

### Task 1: Slugify

**Files:**
- Create: `src/discovery/slugify.ts`
- Test: `src/discovery/__tests__/slugify.test.ts`

**Interfaces:**
- Produces: `slugify(name: string): string` — lowercase, German-umlaut transliteration (ä→ae, ö→oe, ü→ue, ß→ss), strips everything outside `[a-z0-9-]`, collapses repeated `-`, trims leading/trailing `-`.

- [ ] **Step 1: Write the failing test**

`src/discovery/__tests__/slugify.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { slugify } from "@/discovery/slugify";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Driveway Garage")).toBe("driveway-garage");
  });
  it("transliterates German umlauts and sharp s", () => {
    expect(slugify("Müller KFZ-Werkstatt")).toBe("mueller-kfz-werkstatt");
    expect(slugify("Straße Café")).toBe("strasse-cafe");
  });
  it("strips punctuation and collapses repeated hyphens", () => {
    expect(slugify("Klaus & Söhne GmbH!!")).toBe("klaus-soehne-gmbh");
  });
  it("produces a slug matching the BusinessRecord slug pattern", () => {
    expect(slugify("Müller KFZ-Werkstatt")).toMatch(/^[a-z0-9-]+$/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/discovery/__tests__/slugify.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/discovery/slugify.ts`**

```ts
const TRANSLITERATIONS: Record<string, string> = {
  ä: "ae", ö: "oe", ü: "ue", ß: "ss",
  Ä: "ae", Ö: "oe", Ü: "ue",
};

export function slugify(name: string): string {
  const transliterated = name
    .split("")
    .map((ch) => TRANSLITERATIONS[ch] ?? ch)
    .join("");
  return transliterated
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/discovery/__tests__/slugify.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/discovery/slugify.ts src/discovery/__tests__/slugify.test.ts
git commit -m "feat: slugify business names for discovery candidates"
```

---

### Task 2: PlacesSource interface + fake

**Files:**
- Create: `src/discovery/places-source.ts`
- Create: `src/discovery/fake-places-source.ts`
- Test: `src/discovery/__tests__/fake-places-source.test.ts`

**Interfaces:**
- Produces:
  - `interface PlacesQuery { region: string; trade: string; limit: number; }`
  - `interface PlaceResult { placeId: string; name: string; address: string; phone: string | null; hasWebsite: boolean; rating: number | null; photoRefs: string[]; }`
  - `interface PlacesSource { search(query: PlacesQuery): Promise<PlaceResult[]>; }`
  - `class FakePlacesSource implements PlacesSource` (returns a fixed, injected array; records the last query it was called with).

- [ ] **Step 1: Write the failing test**

`src/discovery/__tests__/fake-places-source.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/discovery/__tests__/fake-places-source.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/discovery/places-source.ts`**

```ts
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
```

- [ ] **Step 4: Implement `src/discovery/fake-places-source.ts`**

```ts
import type { PlacesQuery, PlaceResult, PlacesSource } from "@/discovery/places-source";

export class FakePlacesSource implements PlacesSource {
  public lastQuery: PlacesQuery | undefined;
  constructor(private readonly results: PlaceResult[]) {}
  async search(query: PlacesQuery): Promise<PlaceResult[]> {
    this.lastQuery = query;
    return this.results;
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm vitest run src/discovery/__tests__/fake-places-source.test.ts`
Expected: PASS (1 test).

- [ ] **Step 6: Commit**

```bash
git add src/discovery/places-source.ts src/discovery/fake-places-source.ts src/discovery/__tests__/fake-places-source.test.ts
git commit -m "feat: places source interface + fake implementation"
```

---

### Task 3: runDiscovery — filter, dedup, slugify, produce candidates

**Files:**
- Create: `src/discovery/run-discovery.ts`
- Test: `src/discovery/__tests__/run-discovery.test.ts`

**Interfaces:**
- Consumes: `PlacesSource`, `PlaceResult`, `PlacesQuery` from `@/discovery/places-source`; `slugify` from `@/discovery/slugify`; `BusinessRecord` from `@/domain/pipeline`.
- Produces:
  - `interface DiscoveryCandidate { record: BusinessRecord; source: PlaceResult; }`
  - `async function runDiscovery(query: PlacesQuery, source: PlacesSource, opts: { seenPlaceIds: Set<string>; idFor: (placeId: string) => string; now: string; }): Promise<DiscoveryCandidate[]>` — calls `source.search`, drops results where `hasWebsite` is `true`, drops results whose `placeId` is already in `opts.seenPlaceIds` (and mutates that set with the new ones so a repeated call doesn't re-yield them), and for each survivor builds a fresh `BusinessRecord` (`status: "discovered"`, `consent: null`, `history: []`, `slug: slugify(name)`, deduplicating slug collisions by suffixing `-2`, `-3`, ...).

- [ ] **Step 1: Write the failing test**

`src/discovery/__tests__/run-discovery.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { runDiscovery } from "@/discovery/run-discovery";
import { FakePlacesSource } from "@/discovery/fake-places-source";
import type { PlaceResult } from "@/discovery/places-source";

const NOW = "2026-07-01T10:00:00.000Z";

function place(overrides: Partial<PlaceResult> = {}): PlaceResult {
  return {
    placeId: "p1", name: "Müller KFZ", address: "Leopoldstr. 1", phone: "+49 89 1",
    hasWebsite: false, rating: 4.5, photoRefs: [], ...overrides,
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/discovery/__tests__/run-discovery.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/discovery/run-discovery.ts`**

```ts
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/discovery/__tests__/run-discovery.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests pass (engine-core + qa-loop + preview-token-gating + consent-state-machine + this plan), no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/discovery/run-discovery.ts src/discovery/__tests__/run-discovery.test.ts
git commit -m "feat: discovery orchestrator — filter has-website, dedup, slugify, build candidates"
```

---

### Task 4: Google Places adapter (real, not exercised live)

**Files:**
- Create: `src/discovery/google-places-source.ts`

**Interfaces:**
- Consumes: `PlacesSource`, `PlacesQuery`, `PlaceResult` from `@/discovery/places-source`.
- Produces: `class GooglePlacesSource implements PlacesSource` using the Places API (Text Search + Place Details for the `website` field, since Text Search alone doesn't return it).

This class is **not unit-tested** in this plan (same rationale as `AnthropicProvider`/`AnthropicVisionProvider`: it is a thin real-network adapter). Exercising it for real requires a **Google Cloud project with the Places API enabled and billing on**, which is an external-account action the user must set up and explicitly trigger — same reasoning as the deferred Vercel deploy and Supabase store. Do not run this against a real API key without the user's go-ahead, since Places API calls are billed per-request.

- [ ] **Step 1: Implement `src/discovery/google-places-source.ts`**

```ts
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
```

- [ ] **Step 2: Run the full suite + typecheck (this file adds no tests, confirms nothing else broke)**

Run: `pnpm test && pnpm typecheck`
Expected: all tests still pass, no type errors.

- [ ] **Step 3: Commit**

```bash
git add src/discovery/google-places-source.ts
git commit -m "feat: google places adapter (real, requires user-provided API key + billing)"
```

---

## Self-Review

**Spec coverage:** "Discovery worker: In: {region, trade, limit}. Out: candidate Business records... Lawful source adapter interface (PlacesSource); v1 impl = Google Places. Rate-limited, dedup, store source+timestamp." — the interface, fake, and orchestrator (Tasks 1-3) cover query shape, filtering to no-website candidates, and dedup; the real Google adapter (Task 4) is scaffolded per spec but deliberately not run live without the user's own API key/billing, consistent with every other external-account dependency in this project (Anthropic key, Vercel, Supabase). "Rate-limited" and "store source+timestamp" (the `SourceFact` provenance table in spec section 4) are intentionally left to the still-pending real-store plan (Task 5 of the consent-state-machine plan) — provenance persistence needs a durable store, which doesn't exist yet; recording it in the in-memory store would be a no-op that gives false confidence, so it is not stubbed here.

**Placeholder scan:** no TBD/TODO; every step has complete code or an exact command + expected output.

**Type consistency:** `PlacesQuery`/`PlaceResult`/`PlacesSource` defined once in Task 2 and consumed unchanged by `FakePlacesSource` (Task 2), `runDiscovery` (Task 3), and `GooglePlacesSource` (Task 4). `BusinessRecord` reused unchanged from `@/domain/pipeline` (prior plan) — `runDiscovery` produces records with `status: "discovered"` and `consent: null`, matching the shape `transition()` already expects.

**Out-of-scope (next plans, per spec section 9):** wiring discovery output into a durable `BusinessStore` + `SourceFact` provenance (needs the real Supabase store), compliant outreach (review-and-click, consumes `contacted`/`consent` actions and the suppression store already built), production deploy on `published`, CMS.
