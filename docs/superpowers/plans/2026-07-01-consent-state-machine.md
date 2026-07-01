# Consent State Machine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the spec's central guardrail — "a business record cannot transition to `published` without a `Consent` record" — an enforced code invariant, not a policy note. Model the business pipeline as a state machine (`discovered -> previewed -> contacted -> consented -> published -> managed`, plus `declined`/`suppressed`) and back it with a store interface so the rule holds regardless of which storage backend is behind it.

**Architecture:** A pure `transition(record, action, context): BusinessRecord` function is the single place transitions are decided — it throws on any illegal transition, and specifically on `publish` without a prior `consent` action having been recorded. A `BusinessStore` interface persists records; an `InMemoryBusinessStore` (fully unit-tested) is the only implementation in this plan. A real Postgres/Supabase-backed store is a separate, later, explicitly-confirmed step (same reasoning as the Vercel deploy note in the preview-token-gating plan: provisioning a real Supabase project is an external-account action, not something to do autonomously).

**Tech Stack:** TypeScript, Zod, Vitest. No new runtime dependency.

## Global Constraints

(Same as prior plans: strict TypeScript, deterministic + unit-tested code, no placeholders, one commit per task minimum.)

---

### Task 1: Domain types — status, actions, records

**Files:**
- Create: `src/domain/pipeline.ts`
- Test: `src/domain/__tests__/pipeline.test.ts`

**Interfaces:**
- Produces:
  - `BUSINESS_STATUSES` (as const tuple) and type `BusinessStatus` = `"discovered" | "previewed" | "contacted" | "consented" | "published" | "managed" | "declined" | "suppressed"`.
  - `ACTIONS` (as const tuple) and type `Action` = `"preview" | "contact" | "consent" | "publish" | "decline" | "suppress" | "reactivate"`.
  - `BusinessRecordSchema` (Zod) / type `BusinessRecord`: `{ id: string; slug: string; status: BusinessStatus; consent: { method: string; grantedAt: string } | null; history: Array<{ action: Action; at: string }>; }`.

- [ ] **Step 1: Write the failing test**

`src/domain/__tests__/pipeline.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { BusinessRecordSchema, BUSINESS_STATUSES } from "@/domain/pipeline";

describe("BusinessRecordSchema", () => {
  it("accepts a freshly discovered record with no consent", () => {
    const record = {
      id: "b1",
      slug: "mueller-kfz",
      status: "discovered",
      consent: null,
      history: [],
    };
    expect(BusinessRecordSchema.parse(record).status).toBe("discovered");
  });

  it("accepts a published record with consent", () => {
    const record = {
      id: "b1",
      slug: "mueller-kfz",
      status: "published",
      consent: { method: "postal-reply", grantedAt: "2026-07-01T10:00:00.000Z" },
      history: [{ action: "consent", at: "2026-07-01T10:00:00.000Z" }],
    };
    expect(BusinessRecordSchema.parse(record).consent?.method).toBe("postal-reply");
  });

  it("exposes exactly the 8 known statuses", () => {
    expect(BUSINESS_STATUSES).toEqual([
      "discovered", "previewed", "contacted", "consented", "published", "managed", "declined", "suppressed",
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/domain/__tests__/pipeline.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/domain/pipeline.ts`**

```ts
import { z } from "zod";

export const BUSINESS_STATUSES = [
  "discovered",
  "previewed",
  "contacted",
  "consented",
  "published",
  "managed",
  "declined",
  "suppressed",
] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const ACTIONS = ["preview", "contact", "consent", "publish", "decline", "suppress", "reactivate"] as const;
export type Action = (typeof ACTIONS)[number];

export const ConsentSchema = z.object({
  method: z.string().min(1),
  grantedAt: z.string().min(1),
});

export const HistoryEntrySchema = z.object({
  action: z.enum(ACTIONS),
  at: z.string().min(1),
});

export const BusinessRecordSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  status: z.enum(BUSINESS_STATUSES),
  consent: ConsentSchema.nullable(),
  history: z.array(HistoryEntrySchema),
});

export type Consent = z.infer<typeof ConsentSchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;
export type BusinessRecord = z.infer<typeof BusinessRecordSchema>;
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/domain/__tests__/pipeline.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/domain/pipeline.ts src/domain/__tests__/pipeline.test.ts
git commit -m "feat: business pipeline domain types (status, actions, consent)"
```

---

