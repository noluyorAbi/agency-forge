# Preview Token Gating Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the pre-consent `/preview/[slug]` route safe to link from outreach material: a business cannot view another business's preview by guessing/enumerating slugs, and the route stays unindexed. This is the local-safety half of "preview-deploy" (spec section 3, item 6); the actual push to a live Vercel project is a separate, explicitly-confirmed action (see Task 4 note) since it creates real external cloud resources.

**Architecture:** Each built site gets a random, unguessable token stored alongside its `PageModel` (but not inside the model that gets rendered). The preview route requires `?token=` to match before rendering; on any mismatch or missing site it returns the same 404 (no distinguishing signal). `robots.txt` disallows `/preview` as defense in depth alongside the existing per-page `noindex` metadata.

**Tech Stack:** Same as prior plans (Next.js, TypeScript, Vitest, Node `crypto`).

## Global Constraints

(Same as engine-core / qa-loop plans: strict TypeScript, deterministic + unit-tested except real network/browser calls, no placeholders, one commit per task minimum.)

---

### Task 1: Token store

**Files:**
- Create: `src/builder/preview-token-store.ts`
- Test: `src/builder/__tests__/preview-token-store.test.ts`

**Interfaces:**
- Produces:
  - `generateToken(): string` — a 32-hex-char random token (`crypto.randomBytes(16).toString("hex")`).
  - `writeToken(slug: string, token: string, dir?: string): void`
  - `readToken(slug: string, dir?: string): string | null` — `null` if no token file exists for the slug (distinct from a wrong token, which is a caller-side mismatch, not a store concern).
  - Reuses the same slug-safety guard as `site-store` (rejects any slug not matching `^[a-z0-9-]+$`) — this store is filename-keyed by slug too, same path-traversal exposure.

- [ ] **Step 1: Write the failing test**

`src/builder/__tests__/preview-token-store.test.ts`:
```ts
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateToken, writeToken, readToken } from "@/builder/preview-token-store";

let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("generateToken", () => {
  it("produces a 32-char hex token, different each call", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).toMatch(/^[a-f0-9]{32}$/);
    expect(a).not.toBe(b);
  });
});

describe("preview-token-store", () => {
  it("writes then reads back the same token", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-tok-"));
    const token = generateToken();
    writeToken("mueller-kfz", token, dir);
    expect(readToken("mueller-kfz", dir)).toBe(token);
  });

  it("returns null for a slug with no stored token", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-tok-"));
    expect(readToken("nonexistent", dir)).toBeNull();
  });

  it("rejects path-traversal slugs", () => {
    expect(() => readToken("../../etc/passwd")).toThrow(/invalid slug/);
    expect(() => writeToken("a/b", "x")).toThrow(/invalid slug/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/builder/__tests__/preview-token-store.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/builder/preview-token-store.ts`**

```ts
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const DEFAULT_TOKENS_DIR = ".forge/tokens";

const SLUG_RE = /^[a-z0-9-]+$/;

function assertSafeSlug(slug: string): void {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid slug: ${JSON.stringify(slug)}`);
}

export function generateToken(): string {
  return randomBytes(16).toString("hex");
}

