# Outreach Review-and-Click Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the outreach mechanism resolved in spec section 2a: everything about a first-contact message is auto-prepared (draft text, real business details, the private preview link), but nothing leaves without a human explicitly approving it — no automatic send, ever. Default channel is postal (lawful in Germany without prior consent); email is only used once a business has opted in via the preview page. This is the piece that finally connects discovery → build → QA → preview → this plan's approval gate → the consent state machine already built.

**Architecture:** A pure `draftOutreach()` builds an `OutreachDraft` (German copy, real details, the token-gated preview URL) and always starts in `pending_approval`. An `OutreachQueue` holds drafts and enforces the state machine (`pending_approval -> approved -> sent`, or `-> rejected`), checking the `SuppressionStore` (built in the consent-state-machine plan) before a draft can even be enqueued. `approveAndContact()` is the one place a human's "yes, send this" click is allowed to also move the linked `BusinessRecord` from `previewed` to `contacted` in the pipeline — both succeed together or neither does. Real dispatch (an actual email API call) is a separate, deferred `OutreachChannel` adapter, same reasoning as every other external-account dependency in this project.

**Tech Stack:** TypeScript, Zod, Vitest. `ResendEmailChannel` uses the `resend` package (added as a dependency but not exercised live without `RESEND_API_KEY`).

## Global Constraints

(Same as prior plans: strict TypeScript, deterministic + unit-tested except the real channel adapter, no placeholders, one commit per task minimum. Market/locale: München, Germany — copy is German; default channel is postal per spec section 2a, not email.)

---

### Task 1: Outreach domain schema

**Files:**
- Create: `src/domain/outreach.ts`
- Test: `src/domain/__tests__/outreach.test.ts`

**Interfaces:**
- Produces:
  - `OUTREACH_CHANNELS` (`["postal", "email"]`) / type `OutreachChannel`.
  - `OUTREACH_STATUSES` (`["pending_approval", "approved", "sent", "rejected"]`) / type `OutreachStatus`.
  - `OutreachDraftSchema` (Zod) / type `OutreachDraft`: `{ id, businessId, slug, channel, contact, subject, body, previewUrl, status, createdAt, decidedAt: string | null }`.

- [ ] **Step 1: Write the failing test**

`src/domain/__tests__/outreach.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { OutreachDraftSchema, OUTREACH_CHANNELS, OUTREACH_STATUSES } from "@/domain/outreach";

describe("OutreachDraftSchema", () => {
  it("accepts a freshly drafted postal outreach", () => {
    const draft = {
      id: "o1",
      businessId: "b1",
      slug: "mueller-kfz",
      channel: "postal",
      contact: "Leopoldstr. 1, 80802 München",
      subject: "Ihre neue Website",
      body: "Sehr geehrte Damen und Herren, ...",
      previewUrl: "http://localhost:3000/preview/mueller-kfz?token=abc123",
      status: "pending_approval",
      createdAt: "2026-07-01T10:00:00.000Z",
      decidedAt: null,
    };
    expect(OutreachDraftSchema.parse(draft).status).toBe("pending_approval");
  });

  it("exposes exactly the known channels and statuses", () => {
    expect(OUTREACH_CHANNELS).toEqual(["postal", "email"]);
    expect(OUTREACH_STATUSES).toEqual(["pending_approval", "approved", "sent", "rejected"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/domain/__tests__/outreach.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/domain/outreach.ts`**

```ts
import { z } from "zod";

export const OUTREACH_CHANNELS = ["postal", "email"] as const;
export type OutreachChannel = (typeof OUTREACH_CHANNELS)[number];

export const OUTREACH_STATUSES = ["pending_approval", "approved", "sent", "rejected"] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const OutreachDraftSchema = z.object({
  id: z.string().min(1),
  businessId: z.string().min(1),
  slug: z.string().min(1),
  channel: z.enum(OUTREACH_CHANNELS),
  contact: z.string().min(1),
  subject: z.string().min(1),
  body: z.string().min(1),
  previewUrl: z.string().url(),
  status: z.enum(OUTREACH_STATUSES),
  createdAt: z.string().min(1),
  decidedAt: z.string().min(1).nullable(),
});

export type OutreachDraft = z.infer<typeof OutreachDraftSchema>;
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/domain/__tests__/outreach.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/domain/outreach.ts src/domain/__tests__/outreach.test.ts
git commit -m "feat: outreach draft domain schema (channels, statuses)"
```

