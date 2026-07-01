# agency-forge — Design Spec

Date: 2026-06-30
Status: DRAFT (awaiting review)
Working name: `agency-forge` (changeable)

## 1. What this is

An internal tool for **our own web agency**. We use it to find local businesses with
weak/no web presence, auto-generate a bespoke website preview for each, reach out to
them lawfully, and (once they sign) host and manage the site through a plain-English CMS.

It is a legal-safe reimplementation of a known "AI website agency" pattern seen in
several commercial products: automated discovery, AI-generated bespoke sites, and
outreach, minus the practices (billing-loophole dependencies, non-consensual
scrape-and-publish, cold-spam) that make those products legally fragile.

### Locked decisions
- **Customer model:** we run it; single-tenant internal tool. No SaaS, no multi-tenant, no operator billing/support.
- **v1 scope:** full pipeline (discovery -> build -> QA -> preview -> outreach -> sign -> deploy -> CMS).
- **Build target:** curated component library + content slots (not freehand AI HTML). QA-tractable, reliable.
- **Deploy:** Vercel. **Email:** Resend. **Payments:** Stripe. All confirmed.
- **Pilot market:** **München, Germany.** Jurisdiction = German law (UWG, GDPR/DSGVO).
- **Stack:** Next.js (confirmed).
- **Outreach (#4 resolved):** pipeline auto-prepares everything; final send is **human review-and-click**, not auto-send. See section 2a for the legal reason. Fully-automatic cold email is unlawful in Germany.

### Non-goals (the liabilities we deliberately do NOT build)
- No stacking of consumer AI subscriptions to dodge metered billing. We use the metered Anthropic API; compute cost is a known line item.
- No publishing a live public site in a business's name **before consent**. Pre-consent output is a **private preview link only**.
- No bulk automated cold-spam. Outreach is B2B, identified, rate-limited, opt-out-respecting, human-approved before send.
- No "fully autonomous / passive income" framing. Internal honest tooling.

## 2a. German legal reality (München pilot) — drives outreach design

Because the pilot is in Germany, outreach law is **stricter than UK/US**:

- **Cold email B2B without prior express consent is unlawful** (UWG §7 Abs. 2 Nr. 3). There is no
  general business-to-business exemption for email in Germany. High Abmahnung (cease-and-desist + cost) risk.
- **Cold phone B2B** requires at least presumed consent (UWG §7 Abs. 2 Nr. 2); narrow and risky.
- **Postal mail (Briefwerbung)** to a business is generally permissible (opt-out basis), no prior consent needed.
- **DSGVO** applies to all scraped personal data; we are the controller; provenance + deletion required.

Design consequences (enforced, not optional):
1. **No automatic send.** The pipeline prepares the full draft + preview automatically and stops at a
   **human review-and-click** gate. A human approves every outbound contact. "Send and click", not auto-send.
2. **Default first-contact channel is lawful:** postal letter or in-person. **Email is gated behind opt-in**
   (the business must opt in, e.g. via the preview page, before we email them).
3. The preview page itself (lawful to create + show privately) becomes the consent funnel: "we built you
   this, want it? leave your email / book a call" -> opt-in -> then email is allowed.

## 2. Guardrails (first-class requirements, not afterthoughts)

These are enforced in code, not just policy:

| Guardrail | Mechanism |
|---|---|
| Consent gate | A business record cannot transition to `published` without a `consent` record (signed/opt-in). Pre-consent deploys go to a private, `noindex`, auth-gated preview URL only. |
| Lawful sourcing | Discovery uses permitted APIs (e.g. Google Places) and respects robots/ToS. Source + timestamp stored per data point. Honor takedown -> hard delete. |
| Outreach compliance | Every send: sender identity, physical contact, one-click opt-out, suppression list checked first, per-domain rate limit, human approves the batch. Jurisdiction profile (see open item) sets the rules. |
| Data minimization / GDPR | Store only what the preview needs; retention window; subject-deletion path. We are the controller and act like it. |
| Cost transparency | Per-build token/compute cost recorded and shown. No "costs almost nothing" fiction. |

## 3. Architecture

Single-tenant. A dashboard + a job queue + stateless agent workers. Each unit has one job,
a defined interface, and is testable in isolation.

```
Dashboard (Next.js) ──> Orchestrator (queue) ──> workers:
   discovery → intake/consent gate → design-system → build → QA → preview-deploy
                                                                      │
                                          consent recorded ──────────┤
                                                                      ▼
                                                          production deploy + CMS
   outreach worker (compliant) reads preview, drafts, human-approves, sends
```

### Components

1. **Discovery worker**
   - In: `{region, trade, limit}`. Out: candidate `Business` records (name, address, phone, public photos refs, existing-site?, rough rating).
   - Lawful source adapter interface (`PlacesSource`); v1 impl = Google Places. Rate-limited, dedup, store source+timestamp.

2. **Intake / consent gate** (state machine)
   - `Business.status`: `discovered → previewed → contacted → consented → published → managed` (+ `declined`, `suppressed`).
   - Hard rule: no `published` without a `Consent` row. Enforced at the deploy step and DB constraint.

3. **Design-system agent**
   - In: business inputs. Out: structured `DesignSpec` (JSON: palette, typography, section list, tone). LLM with a JSON schema (structured output). No HTML here.

4. **Build agent**
   - In: `DesignSpec` + content. Out: a site built from the **component library** (Next.js), one git branch/repo per business. Deterministic assembly from the spec, LLM only fills content slots.

5. **QA agent**
   - Renders the built site with Playwright (desktop+mobile), screenshots, vision-LLM critique against a checklist, fix loop until pass or max-iters. Emits a QA report.

6. **Preview-deploy**
   - Deploys to a private, `noindex`, token-gated URL (Vercel). This is what outreach links to. Never indexed, never in the business's public name.

7. **Outreach worker (compliant, DE)**
   - Auto-prepares a full first-contact package per business: the message + the private preview link, in the
     **lawful default channel** (postal letter PDF / call-sheet), referencing real details. Queues it in a
     **human review-and-click** approval gate; nothing leaves without a human approving. **Email is only
     used after the business opts in** via the preview page. Suppression list checked first; all contact logged;
     replies/opt-outs -> `consented` / `declined` / `suppressed`. No auto-send.

8. **Production deploy** (post-consent)
   - On `consented`, promote preview to production, custom domain, public.

9. **CMS service** (recurring product)
   - Owner edits site content in plain English -> change becomes a content-data diff/PR -> preview -> deploy. Git-backed content model. This is the monthly-revenue piece.

10. **Dashboard**
    - Pipeline board (businesses by status), preview links, QA reports, outreach approval queue, cost per build, client/CMS management.

## 4. Data model (sketch)

- `Business(id, name, trade, region, address, phone, existing_site, status, created_at)`
- `SourceFact(id, business_id, key, value, source, fetched_at)` — provenance for every scraped datum
- `DesignSpec(id, business_id, json, model, tokens, cost)`
- `Build(id, business_id, design_spec_id, repo_ref, qa_status, qa_report, preview_url)`
- `Consent(id, business_id, method, evidence, granted_at)` — required for publish
- `Outreach(id, business_id, channel, body, status[draft|approved|sent|replied|opted_out], sent_at)`
- `Suppression(id, contact, reason, created_at)` — checked before every send
- `Deployment(id, business_id, env[preview|prod], url, domain, deployed_at)`
- `CmsChange(id, business_id, instruction, diff, status, deployed_at)`

## 5. Tech stack

- Next.js (App Router) + Tailwind + shadcn/ui — dashboard + the generated-site component library.
- Anthropic API (Claude), structured outputs for `DesignSpec`; Claude Agent SDK or direct API for build/QA agents. Metered, cost-logged.
- Queue/orchestration: BullMQ + Redis (or Vercel Workflow for durable steps) with N concurrent workers.
- Playwright (already available here) for QA render + screenshot.
- Vercel API for deploy (interface so it is swappable).
- Postgres + Supabase Auth (single team).
- Email: a compliance-friendly API (e.g. Postmark/Resend) with suppression + opt-out.
- Payments (client invoicing/CMS subscription): Stripe.

## 6. Build order (dependency-phased; all in v1 scope)

Even though v1 = full pipeline, we implement bottom-up so each step is shippable + testable:

1. **Engine core:** `DesignSpec` agent + Build agent + component library -> one business JSON in, site out (local). TDD the assembly.
2. **QA loop:** Playwright render + vision critique + fix loop + report.
3. **Preview-deploy:** private noindex token-gated Vercel URL.
4. **Data layer + state machine + dashboard:** pipeline board, consent gate enforced.
5. **Discovery:** Places adapter -> candidates -> auto-preview.
6. **Outreach (compliant):** draft -> compliance check -> human approve -> send -> reply/opt-out handling.
7. **Production deploy + CMS:** promote-on-consent, plain-English CMS.
8. **Cost + polish:** cost dashboard, retention/deletion, hardening.

## 7. Testing

- Unit: design-spec -> component assembly is deterministic; snapshot test generated sites per spec.
- Agent outputs validated against JSON schemas (retry on mismatch).
- QA loop: golden-set of business inputs -> expected pass.
- Guardrails: tests that `published` is impossible without `Consent`; that a suppressed contact is never sent to; that preview URLs carry `noindex` + auth.
- Outreach: dry-run mode; nothing sends without explicit human approval in v1.

## 8. Open items — RESOLVED

1. **Target market:** München, Germany. Jurisdiction = German law (UWG / DSGVO). See section 2a. **(trade still TBD — pick one for the pilot, e.g. Handwerker: Maler, Elektriker, KFZ, Heizung.)**
2. **Component library:** curated-library approach confirmed.
3. **Vendors:** Vercel + Resend + Stripe confirmed. Stack = Next.js.
4. **Outreach:** auto-prepare everything, **human review-and-click send** (no auto-send), lawful channel first, email only post opt-in. Confirmed (legally required in DE).

Remaining micro-decision: which **trade** for the first pilot run (affects design language + discovery query). Default if unspecified: KFZ/Werkstatt (mechanic), good photo material + clear demand.

## 9. Decomposition note

This spec covers the whole pipeline but is large. Recommended: each numbered build step in
section 6 gets its own implementation plan (writing-plans) and ships before the next.
Step 1 (engine core) is the first plan.