### Task 2: The transition function (the enforced guardrail)

**Files:**
- Create: `src/pipeline/transition.ts`
- Test: `src/pipeline/__tests__/transition.test.ts`

**Interfaces:**
- Consumes: `BusinessRecord`, `Action`, `BusinessStatus` from `@/domain/pipeline`.
- Produces:
  - `class IllegalTransitionError extends Error`
  - `transition(record: BusinessRecord, action: Action, opts: { now: string; consentMethod?: string }): BusinessRecord` — pure, returns a new record, throws `IllegalTransitionError` on any disallowed move, and specifically for `publish` when `record.consent` is `null` regardless of current status.

- [ ] **Step 1: Write the failing test**

`src/pipeline/__tests__/transition.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { transition, IllegalTransitionError } from "@/pipeline/transition";
import type { BusinessRecord } from "@/domain/pipeline";

function record(overrides: Partial<BusinessRecord> = {}): BusinessRecord {
  return { id: "b1", slug: "mueller-kfz", status: "discovered", consent: null, history: [], ...overrides };
}

const NOW = "2026-07-01T10:00:00.000Z";

describe("transition", () => {
  it("walks the happy path from discovered to managed", () => {
    let r = record();
    r = transition(r, "preview", { now: NOW });
    expect(r.status).toBe("previewed");
    r = transition(r, "contact", { now: NOW });
    expect(r.status).toBe("contacted");
    r = transition(r, "consent", { now: NOW, consentMethod: "postal-reply" });
    expect(r.status).toBe("consented");
    expect(r.consent).toEqual({ method: "postal-reply", grantedAt: NOW });
    r = transition(r, "publish", { now: NOW });
    expect(r.status).toBe("published");
  });

  it("blocks publish without consent, even from an otherwise-plausible status", () => {
    const r = record({ status: "contacted" });
    expect(() => transition(r, "publish", { now: NOW })).toThrow(IllegalTransitionError);
    expect(() => transition(r, "publish", { now: NOW })).toThrow(/consent/i);
  });

  it("blocks publish even if consent was later revoked by moving to declined", () => {
    const consented = record({
      status: "consented",
      consent: { method: "postal-reply", grantedAt: NOW },
    });
    const declined = transition(consented, "decline", { now: NOW });
    expect(declined.status).toBe("declined");
    expect(() => transition(declined, "publish", { now: NOW })).toThrow(IllegalTransitionError);
  });

  it("rejects a transition not defined for the current status", () => {
    const r = record({ status: "discovered" });
    expect(() => transition(r, "publish", { now: NOW })).toThrow(IllegalTransitionError);
  });

  it("requires a consentMethod when recording consent", () => {
    const r = record({ status: "contacted" });
    expect(() => transition(r, "consent", { now: NOW })).toThrow(/consentMethod/);
  });

  it("appends every transition to history", () => {
    let r = record();
    r = transition(r, "preview", { now: NOW });
    r = transition(r, "contact", { now: NOW });
    expect(r.history.map((h) => h.action)).toEqual(["preview", "contact"]);
  });

  it("suppress and reactivate are always available (opt-out handling)", () => {
    const r = record({ status: "contacted" });
    const suppressed = transition(r, "suppress", { now: NOW });
    expect(suppressed.status).toBe("suppressed");
    const reactivated = transition(suppressed, "reactivate", { now: NOW });
    expect(reactivated.status).toBe("discovered");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/pipeline/__tests__/transition.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/pipeline/transition.ts`**

