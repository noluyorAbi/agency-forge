# Production Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a business is consented and its record transitions to `published`, actually make the site publicly reachable (indexed, no token) — and make that reachability strictly follow the pipeline's status, not a separate, driftable flag. Symmetrically, if a published business is later suppressed (opt-out / takedown), the public site must come down. Real custom-domain/Vercel-project provisioning per business is deferred (external account, same reasoning as every prior deferred integration); this plan builds the part that's safe and correct to do locally right now.

**Architecture:** `PublishedSiteStore` is a tiny filesystem marker (mirrors `preview-token-store`'s shape) recording which slugs are currently public. `promoteToProduction()` calls the existing `businesses.apply(id, "publish", ...)` — which already enforces the consent guardrail via `transition()` — and only marks the slug published if that succeeds, so there is no way to mark a slug public without the state machine agreeing. `demoteFromProduction()` is the mirror image for `suppress`. A new `/site/[slug]` route serves published sites publicly (indexable, unlike `/preview/[slug]`), gated purely on `isPublished(slug)`.

**Tech Stack:** Same as prior plans (Next.js, TypeScript, Vitest). No new dependency.

## Global Constraints

(Same as prior plans: strict TypeScript, deterministic + unit-tested except real external calls, no placeholders, one commit per task minimum.)

---

### Task 1: Published-site store

**Files:**
- Create: `src/builder/published-site-store.ts`
- Test: `src/builder/__tests__/published-site-store.test.ts`

**Interfaces:**
- Produces:
  - `markPublished(slug: string, dir?: string): void`
  - `isPublished(slug: string, dir?: string): boolean`
  - `unpublish(slug: string, dir?: string): void` — safe to call even if never published (no-op, no throw).
  - Reuses the same `^[a-z0-9-]+$` slug guard as `site-store`/`preview-token-store`.

- [ ] **Step 1: Write the failing test**

`src/builder/__tests__/published-site-store.test.ts`:
```ts
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { markPublished, isPublished, unpublish } from "@/builder/published-site-store";

let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("published-site-store", () => {
  it("is not published by default", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    expect(isPublished("mueller-kfz", dir)).toBe(false);
  });

  it("reports published after markPublished", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    markPublished("mueller-kfz", dir);
    expect(isPublished("mueller-kfz", dir)).toBe(true);
  });

  it("reports not published after unpublish", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    markPublished("mueller-kfz", dir);
    unpublish("mueller-kfz", dir);
    expect(isPublished("mueller-kfz", dir)).toBe(false);
  });

  it("unpublish on a never-published slug is a safe no-op", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    expect(() => unpublish("never-published", dir)).not.toThrow();
  });

  it("rejects path-traversal slugs", () => {
    expect(() => isPublished("../../etc/passwd")).toThrow(/invalid slug/);
    expect(() => markPublished("a/b")).toThrow(/invalid slug/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/builder/__tests__/published-site-store.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/builder/published-site-store.ts`**

```ts
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export const DEFAULT_PUBLISHED_DIR = ".forge/published";

const SLUG_RE = /^[a-z0-9-]+$/;

function assertSafeSlug(slug: string): void {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid slug: ${JSON.stringify(slug)}`);
}

function markerPath(slug: string, dir: string): string {
  return join(dir, `${slug}.published`);
}