---

### Task 2: draftOutreach — auto-prepare the full package

**Files:**
- Create: `src/outreach/draft-outreach.ts`
- Test: `src/outreach/__tests__/draft-outreach.test.ts`

**Interfaces:**
- Consumes: `BusinessRecord` from `@/domain/pipeline`; `BusinessContent` from `@/domain/business`; `OutreachDraft`, `OutreachChannel` from `@/domain/outreach`.
- Produces: `draftOutreach(params: { id: string; record: BusinessRecord; content: BusinessContent; contact: string; previewUrl: string; channel?: OutreachChannel; now: string; }): OutreachDraft` — defaults `channel` to `"postal"` (the lawful-without-consent default per spec section 2a), always starts `status: "pending_approval"`, body references the real business name/trade/city and the preview URL, German copy.

- [ ] **Step 1: Write the failing test**

`src/outreach/__tests__/draft-outreach.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { draftOutreach } from "@/outreach/draft-outreach";
import type { BusinessRecord } from "@/domain/pipeline";
import type { BusinessContent } from "@/domain/business";

const record: BusinessRecord = { id: "b1", slug: "mueller-kfz", status: "previewed", consent: null, history: [] };
const content: BusinessContent = {
  name: "Müller KFZ-Werkstatt", trade: "KFZ-Werkstatt", city: "München", tagline: "Ihre Werkstatt in Schwabing",
  about: "Seit 1998.", services: [{ name: "Inspektion", description: "Nach Vorgabe." }],
  phone: "+49 89 1234567", address: "Leopoldstr. 1, 80802 München",
};
const NOW = "2026-07-01T10:00:00.000Z";
const previewUrl = "http://localhost:3000/preview/mueller-kfz?token=abc123";

describe("draftOutreach", () => {
  it("defaults to the postal channel", () => {
    const draft = draftOutreach({ id: "o1", record, content, contact: content.address, previewUrl, now: NOW });
    expect(draft.channel).toBe("postal");
    expect(draft.status).toBe("pending_approval");
    expect(draft.decidedAt).toBeNull();
  });

  it("references the real business name, trade, and the preview link in the body", () => {
    const draft = draftOutreach({ id: "o1", record, content, contact: content.address, previewUrl, now: NOW });
    expect(draft.body).toContain("Müller KFZ-Werkstatt");
    expect(draft.body).toContain(previewUrl);
  });

  it("allows an explicit email channel for post-opt-in follow-up", () => {
    const draft = draftOutreach({
      id: "o2", record, content, contact: "owner@example.com", previewUrl, channel: "email", now: NOW,
    });
    expect(draft.channel).toBe("email");
    expect(draft.contact).toBe("owner@example.com");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/outreach/__tests__/draft-outreach.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/outreach/draft-outreach.ts`**

```ts
import type { BusinessRecord } from "@/domain/pipeline";
import type { BusinessContent } from "@/domain/business";
import type { OutreachChannel, OutreachDraft } from "@/domain/outreach";

export interface DraftOutreachParams {
  id: string;
  record: BusinessRecord;
  content: BusinessContent;
  contact: string;
  previewUrl: string;
  channel?: OutreachChannel;
  now: string;
}

export function draftOutreach(params: DraftOutreachParams): OutreachDraft {
  const { id, record, content, contact, previewUrl, now } = params;
  const channel = params.channel ?? "postal";

  const body = [
    "Sehr geehrte Damen und Herren,",
    "",
    `wir haben fuer ${content.name} in ${content.city} bereits eine Website erstellt.`,
    `Sie koennen sie hier ansehen: ${previewUrl}`,
    "",
    "Wenn Sie sie behalten moechten, melden Sie sich gerne bei uns.",
    "",
    "Mit freundlichen Gruessen",
  ].join("\n");

  return {
    id,
    businessId: record.id,
    slug: record.slug,
    channel,
    contact,
    subject: `Ihre neue Website: ${content.name}`,
    body,
    previewUrl,
    status: "pending_approval",
    createdAt: now,
    decidedAt: null,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/outreach/__tests__/draft-outreach.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/outreach/draft-outreach.ts src/outreach/__tests__/draft-outreach.test.ts
git commit -m "feat: auto-prepare outreach drafts (postal default, real details, preview link)"
```