```ts
import type { Action, BusinessRecord, BusinessStatus } from "@/domain/pipeline";

export class IllegalTransitionError extends Error {}

const ALLOWED: Record<BusinessStatus, Partial<Record<Action, BusinessStatus>>> = {
  discovered: { preview: "previewed", suppress: "suppressed" },
  previewed: { contact: "contacted", suppress: "suppressed" },
  contacted: { consent: "consented", decline: "declined", suppress: "suppressed" },
  consented: { publish: "published", decline: "declined", suppress: "suppressed" },
  published: { suppress: "suppressed" },
  managed: { suppress: "suppressed" },
  declined: { reactivate: "discovered", suppress: "suppressed" },
  suppressed: { reactivate: "discovered" },
};

export function transition(
  record: BusinessRecord,
  action: Action,
  opts: { now: string; consentMethod?: string },
): BusinessRecord {
  if (action === "publish" && !record.consent) {
    throw new IllegalTransitionError(
      `cannot publish "${record.slug}": no consent has been recorded for this business`,
    );
  }
  if (action === "consent" && !opts.consentMethod) {
    throw new IllegalTransitionError(`cannot record consent for "${record.slug}": consentMethod is required`);
  }

  const nextStatus = ALLOWED[record.status]?.[action];
  if (!nextStatus) {
    throw new IllegalTransitionError(
      `illegal transition "${action}" from status "${record.status}" for "${record.slug}"`,
    );
  }

  return {
    ...record,
    status: nextStatus,
    consent:
      action === "consent" ? { method: opts.consentMethod!, grantedAt: opts.now } : record.consent,
    history: [...record.history, { action, at: opts.now }],
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/pipeline/__tests__/transition.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/pipeline/transition.ts src/pipeline/__tests__/transition.test.ts
git commit -m "feat: business pipeline transition function enforcing the consent gate"
```

---

### Task 3: Suppression list (checked before any outreach)

**Files:**
- Create: `src/pipeline/suppression-store.ts`
- Test: `src/pipeline/__tests__/suppression-store.test.ts`

**Interfaces:**
- Produces:
  - `interface SuppressionStore { isSuppressed(contact: string): Promise<boolean>; suppress(contact: string, reason: string): Promise<void>; }`
  - `class InMemorySuppressionStore implements SuppressionStore`.

- [ ] **Step 1: Write the failing test**

`src/pipeline/__tests__/suppression-store.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { InMemorySuppressionStore } from "@/pipeline/suppression-store";

describe("InMemorySuppressionStore", () => {
  it("is not suppressed by default", async () => {
    const store = new InMemorySuppressionStore();
    expect(await store.isSuppressed("owner@example.com")).toBe(false);
  });

  it("reports suppressed after suppress() is called, case-insensitively", async () => {
    const store = new InMemorySuppressionStore();
    await store.suppress("Owner@Example.com", "opted out");
    expect(await store.isSuppressed("owner@example.com")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/pipeline/__tests__/suppression-store.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/pipeline/suppression-store.ts`**

```ts
export interface SuppressionStore {
  isSuppressed(contact: string): Promise<boolean>;
  suppress(contact: string, reason: string): Promise<void>;
}

export class InMemorySuppressionStore implements SuppressionStore {
  private readonly entries = new Map<string, string>();

  async isSuppressed(contact: string): Promise<boolean> {
    return this.entries.has(contact.toLowerCase());
  }

  async suppress(contact: string, reason: string): Promise<void> {
    this.entries.set(contact.toLowerCase(), reason);
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/pipeline/__tests__/suppression-store.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/pipeline/suppression-store.ts src/pipeline/__tests__/suppression-store.test.ts
git commit -m "feat: suppression list store"
```

---

### Task 4: Business store interface + in-memory implementation

**Files:**
- Create: `src/pipeline/business-store.ts`
- Test: `src/pipeline/__tests__/business-store.test.ts`

**Interfaces:**
- Consumes: `BusinessRecord`, `Action` from `@/domain/pipeline`; `transition`, `IllegalTransitionError` from `@/pipeline/transition`.
- Produces:
  - `interface BusinessStore { get(id: string): Promise<BusinessRecord | null>; create(record: BusinessRecord): Promise<void>; apply(id: string, action: Action, opts: { now: string; consentMethod?: string }): Promise<BusinessRecord>; list(): Promise<BusinessRecord[]>; }`
  - `class InMemoryBusinessStore implements BusinessStore` — `apply` loads the record, calls `transition`, persists and returns the result; throws `IllegalTransitionError` unchanged (it is not caught/swallowed) and a plain `Error` if the id does not exist.

- [ ] **Step 1: Write the failing test**