export function writeToken(slug: string, token: string, dir: string = DEFAULT_TOKENS_DIR): void {
  assertSafeSlug(slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${slug}.token`), token, "utf8");
}

export function readToken(slug: string, dir: string = DEFAULT_TOKENS_DIR): string | null {
  assertSafeSlug(slug);
  const path = join(dir, `${slug}.token`);
  if (!existsSync(path)) return null;
  return readFileSync(path, "utf8").trim();
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/builder/__tests__/preview-token-store.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/builder/preview-token-store.ts src/builder/__tests__/preview-token-store.test.ts
git commit -m "feat: per-slug preview token store"
```

---

### Task 2: Token-gate the preview route + robots.txt

**Files:**
- Modify: `src/app/preview/[slug]/page.tsx`
- Create: `src/app/robots.ts`
- Modify: `scripts/build-site.ts` (generate + print the token)

**Interfaces:**
- Consumes: `readToken` from `@/builder/preview-token-store`.
- Produces: `/preview/[slug]?token=...` renders only on an exact token match; any mismatch (including no stored token, no query param, or wrong value) returns the existing `notFound()` 404. `robots.ts` returns a Next.js `MetadataRoute.Robots` disallowing `/preview`.

- [ ] **Step 1: Update the preview route**

```tsx
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { readSite } from "@/builder/site-store";
import { readToken } from "@/builder/preview-token-store";
import { renderSection } from "@/components/section-registry";
import type { PageModel } from "@/builder/page-model";

export const dynamic = "force-dynamic";
// Pre-consent preview: never index a business's mockup.
export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const { token } = await searchParams;

  const expected = readToken(slug);
  if (!expected || token !== expected) notFound();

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

- [ ] **Step 2: Create `src/app/robots.ts`**

```ts
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/preview" },
  };
}
```

- [ ] **Step 3: Update `scripts/build-site.ts` to generate and print the token**

Add the import:
```ts
import { generateToken, writeToken } from "@/builder/preview-token-store";
```

Replace the final console block:
```ts
  const out = writeSite(model);
  mkdirSync(join(".forge/qa", input.slug), { recursive: true });
  writeFileSync(join(".forge/qa", input.slug, "report.json"), JSON.stringify({ ...report, spec }, null, 2));

  const token = generateToken();
  writeToken(input.slug, token);

  console.log(`built ${input.slug} -> ${out}`);
  console.log(`qa: pass=${report.pass} iterations=${report.iterations} issues=${report.issues.length}`);
  console.log(`preview: ${previewBase}/preview/${input.slug}?token=${token}`);
```

- [ ] **Step 4: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all prior tests pass (nothing else references the old un-tokened preview URL format in a way that breaks); no type errors.

- [ ] **Step 5: End-to-end check — correct token succeeds, wrong/missing token 404s**

Run:
```bash
rm -rf .forge
pnpm dev > /tmp/forge-dev3.log 2>&1 &
sleep 4
FORGE_FAKE=1 pnpm build-site examples/mueller-kfz.json
TOKEN=$(cat .forge/tokens/mueller-kfz.token)
echo "--- correct token ---"
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/preview/mueller-kfz?token=$TOKEN"
echo "--- wrong token ---"
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/preview/mueller-kfz?token=wrong"
echo "--- no token ---"
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/preview/mueller-kfz"
echo "--- robots.txt ---"
curl -s "http://localhost:3000/robots.txt"
kill %1
```
Expected: `200`, `404`, `404`, and a robots body containing `Disallow: /preview`.

- [ ] **Step 6: Commit**

```bash
git add src/app/preview/\[slug\]/page.tsx src/app/robots.ts scripts/build-site.ts
git commit -m "feat: token-gate the preview route, add robots disallow"
```

---

### Task 3: Note on live Vercel deployment (not executed in this plan)

No code task. Actually deploying this app to a Vercel project (`vercel link` / `vercel deploy`) creates a real external resource under the user's account and is out of scope for autonomous execution — it requires their Vercel login and explicit go-ahead per the standing risk-confirmation rule. When the user is ready: `vercel link`, then `vercel deploy --prod=false` for a preview deployment (naturally private-by-default under Vercel's preview-deployment protection), promote to a real domain only after a business has consented (spec section 2, consent gate).

---

## Self-Review

**Spec coverage:** "Preview-deploy: deploys to a private, noindex, token-gated URL" — token-gating (Tasks 1-2) and noindex (already present, reinforced with `robots.ts`) are both real now. The Vercel-hosting half is explicitly deferred to a real, confirmed action (Task 3 note), consistent with not taking hard-to-reverse external actions without confirmation.

**Placeholder scan:** no TBD/TODO; every step has complete code or an exact command + expected output.

**Type consistency:** `readToken`/`writeToken`/`generateToken` signatures defined once in Task 1 and consumed unchanged by the route and CLI in Task 2.