---

### Task 3: OutreachQueue — the human review-and-click gate

**Files:**
- Create: `src/outreach/outreach-queue.ts`
- Test: `src/outreach/__tests__/outreach-queue.test.ts`

**Interfaces:**
- Consumes: `OutreachDraft` from `@/domain/outreach`; `SuppressionStore` from `@/pipeline/suppression-store`.
- Produces:
  - `class OutreachRejectedError extends Error` (thrown when enqueueing a suppressed contact, or acting on a draft not in the required state).
  - `interface OutreachQueue { enqueue(draft: OutreachDraft): Promise<void>; get(id: string): Promise<OutreachDraft | null>; approve(id: string, now: string): Promise<OutreachDraft>; reject(id: string, now: string): Promise<OutreachDraft>; markSent(id: string, now: string): Promise<OutreachDraft>; listPendingApproval(): Promise<OutreachDraft[]>; }`
  - `class InMemoryOutreachQueue implements OutreachQueue` — constructed with a `SuppressionStore`; `enqueue` throws `OutreachRejectedError` if the contact is suppressed instead of storing the draft; `approve`/`reject` only work from `pending_approval`; `markSent` only works from `approved` — this is the "nothing leaves without a click" rule made concrete: there is no path from `pending_approval` straight to `sent`.

- [ ] **Step 1: Write the failing test**

`src/outreach/__tests__/outreach-queue.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { InMemoryOutreachQueue, OutreachRejectedError } from "@/outreach/outreach-queue";
import { InMemorySuppressionStore } from "@/pipeline/suppression-store";
import type { OutreachDraft } from "@/domain/outreach";

const NOW = "2026-07-01T10:00:00.000Z";

function draft(overrides: Partial<OutreachDraft> = {}): OutreachDraft {
  return {
    id: "o1", businessId: "b1", slug: "mueller-kfz", channel: "postal", contact: "Leopoldstr. 1",
    subject: "s", body: "b", previewUrl: "http://localhost:3000/preview/mueller-kfz?token=x",
    status: "pending_approval", createdAt: NOW, decidedAt: null, ...overrides,
  };
}

describe("InMemoryOutreachQueue", () => {
  it("enqueues and retrieves a draft", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    expect((await queue.get("o1"))?.status).toBe("pending_approval");
  });

  it("rejects enqueueing a suppressed contact outright", async () => {
    const suppression = new InMemorySuppressionStore();
    await suppression.suppress("Leopoldstr. 1", "opted out");
    const queue = new InMemoryOutreachQueue(suppression);
    await expect(queue.enqueue(draft())).rejects.toThrow(OutreachRejectedError);
    expect(await queue.get("o1")).toBeNull();
  });

  it("moves pending_approval -> approved -> sent only through explicit calls", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    const approved = await queue.approve("o1", NOW);
    expect(approved.status).toBe("approved");
    expect(approved.decidedAt).toBe(NOW);
    const sent = await queue.markSent("o1", NOW);
    expect(sent.status).toBe("sent");
  });

  it("has no path from pending_approval directly to sent", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    await expect(queue.markSent("o1", NOW)).rejects.toThrow(OutreachRejectedError);
  });

  it("supports rejecting a pending draft", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft());
    const rejected = await queue.reject("o1", NOW);
    expect(rejected.status).toBe("rejected");
  });

  it("lists only drafts pending approval", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    await queue.enqueue(draft({ id: "o1" }));
    await queue.enqueue(draft({ id: "o2" }));
    await queue.approve("o2", NOW);
    expect((await queue.listPendingApproval()).map((d) => d.id)).toEqual(["o1"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/outreach/__tests__/outreach-queue.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/outreach/outreach-queue.ts`**