`src/pipeline/__tests__/business-store.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { InMemoryBusinessStore } from "@/pipeline/business-store";
import { IllegalTransitionError } from "@/pipeline/transition";
import type { BusinessRecord } from "@/domain/pipeline";

const NOW = "2026-07-01T10:00:00.000Z";

function newRecord(): BusinessRecord {
  return { id: "b1", slug: "mueller-kfz", status: "discovered", consent: null, history: [] };
}

describe("InMemoryBusinessStore", () => {
  it("creates and retrieves a record", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    expect((await store.get("b1"))?.slug).toBe("mueller-kfz");
  });

  it("applies a legal action and persists the result", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    const updated = await store.apply("b1", "preview", { now: NOW });
    expect(updated.status).toBe("previewed");
    expect((await store.get("b1"))?.status).toBe("previewed");
  });

  it("propagates IllegalTransitionError for an illegal action without mutating the record", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    await expect(store.apply("b1", "publish", { now: NOW })).rejects.toThrow(IllegalTransitionError);
    expect((await store.get("b1"))?.status).toBe("discovered");
  });

  it("throws for an unknown id", async () => {
    const store = new InMemoryBusinessStore();
    await expect(store.apply("missing", "preview", { now: NOW })).rejects.toThrow(/missing/);
  });

  it("lists all created records", async () => {
    const store = new InMemoryBusinessStore();
    await store.create(newRecord());
    await store.create({ ...newRecord(), id: "b2", slug: "other-kfz" });
    expect((await store.list()).map((r) => r.id).sort()).toEqual(["b1", "b2"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/pipeline/__tests__/business-store.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/pipeline/business-store.ts`**

```ts
import type { Action, BusinessRecord } from "@/domain/pipeline";
import { transition } from "@/pipeline/transition";

export interface BusinessStore {
  get(id: string): Promise<BusinessRecord | null>;
  create(record: BusinessRecord): Promise<void>;
  apply(id: string, action: Action, opts: { now: string; consentMethod?: string }): Promise<BusinessRecord>;
  list(): Promise<BusinessRecord[]>;
}

export class InMemoryBusinessStore implements BusinessStore {
  private readonly records = new Map<string, BusinessRecord>();

  async get(id: string): Promise<BusinessRecord | null> {
    return this.records.get(id) ?? null;
  }

  async create(record: BusinessRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async apply(id: string, action: Action, opts: { now: string; consentMethod?: string }): Promise<BusinessRecord> {
    const existing = this.records.get(id);
    if (!existing) throw new Error(`no business record with id "${id}" (missing)`);
    const next = transition(existing, action, opts);
    this.records.set(id, next);
    return next;
  }

  async list(): Promise<BusinessRecord[]> {
    return [...this.records.values()];
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/pipeline/__tests__/business-store.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests pass (engine-core + qa-loop + preview-token-gating + this plan), no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/pipeline/business-store.ts src/pipeline/__tests__/business-store.test.ts
git commit -m "feat: business store interface + in-memory implementation"
```

---

### Task 5: Note on a real (Postgres/Supabase) store

No code task. `InMemoryBusinessStore` is process-local and not durable — fine for driving the pipeline logic and tests, not for real operation across restarts. A real store needs a **Supabase project the user provisions** (spec section 5: "Supabase + Postgres Auth"), which is an external-account action requiring their explicit go-ahead, same reasoning as the deferred Vercel deploy in the preview-token-gating plan. When ready: implement a `SupabaseBusinessStore implements BusinessStore` against the schema in spec section 4, apply the same `transition()` function so the guardrail logic is identical regardless of backend, and keep `InMemoryBusinessStore` for tests.

---

## Self-Review

**Spec coverage:** "Intake / consent gate (state machine)... Hard rule: no `published` without a `Consent` row. Enforced at the deploy step and DB constraint" (spec section 3, item 2) — Task 1 defines the statuses/actions exactly as listed in spec section 2 (`discovered -> previewed -> contacted -> consented -> published -> managed`, `+ declined, suppressed`); Task 2 is the enforced hard rule, proven by a test that blocks `publish` even from a plausible prior status and even after decline; Task 3 covers "Suppression list checked before every send" (spec section 3, item 7 / guardrail table); Task 4 wires it into a store so the rule survives real usage, not just a single call. The real DB backend is explicitly deferred with the same external-account reasoning already established for Vercel (Task 5 note), not silently skipped.

**Placeholder scan:** no TBD/TODO; every step has complete code or an exact command + expected output.

**Type consistency:** `BusinessRecord`/`Action`/`BusinessStatus` defined once in Task 1 (`@/domain/pipeline`) and consumed unchanged by `transition.ts` (Task 2) and `business-store.ts` (Task 4); `IllegalTransitionError` defined in Task 2, imported and asserted against unchanged in Task 4's tests.

**Out-of-scope (next plans, per spec section 9):** discovery (Places adapter), compliant outreach (review-and-click send, wired to the `consent`/`contact` actions and the suppression store built here), production deploy on `published`, CMS.