export function markPublished(slug: string, dir: string = DEFAULT_PUBLISHED_DIR): void {
  assertSafeSlug(slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(markerPath(slug, dir), "", "utf8");
}

export function isPublished(slug: string, dir: string = DEFAULT_PUBLISHED_DIR): boolean {
  assertSafeSlug(slug);
  return existsSync(markerPath(slug, dir));
}

export function unpublish(slug: string, dir: string = DEFAULT_PUBLISHED_DIR): void {
  assertSafeSlug(slug);
  const path = markerPath(slug, dir);
  if (existsSync(path)) unlinkSync(path);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/builder/__tests__/published-site-store.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/builder/published-site-store.ts src/builder/__tests__/published-site-store.test.ts
git commit -m "feat: published-site marker store"
```

---

### Task 2: promoteToProduction / demoteFromProduction

**Files:**
- Create: `src/pipeline/promote-to-production.ts`
- Test: `src/pipeline/__tests__/promote-to-production.test.ts`

**Interfaces:**
- Consumes: `BusinessStore` from `@/pipeline/business-store`; `IllegalTransitionError` from `@/pipeline/transition`; `markPublished`, `unpublish` from `@/builder/published-site-store`.
- Produces:
  - `async function promoteToProduction(businesses: BusinessStore, id: string, slug: string, now: string): Promise<BusinessRecord>` — calls `businesses.apply(id, "publish", { now })` first; only on success calls `markPublished(slug)`; the consent guardrail already enforced by `transition()` means an unconsented business can never reach `markPublished` — this function adds no bypass, it only wires success through.
  - `async function demoteFromProduction(businesses: BusinessStore, id: string, slug: string, now: string): Promise<BusinessRecord>` — calls `businesses.apply(id, "suppress", { now })`, then always calls `unpublish(slug)` (even if the business wasn't published — `unpublish` is a safe no-op), so a takedown always clears the public marker regardless of prior state.

- [ ] **Step 1: Write the failing test**

`src/pipeline/__tests__/promote-to-production.test.ts`:
```ts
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
    id: "b1", slug: "mueller-kfz", status: "consented",
    consent: { method: "postal-reply", grantedAt: NOW }, history: [],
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/pipeline/__tests__/promote-to-production.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/pipeline/promote-to-production.ts`**

```ts
import type { BusinessRecord } from "@/domain/pipeline";
import type { BusinessStore } from "@/pipeline/business-store";
import { markPublished, unpublish } from "@/builder/published-site-store";

export interface PromoteOpts {
  dir?: string;
}

export async function promoteToProduction(
  businesses: BusinessStore,
  id: string,
  slug: string,
  now: string,
  opts: PromoteOpts = {},
): Promise<BusinessRecord> {
  const record = await businesses.apply(id, "publish", { now });
  markPublished(slug, opts.dir);
  return record;
}

export async function demoteFromProduction(
  businesses: BusinessStore,
  id: string,
  slug: string,
  now: string,
  opts: PromoteOpts = {},
): Promise<BusinessRecord> {
  const record = await businesses.apply(id, "suppress", { now });
  unpublish(slug, opts.dir);
  return record;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/pipeline/__tests__/promote-to-production.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/pipeline/promote-to-production.ts src/pipeline/__tests__/promote-to-production.test.ts
git commit -m "feat: promote/demote production status, wired to the consent guardrail"
```

---

### Task 3: Public `/site/[slug]` route

**Files:**
- Create: `src/app/site/[slug]/page.tsx`
- Modify: `src/app/robots.ts`

**Interfaces:**
- Consumes: `isPublished` from `@/builder/published-site-store`; `readSite` from `@/builder/site-store`; `renderSection` from `@/components/section-registry`.
- Produces: `/site/[slug]` renders the built site (no token required) only if `isPublished(slug)` is true, else 404; unlike `/preview/[slug]` this route has no `noindex` metadata — it's meant to be crawled once live. `robots.ts` keeps disallowing `/preview` but does not disallow `/site`.

- [ ] **Step 1: Implement `src/app/site/[slug]/page.tsx`**

```tsx
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { readSite } from "@/builder/site-store";
import { isPublished } from "@/builder/published-site-store";
import { renderSection } from "@/components/section-registry";
import type { PageModel } from "@/builder/page-model";

export const dynamic = "force-dynamic";

export default async function PublicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isPublished(slug)) notFound();

  let model: PageModel | null = null;
  try {
    model = readSite(slug);
  } catch {
    notFound();
  }
  return (
    <main style={model!.cssVars as CSSProperties}>
      {model!.sections.map((s) => renderSection(s))}
    </main>
  );
}
```

- [ ] **Step 2: Confirm `robots.ts` still only disallows `/preview`**

Read `src/app/robots.ts` — no change needed if it already reads exactly:
```ts
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/preview" },
  };
}
```
(It does, from the preview-token-gating plan — `/site` was never added to the disallow list, so it is implicitly crawlable, which is correct for a published site.)

- [ ] **Step 3: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests pass, no type errors.

- [ ] **Step 4: End-to-end check — publish, verify /site/[slug] 200s and /preview 404s the same slug once demoted**

Run:
```bash
rm -rf .forge
pnpm dev > /tmp/forge-dev4.log 2>&1 &
sleep 4
FORGE_FAKE=1 pnpm build-site examples/mueller-kfz.json
pnpm tsx -e "
import { InMemoryBusinessStore } from './src/pipeline/business-store.ts';
import { promoteToProduction, demoteFromProduction } from './src/pipeline/promote-to-production.ts';
const businesses = new InMemoryBusinessStore();
await businesses.create({ id: 'b1', slug: 'mueller-kfz', status: 'consented', consent: { method: 'postal-reply', grantedAt: 'x' }, history: [] });
await promoteToProduction(businesses, 'b1', 'mueller-kfz', 'x');
console.log('published');
"
echo "--- /site before demote ---"
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/site/mueller-kfz"
pnpm tsx -e "
import { unpublish } from './src/builder/published-site-store.ts';
unpublish('mueller-kfz');
"
echo "--- /site after unpublish ---"
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/site/mueller-kfz"
kill %1
```
Expected: `200` then `404`.

- [ ] **Step 5: Commit**

```bash
git add "src/app/site/[slug]/page.tsx"
git commit -m "feat: public /site/[slug] route gated on published-site marker"
```

---

### Task 4: Note on real custom-domain provisioning

No code task. `/site/[slug]` on the shared app domain is the correct, safe default for "the site is now public" — it satisfies the spec's promote-on-consent requirement without any external action. Giving each business its own custom domain (e.g. mapping `driveway-garage.com` to this route) requires **Vercel domain configuration under the user's account** — DNS changes and a real project, an external, hard-to-reverse action needing their explicit go-ahead, consistent with the Vercel-deploy note in the preview-token-gating plan and the Supabase note in the consent-state-machine plan. When ready: `vercel domains add <domain>`, then a rewrite/redirect from that domain to `/site/<slug>`.

---

## Self-Review

**Spec coverage:** "Production deploy (post-consent): On consented, promote preview to production, custom domain, public" (spec section 3, item 8) — Task 1-2 implement "promote to production" as a guardrail-respecting operation (never marks public without `transition()` agreeing, proven by the no-consent test), Task 3 makes it actually publicly reachable and crawlable (the opposite of the preview route's `noindex`), Task 4 defers only the "custom domain" part, which is genuinely external. Symmetric takedown (`demoteFromProduction`) directly serves the GDPR guardrail from spec section 2 ("Honor takedown → hard delete" — this is the reachability half of that; data deletion itself was already out of scope for every prior plan and remains so).

**Placeholder scan:** no TBD/TODO; every step has complete code or an exact command + expected output.

**Type consistency:** `markPublished`/`isPublished`/`unpublish` signatures defined once in Task 1 and consumed unchanged by `promote-to-production.ts` (Task 2) and the public route (Task 3). `promoteToProduction`/`demoteFromProduction` reuse `BusinessStore`/`IllegalTransitionError` unchanged from the consent-state-machine plan.

**Out-of-scope (next plan, per spec section 9):** the plain-English CMS (owner edits content → diff/PR → preview → deploy) — the last major piece from spec section 3, item 9, and the recurring-revenue product.