```ts
import type { OutreachDraft } from "@/domain/outreach";
import type { SuppressionStore } from "@/pipeline/suppression-store";

export class OutreachRejectedError extends Error {}

export interface OutreachQueue {
  enqueue(draft: OutreachDraft): Promise<void>;
  get(id: string): Promise<OutreachDraft | null>;
  approve(id: string, now: string): Promise<OutreachDraft>;
  reject(id: string, now: string): Promise<OutreachDraft>;
  markSent(id: string, now: string): Promise<OutreachDraft>;
  listPendingApproval(): Promise<OutreachDraft[]>;
}

export class InMemoryOutreachQueue implements OutreachQueue {
  private readonly drafts = new Map<string, OutreachDraft>();

  constructor(private readonly suppression: SuppressionStore) {}

  async enqueue(draft: OutreachDraft): Promise<void> {
    if (await this.suppression.isSuppressed(draft.contact)) {
      throw new OutreachRejectedError(`contact "${draft.contact}" is suppressed; refusing to enqueue`);
    }
    this.drafts.set(draft.id, draft);
  }

  async get(id: string): Promise<OutreachDraft | null> {
    return this.drafts.get(id) ?? null;
  }

  private require(id: string): OutreachDraft {
    const draft = this.drafts.get(id);
    if (!draft) throw new OutreachRejectedError(`no outreach draft with id "${id}"`);
    return draft;
  }

  async approve(id: string, now: string): Promise<OutreachDraft> {
    const draft = this.require(id);
    if (draft.status !== "pending_approval") {
      throw new OutreachRejectedError(`cannot approve draft "${id}" from status "${draft.status}"`);
    }
    const next: OutreachDraft = { ...draft, status: "approved", decidedAt: now };
    this.drafts.set(id, next);
    return next;
  }

  async reject(id: string, now: string): Promise<OutreachDraft> {
    const draft = this.require(id);
    if (draft.status !== "pending_approval") {
      throw new OutreachRejectedError(`cannot reject draft "${id}" from status "${draft.status}"`);
    }
    const next: OutreachDraft = { ...draft, status: "rejected", decidedAt: now };
    this.drafts.set(id, next);
    return next;
  }

  async markSent(id: string, now: string): Promise<OutreachDraft> {
    const draft = this.require(id);
    if (draft.status !== "approved") {
      throw new OutreachRejectedError(`cannot mark draft "${id}" sent from status "${draft.status}"`);
    }
    const next: OutreachDraft = { ...draft, status: "sent", decidedAt: now };
    this.drafts.set(id, next);
    return next;
  }

  async listPendingApproval(): Promise<OutreachDraft[]> {
    return [...this.drafts.values()].filter((d) => d.status === "pending_approval");
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/outreach/__tests__/outreach-queue.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/outreach/outreach-queue.ts src/outreach/__tests__/outreach-queue.test.ts
git commit -m "feat: outreach queue enforcing suppression check + explicit approve-then-send"
```

---

### Task 4: Wire approval into the consent pipeline

**Files:**
- Create: `src/outreach/approve-and-contact.ts`
- Test: `src/outreach/__tests__/approve-and-contact.test.ts`

