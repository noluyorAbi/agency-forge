<div align="center">

# agency&#8209;forge

**An AI web agency that finds local businesses without a website, builds them a bespoke
one, and never touches a business's name or inbox without their consent.**

[![Tests](https://img.shields.io/badge/tests-101%20passing-2ea44f?style=flat-square)](#current-status)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square)](#development)
[![Pipeline](https://img.shields.io/badge/pipeline-8%20stages-5eead4?style=flat-square)](#how-it-works)
[![License](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](./LICENSE)

[![Demo](https://raw.githubusercontent.com/noluyorAbi/agency-forge/main/assets/promo.gif)](https://raw.githubusercontent.com/noluyorAbi/agency-forge/main/assets/promo.mp4)

<sub>click the demo for the full-resolution video</sub>

</div>

---

## Table of contents

- [The idea](#the-idea)
- [How it works](#how-it-works)
- [The final vision](#the-final-vision)
- [Current status](#current-status)
- [Usage](#usage)
- [Development](#development)
- [License](#license)

---

## The idea

Millions of small local businesses (plumbers, mechanics, cafés, hairdressers) run for
years with no website at all, or one that hasn't been touched since 2011. Meanwhile,
AI can now generate a genuinely bespoke, good-looking site from a business's real
photos and details in minutes, and a small LLM-driven CMS can let the owner keep it
updated without ever touching code.

**agency-forge** is that pipeline: point it at a business, and it finds the raw
material, designs and builds a real site, checks its own work, and gets it in front
of the owner, so a solo operator can run a legitimate, small web-design agency at a
speed that used to need a whole studio.

The part that actually matters here isn't the AI trick, it's the **guardrails**.
It is entirely possible to build this kind of pipeline irresponsibly: stack personal
AI subscriptions to dodge metered billing, scrape a business's photos and publish a
site under their name without asking, and blast cold emails at scale. Every one of
those is a real legal and ethical liability (GDPR, unfair-competition/anti-spam law,
provider ToS), and none of them are necessary to make the tool useful.

So agency-forge is built **consent-first, on purpose, everywhere it matters**:

- **No billing tricks.** Metered API usage, cost tracked per build, no dependency on
  ambiguous consumer-subscription billing behavior.
- **No non-consensual publishing.** A business's site exists only as a private,
  unguessable, unindexed preview link until *they* say yes.
- **No cold-spam.** Every outreach message is auto-drafted, then held for an explicit
  human click before anything is sent, and the default channel is the one that's
  lawful without prior consent in the first place.
- **Consent is a hard guarantee, not a policy.** There is a real state machine
  underneath this, and it is *impossible*, by construction, for a site to go public
  without a recorded consent action succeeding first. That's not a design intention,
  it's a tested code path.

## How it works

```
 discover ──▶ design ──▶ build ──▶ qa ──▶ preview ──▶ review & click ──▶ consent ──▶ publish ──▶ cms
   │            │           │       │        │              │               │           │         │
 find a      AI design    curated  contrast  private,     human approves  the only     site goes  owner edits
 business    system for   compo-   check +   token-        every outreach  path to      live,      content in
 with no     that         nent     vision    gated,         message —      "published"  index-      plain
 website     business     library  critique  never          nothing        is through   able       English
             (palette,             loop      indexed        auto-sends     this gate
             type,
             layout)
```

| Stage | What happens | Guardrail |
|---|---|---|
| **Discover** | Search a region + trade, filter to businesses with no existing site, dedupe | Lawful source only, rate-limited |
| **Design** | An LLM generates a structured design spec (palette, typography, section layout) | Structured output, schema-validated, retried on failure |
| **Build** | The spec + real business content assemble into a site from a curated component library | Deterministic assembly — the AI designs, it doesn't freehand HTML |
| **QA** | Contrast checks + real screenshots + a vision-model critique, looping back into Design on failure | A genuine fix-loop: a bad palette gets rejected and regenerated, proven end-to-end |
| **Preview** | The site is deployed to a private URL | Random per-site token required, `noindex`, `robots.txt` disallow |
| **Review & click** | A first-contact message is fully drafted — real details, real preview link | A human must explicitly approve *and* send; there is no code path from draft to sent without both |
| **Consent** | The business says yes | Recorded as a first-class state; every later step checks it |
| **Publish** | The site goes live, publicly indexable | Structurally impossible to reach without a successful consent transition |
| **CMS** | The owner describes an edit in plain English | Applied as a validated, diffed content patch; design untouched |

## The final vision

At full scale, this is a small, honest agency business run by one operator:

- **Discovery** runs against a real region/trade continuously, feeding a pipeline of
  candidates ranked by fit.
- **Every build** gets a genuinely unique design system, QA'd against real screenshots,
  not a template with swapped colors.
- **Outreach** is lawful-by-default (postal first, per the jurisdiction it's deployed
  in), and email only ever happens after a business opts in on their own preview page.
- **The CMS is the retention product.** A one-time build fee is nice; a small monthly
  fee for a site the owner can actually edit themselves is the business.
- **Every account this depends on (hosting, email, discovery data, the AI provider)
  is billed transparently and metered.** No part of the unit economics depends on a
  provider's billing ambiguity holding up.

The goal isn't "an autonomous income machine while you sleep." It's a small,
legitimate agency where the AI does the repetitive 80% (design, build, first draft,
QA) and a human still owns every decision that touches another business's identity,
inbox, or consent.

## Current status

The full pipeline above is implemented and tested — **101 tests, 31 test files,
TypeScript strict mode, zero network calls in the test suite except where explicitly
noted.** Every real external integration (the design/vision/CMS AI calls, browser
screenshotting, email sending) sits behind a small interface with a fake
implementation used in tests, so the logic is provable without needing any account.

What's real and running right now, in "fake mode" (no API keys):

- ✅ End-to-end: business JSON in → AI-shaped design spec → assembled site → live local preview
- ✅ The QA fix-loop, proven with a real Chromium-rendered screenshot and a forced
  low-contrast palette that gets rejected and regenerated
- ✅ Token-gated preview links (verified: right token → `200`, wrong/missing → `404`)
- ✅ The consent state machine (verified: publishing without consent throws, every time)
- ✅ The outreach approval queue (verified: no code path skips the human click)
- ✅ Publish/takedown tied to the same consent guardrail (verified: `200` while
  published, `404` the instant it's taken down)
- ✅ Plain-English CMS edits, verified live against a running preview

What's deliberately **not** wired to run automatically, because each one needs a real
account, real billing, or both, and that's not something to switch on without a human
saying so:

| Integration | Status |
|---|---|
| Real AI design/QA/CMS calls | Code complete, needs `ANTHROPIC_API_KEY` |
| Google Places discovery | Code complete, needs a billed Google Cloud project |
| Resend email sending | Code complete, needs `RESEND_API_KEY` |
| Vercel custom domains | Deliberately deferred — needs a real Vercel account |
| Durable Postgres/Supabase store | Deliberately deferred — currently in-memory for tests; same guardrail logic, different backend |

## Usage

```bash
git clone https://github.com/noluyorAbi/agency-forge.git
cd agency-forge
pnpm install
pnpm exec playwright install chromium   # one-time, for the QA screenshot step
```

Build a sample site end-to-end, no API key required:

```bash
FORGE_FAKE=1 pnpm build-site examples/mueller-kfz.json
pnpm dev
# open the printed URL, e.g. http://localhost:3000/preview/mueller-kfz?token=...
```

Edit that site's content in plain English:

```bash
FORGE_FAKE=1 pnpm cms-edit mueller-kfz "change the phone number to..."
```

<details>
<summary><strong>Real mode (with an Anthropic API key)</strong></summary>

<br>

Set `ANTHROPIC_API_KEY` and drop `FORGE_FAKE=1` to use the real design-system agent,
QA vision critique, and CMS provider. Every call is metered and its token usage is
logged to stderr — there's no hidden cost here to discover later.

```bash
export ANTHROPIC_API_KEY=sk-...
pnpm build-site examples/mueller-kfz.json
```

</details>

<details>
<summary><strong>All commands</strong></summary>

<br>

```bash
pnpm test          # the full suite (101 tests)
pnpm typecheck      # tsc --noEmit
pnpm dev            # Next.js dev server (/preview/[slug], /site/[slug])
pnpm build-site <business.json>       # run the full build+QA pipeline for one business
pnpm cms-edit <slug> "<instruction>"  # apply a plain-English content edit
```

</details>

## Development

This project was built test-first, one small implementation plan at a time — each
pipeline stage above has its own plan document under
[`docs/superpowers/plans/`](docs/superpowers/plans/) describing exactly what it does,
why, and how it was verified, plus the overall
[design spec](docs/superpowers/specs/2026-06-30-agency-forge-design.md).

```
src/domain/      zod schemas: business, design-spec, qa, pipeline (consent state machine), outreach, cms
src/builder/     page-model assembly, site/content/token/published-site stores
src/components/  the curated section component library (Hero, Services, Contact)
src/agents/      the design-system agent — an LLM behind an interface, fake + real providers
src/qa/          contrast checks, vision critique, the fix-loop orchestrator
src/pipeline/    the consent state machine (transition, business-store, suppression list)
src/discovery/   Places source interface, dedup/filter/slugify orchestrator
src/outreach/    draft preparation, the approval queue, the send channel
src/cms/         content diffing, patch validation, the apply orchestrator
src/app/         Next.js routes: /preview/[slug] (private), /site/[slug] (public)
scripts/         build-site and cms-edit CLIs
examples/        sample business input JSON
```

**Working on this:**

- Every module with an external dependency (an LLM call, a browser, an email API)
  is defined as a small interface with a `Fake*` implementation used in every test —
  follow that pattern for any new integration rather than reaching for a mock library.
- Guardrail logic (the consent state machine, the outreach approval queue) is the
  part of this codebase that matters most. If you're touching `src/pipeline/` or
  `src/outreach/`, the test that proves the guardrail still holds is not optional.
- `pnpm test && pnpm typecheck` before every commit. The existing test suite is the
  spec — read the relevant plan doc in `docs/superpowers/plans/` before changing
  behavior it already covers.

Contributions and issues welcome.

## License

[MIT](./LICENSE)