**Interfaces:**
- Consumes: `OutreachQueue` from `@/outreach/outreach-queue`; `BusinessStore` from `@/pipeline/business-store`; `IllegalTransitionError` from `@/pipeline/transition`.
- Produces: `async function approveAndContact(queue: OutreachQueue, businesses: BusinessStore, draftId: string, now: string): Promise<{ draft: OutreachDraft; business: BusinessRecord }>` — approves the draft, then transitions the linked business to `contacted`; if the business transition fails (e.g. it isn't in `previewed`), the draft approval is rolled back (reverted to `pending_approval`) so the two never disagree.

- [ ] **Step 1: Write the failing test**

`src/outreach/__tests__/approve-and-contact.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { approveAndContact } from "@/outreach/approve-and-contact";
import { InMemoryOutreachQueue } from "@/outreach/outreach-queue";
import { InMemorySuppressionStore } from "@/pipeline/suppression-store";
import { InMemoryBusinessStore } from "@/pipeline/business-store";
import { IllegalTransitionError } from "@/pipeline/transition";
import { draftOutreach } from "@/outreach/draft-outreach";
import type { BusinessRecord } from "@/domain/pipeline";

const NOW = "2026-07-01T10:00:00.000Z";

function previewedRecord(): BusinessRecord {
  return { id: "b1", slug: "mueller-kfz", status: "previewed", consent: null, history: [] };
}

describe("approveAndContact", () => {
  it("approves the draft and moves the business to contacted together", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    const businesses = new InMemoryBusinessStore();
    const record = previewedRecord();
    await businesses.create(record);
    await queue.enqueue(draftOutreach({
      id: "o1", record, content: { name: "X", trade: "KFZ", city: "München", tagline: "t", about: "a",
        services: [{ name: "s", description: "d" }], phone: "+49 89 1", address: "Leopoldstr. 1" },
      contact: "Leopoldstr. 1", previewUrl: "http://localhost:3000/preview/mueller-kfz?token=x", now: NOW,
    }));

    const { draft, business } = await approveAndContact(queue, businesses, "o1", NOW);
    expect(draft.status).toBe("approved");
    expect(business.status).toBe("contacted");
    expect((await businesses.get("b1"))?.status).toBe("contacted");
  });

  it("rolls back the draft approval if the business transition is illegal", async () => {
    const queue = new InMemoryOutreachQueue(new InMemorySuppressionStore());
    const businesses = new InMemoryBusinessStore();
    const record = { ...previewedRecord(), status: "discovered" as const };
    await businesses.create(record);
    await queue.enqueue(draftOutreach({
      id: "o1", record, content: { name: "X", trade: "KFZ", city: "München", tagline: "t", about: "a",
        services: [{ name: "s", description: "d" }], phone: "+49 89 1", address: "Leopoldstr. 1" },
      contact: "Leopoldstr. 1", previewUrl: "http://localhost:3000/preview/mueller-kfz?token=x", now: NOW,
    }));

    await expect(approveAndContact(queue, businesses, "o1", NOW)).rejects.toThrow(IllegalTransitionError);
    expect((await queue.get("o1"))?.status).toBe("pending_approval");
    expect((await businesses.get("b1"))?.status).toBe("discovered");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/outreach/__tests__/approve-and-contact.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/outreach/approve-and-contact.ts`**

```ts
import type { OutreachQueue } from "@/outreach/outreach-queue";
import type { OutreachDraft } from "@/domain/outreach";
import type { BusinessStore } from "@/pipeline/business-store";
import type { BusinessRecord } from "@/domain/pipeline";

export async function approveAndContact(
  queue: OutreachQueue,
  businesses: BusinessStore,
  draftId: string,
  now: string,
): Promise<{ draft: OutreachDraft; business: BusinessRecord }> {
  const draft = await queue.approve(draftId, now);
  try {
    const business = await businesses.apply(draft.businessId, "contact", { now });
    return { draft, business };
  } catch (err) {
    await queue.reject(draftId, now).catch(() => {});
    // Restore to pending_approval rather than leaving it rejected, since the
    // failure was the business's state, not a human decision to reject.
    const reverted: OutreachDraft = { ...draft, status: "pending_approval", decidedAt: null };
    await queue.enqueue(reverted).catch(() => {});
    throw err;
  }
}
```

Note: `InMemoryOutreachQueue.enqueue` on an id that already exists in the map simply overwrites it (a `Map.set` on an existing key), which is exactly the rollback behavior this needs — no separate "revert" method is required on the interface.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/outreach/__tests__/approve-and-contact.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests pass (every prior plan + this one), no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/outreach/approve-and-contact.ts src/outreach/__tests__/approve-and-contact.test.ts
git commit -m "feat: wire outreach approval to the consent-pipeline contact transition"
```

---

### Task 5: Real email channel (deferred, not exercised live)

**Files:**
- Modify: `package.json` (add `resend` dependency)
- Create: `src/outreach/email-channel.ts`

**Interfaces:**
- Produces:
  - `interface OutreachChannel { send(draft: OutreachDraft): Promise<void>; }`
  - `class ResendEmailChannel implements OutreachChannel` — only valid for `channel: "email"` drafts (post opt-in follow-up); throws if given a `postal` draft, since Resend cannot dispatch physical mail.

Not unit-tested in this plan (same rationale as every other real network adapter here). Sending a real email costs nothing extra beyond Resend's plan, but it is still a real, externally-visible action (an actual message landing in someone's inbox) — do not call this against a real business contact without the human approval this whole plan exists to enforce, and without the user's own `RESEND_API_KEY` configured. Postal "sending" has no code path in this plan: it is inherently a human action (print, stamp, post), which is exactly why it's the default channel — the human approval gate built in Task 3 already is the manual step for it.

- [ ] **Step 1: Add the dependency**

Edit `package.json`, add to `"dependencies"`:
```json
    "resend": "^4.0.0",
```

Run: `pnpm install`
Expected: installs cleanly.

- [ ] **Step 2: Implement `src/outreach/email-channel.ts`**

```ts
import { Resend } from "resend";
import type { OutreachDraft } from "@/domain/outreach";

export interface OutreachChannel {
  send(draft: OutreachDraft): Promise<void>;
}

export class ResendEmailChannel implements OutreachChannel {
  private readonly client: Resend;
  constructor(
    private readonly from: string,
    apiKey = process.env.RESEND_API_KEY,
  ) {
    if (!apiKey) throw new Error("RESEND_API_KEY is not set");
    this.client = new Resend(apiKey);
  }

  async send(draft: OutreachDraft): Promise<void> {
    if (draft.channel !== "email") {
      throw new Error(`ResendEmailChannel cannot send a "${draft.channel}" draft (only "email")`);
    }
    const { error } = await this.client.emails.send({
      from: this.from,
      to: draft.contact,
      subject: draft.subject,
      text: draft.body,
    });
    if (error) throw new Error(`Resend send failed: ${error.message}`);
  }
}
```

- [ ] **Step 3: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests still pass, no type errors.

- [ ] **Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml src/outreach/email-channel.ts
git commit -m "feat: resend email channel for post-opt-in outreach (real, requires user API key)"
```

---

## Self-Review

**Spec coverage:** Spec section 2a's resolution — "pipeline auto-prepares everything; final send is human review-and-click" — is Task 2 (auto-prepare) + Task 3 (the queue makes `pending_approval -> sent` require two separate explicit calls, proven by a test that the direct path is blocked) + Task 5's channel only firing after `markSent`, which only happens after `approve`. "Default first-contact channel is lawful: postal or in-person; email gated behind opt-in" is `draftOutreach`'s default (Task 2) plus `ResendEmailChannel` only accepting `channel: "email"` drafts (Task 5), which per Task 2's design are only created explicitly (never the default). "Suppression list checked first" (guardrail table, spec section 2) is enforced at `enqueue`, before a draft even enters the queue (Task 3). "Replies/opt-outs -> consented/declined/suppressed" is the existing `transition()` action set from the consent-state-machine plan — outreach doesn't duplicate that logic, it calls into it (Task 4).

**Placeholder scan:** no TBD/TODO; every step has complete code or an exact command + expected output.

**Type consistency:** `OutreachDraft`/`OutreachChannel`/`OutreachStatus` defined once in Task 1 and consumed unchanged by `draftOutreach` (Task 2), `OutreachQueue`/`InMemoryOutreachQueue` (Task 3), `approveAndContact` (Task 4), and `ResendEmailChannel` (Task 5). `approveAndContact` reuses `BusinessStore`/`IllegalTransitionError` unchanged from the consent-state-machine plan.

**Out-of-scope (next plans, per spec section 9):** production deploy on `published` (promote the preview to a real domain once a business consents), the plain-English CMS (the recurring-revenue piece), and the real Supabase/Vercel backends already deferred in earlier plans.
