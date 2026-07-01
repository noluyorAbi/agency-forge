# Engine Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Take one business as JSON input and deterministically produce a bespoke, viewable website (a live Next.js preview) via an LLM-generated design spec assembled from a curated component library.

**Architecture:** A pure data pipeline: `BusinessInput -> DesignSystemAgent -> DesignSpec`, then `buildPageModel(DesignSpec, content) -> PageModel`, then a React preview route renders the PageModel through a section-component registry. The LLM lives behind an `LlmProvider` interface so the assembly and the rest of the pipeline are deterministic and testable without network calls.

**Tech Stack:** Next.js (App Router) + TypeScript, Vitest + React Testing Library, Zod (schemas + validation), Anthropic SDK (`@anthropic-ai/sdk`), Tailwind CSS.

## Global Constraints

- Runtime: Node 20+, package manager `pnpm`.
- Language: TypeScript strict mode (`"strict": true`).
- Market/locale: München, Germany. Generated site copy is **German**; code/identifiers/comments **English**.
- LLM billing: metered Anthropic API only. No consumer-subscription stacking. Every LLM call records token usage.
- Determinism: everything except the `AnthropicProvider` must be pure/deterministic and unit-tested without network.
- No placeholders in code. No `any` unless justified inline.
- Frequent commits: one per task minimum.

---

### Task 1: Project scaffold + test harness

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`, `postcss.config.mjs`, `tailwind.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `.gitignore`
- Create: `src/lib/__tests__/smoke.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: a working `pnpm test` and `pnpm dev`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "agency-forge",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "build-site": "tsx scripts/build-site.ts"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.40.0",
    "next": "^15.1.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.24.0"
  },
  "devDependencies": {
    "@testing-library/react": "^16.1.0",
    "@testing-library/jest-dom": "^6.6.0",
    "@types/node": "^22.10.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "jsdom": "^25.0.1",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "jsx": "preserve",
    "incremental": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "paths": { "@/*": ["./src/*"] },
    "plugins": [{ "name": "next" }]
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create config files**

`next.config.mjs`:
```js
/** @type {import('next').NextConfig} */
const nextConfig = { reactStrictMode: true };
export default nextConfig;
```

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
```

`vitest.setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

`postcss.config.mjs`:
```js
export default { plugins: { tailwindcss: {}, autoprefixer: {} } };
```

`tailwind.config.ts`:
```ts
import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;
```

`src/app/globals.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

`src/app/layout.tsx`:
```tsx
import "./globals.css";
import type { ReactNode } from "react";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
```

`.gitignore`:
```
node_modules/
.next/
.forge/
*.tsbuildinfo
next-env.d.ts
.env*.local
```

- [ ] **Step 4: Write the smoke test**

`src/lib/__tests__/smoke.test.ts`:
```ts
import { describe, it, expect } from "vitest";

describe("smoke", () => {
  it("runs the test harness", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 5: Install and run**

Run: `pnpm install && pnpm test`
Expected: 1 passing test (`smoke`).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold next.js + vitest harness"
```

---

### Task 2: Domain schemas (BusinessInput, DesignSpec)

**Files:**
- Create: `src/domain/business.ts`
- Create: `src/domain/design-spec.ts`
- Test: `src/domain/__tests__/schemas.test.ts`

**Interfaces:**
- Produces:
  - `BusinessContentSchema`, `BusinessInputSchema` (Zod) and types `BusinessContent`, `BusinessInput`.
  - `DesignSpecSchema` (Zod) and type `DesignSpec`.
  - `SECTION_TYPES: readonly ["hero","services","contact"]`, type `SectionType`.

- [ ] **Step 1: Write the failing test**

`src/domain/__tests__/schemas.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { BusinessInputSchema } from "@/domain/business";
import { DesignSpecSchema, SECTION_TYPES } from "@/domain/design-spec";

const validBusiness = {
  slug: "mueller-kfz",
  content: {
    name: "Müller KFZ-Werkstatt",
    trade: "KFZ-Werkstatt",
    city: "München",
    tagline: "Ihre Werkstatt in Schwabing",
    about: "Seit 1998 in München.",
    services: [{ name: "Inspektion", description: "Nach Herstellervorgabe." }],
    phone: "+49 89 1234567",
    address: "Leopoldstraße 1, 80802 München",
  },
  photos: ["https://example.com/a.jpg"],
};

describe("BusinessInputSchema", () => {
  it("accepts a valid business", () => {
    expect(BusinessInputSchema.parse(validBusiness).slug).toBe("mueller-kfz");
  });
  it("rejects an empty services array", () => {
    const bad = { ...validBusiness, content: { ...validBusiness.content, services: [] } };
    expect(() => BusinessInputSchema.parse(bad)).toThrow();
  });
});

describe("DesignSpecSchema", () => {
  it("accepts a valid spec and only known section types", () => {
    const spec = {
      businessSlug: "mueller-kfz",
      palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
      typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
      sections: ["hero", "services", "contact"],
      tone: "industrial",
    };
    expect(DesignSpecSchema.parse(spec).sections).toEqual(SECTION_TYPES);
  });
  it("rejects an unknown section type", () => {
    const spec = {
      businessSlug: "x",
      palette: { bg: "#000", fg: "#fff", primary: "#111", accent: "#222", muted: "#333" },
      typography: { displayFont: "A", bodyFont: "B" },
      sections: ["hero", "pricing"],
      tone: "x",
    };
    expect(() => DesignSpecSchema.parse(spec)).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/domain/__tests__/schemas.test.ts`
Expected: FAIL ("Cannot find module '@/domain/business'").

- [ ] **Step 3: Implement `src/domain/business.ts`**

```ts
import { z } from "zod";

export const ServiceSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
});

export const BusinessContentSchema = z.object({
  name: z.string().min(1),
  trade: z.string().min(1),
  city: z.string().min(1),
  tagline: z.string().min(1),
  about: z.string().min(1),
  services: z.array(ServiceSchema).min(1),
  phone: z.string().min(1),
  email: z.string().email().optional(),
  address: z.string().min(1),
});

export const BusinessInputSchema = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  content: BusinessContentSchema,
  photos: z.array(z.string().url()),
});

export type Service = z.infer<typeof ServiceSchema>;
export type BusinessContent = z.infer<typeof BusinessContentSchema>;
export type BusinessInput = z.infer<typeof BusinessInputSchema>;
```

- [ ] **Step 4: Implement `src/domain/design-spec.ts`**

```ts
import { z } from "zod";

export const SECTION_TYPES = ["hero", "services", "contact"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

const HexColor = z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "must be a hex color");

export const PaletteSchema = z.object({
  bg: HexColor,
  fg: HexColor,
  primary: HexColor,
  accent: HexColor,
  muted: HexColor,
});

export const TypographySchema = z.object({
  displayFont: z.string().min(1),
  bodyFont: z.string().min(1),
});

export const DesignSpecSchema = z.object({
  businessSlug: z.string().min(1),
  palette: PaletteSchema,
  typography: TypographySchema,
  sections: z.array(z.enum(SECTION_TYPES)).min(1),
  tone: z.string().min(1),
});

export type Palette = z.infer<typeof PaletteSchema>;
export type Typography = z.infer<typeof TypographySchema>;
export type DesignSpec = z.infer<typeof DesignSpecSchema>;
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm vitest run src/domain/__tests__/schemas.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add src/domain
git commit -m "feat: business + design-spec domain schemas"
```

---

### Task 3: Design tokens (palette/typography -> CSS variables)

**Files:**
- Create: `src/builder/tokens.ts`
- Test: `src/builder/__tests__/tokens.test.ts`

**Interfaces:**
- Consumes: `Palette`, `Typography` from `@/domain/design-spec`.
- Produces: `designSpecToCssVars(spec: DesignSpec): Record<string, string>` returning keys `--bg, --fg, --primary, --accent, --muted, --font-display, --font-body`.

- [ ] **Step 1: Write the failing test**

`src/builder/__tests__/tokens.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { designSpecToCssVars } from "@/builder/tokens";
import type { DesignSpec } from "@/domain/design-spec";

const spec: DesignSpec = {
  businessSlug: "x",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero"],
  tone: "industrial",
};

describe("designSpecToCssVars", () => {
  it("maps palette and fonts to css custom properties", () => {
    expect(designSpecToCssVars(spec)).toEqual({
      "--bg": "#0b0b0b",
      "--fg": "#f5f5f5",
      "--primary": "#e2b714",
      "--accent": "#c0392b",
      "--muted": "#888888",
      "--font-display": '"Bodoni Moda"',
      "--font-body": '"Inter"',
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/builder/__tests__/tokens.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/builder/tokens.ts`**

```ts
import type { DesignSpec } from "@/domain/design-spec";

export function designSpecToCssVars(spec: DesignSpec): Record<string, string> {
  const { palette, typography } = spec;
  return {
    "--bg": palette.bg,
    "--fg": palette.fg,
    "--primary": palette.primary,
    "--accent": palette.accent,
    "--muted": palette.muted,
    "--font-display": `"${typography.displayFont}"`,
    "--font-body": `"${typography.bodyFont}"`,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/builder/__tests__/tokens.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/builder/tokens.ts src/builder/__tests__/tokens.test.ts
git commit -m "feat: design tokens to css variables"
```

---

### Task 4: Page model assembler

**Files:**
- Create: `src/builder/page-model.ts`
- Test: `src/builder/__tests__/page-model.test.ts`

**Interfaces:**
- Consumes: `DesignSpec`, `SectionType` from `@/domain/design-spec`; `BusinessContent` from `@/domain/business`.
- Produces:
  - types `HeroProps`, `ServicesProps`, `ContactProps`.
  - `type SectionModel = {type:"hero";props:HeroProps} | {type:"services";props:ServicesProps} | {type:"contact";props:ContactProps}`.
  - `type PageModel = { slug: string; cssVars: Record<string,string>; sections: SectionModel[] }`.
  - `buildPageModel(spec: DesignSpec, content: BusinessContent): PageModel`.

- [ ] **Step 1: Write the failing test**

`src/builder/__tests__/page-model.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { buildPageModel } from "@/builder/page-model";
import type { DesignSpec } from "@/domain/design-spec";
import type { BusinessContent } from "@/domain/business";

const spec: DesignSpec = {
  businessSlug: "mueller-kfz",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero", "services", "contact"],
  tone: "industrial",
};
const content: BusinessContent = {
  name: "Müller KFZ-Werkstatt",
  trade: "KFZ-Werkstatt",
  city: "München",
  tagline: "Ihre Werkstatt in Schwabing",
  about: "Seit 1998 in München.",
  services: [{ name: "Inspektion", description: "Nach Herstellervorgabe." }],
  phone: "+49 89 1234567",
  address: "Leopoldstraße 1, 80802 München",
};

describe("buildPageModel", () => {
  it("orders sections per the spec and wires props from content", () => {
    const model = buildPageModel(spec, content);
    expect(model.slug).toBe("mueller-kfz");
    expect(model.sections.map((s) => s.type)).toEqual(["hero", "services", "contact"]);
    const hero = model.sections[0];
    expect(hero.type === "hero" && hero.props.name).toBe("Müller KFZ-Werkstatt");
    const contact = model.sections[2];
    expect(contact.type === "contact" && contact.props.phone).toBe("+49 89 1234567");
    expect(model.cssVars["--primary"]).toBe("#e2b714");
  });

  it("respects a reordered, partial section list", () => {
    const model = buildPageModel({ ...spec, sections: ["contact", "hero"] }, content);
    expect(model.sections.map((s) => s.type)).toEqual(["contact", "hero"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/builder/__tests__/page-model.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/builder/page-model.ts`**

```ts
import type { DesignSpec, SectionType } from "@/domain/design-spec";
import type { BusinessContent, Service } from "@/domain/business";
import { designSpecToCssVars } from "@/builder/tokens";

export interface HeroProps {
  name: string;
  tagline: string;
  city: string;
}
export interface ServicesProps {
  heading: string;
  services: Service[];
}
export interface ContactProps {
  name: string;
  phone: string;
  email?: string;
  address: string;
}

export type SectionModel =
  | { type: "hero"; props: HeroProps }
  | { type: "services"; props: ServicesProps }
  | { type: "contact"; props: ContactProps };

export interface PageModel {
  slug: string;
  cssVars: Record<string, string>;
  sections: SectionModel[];
}

function sectionFor(type: SectionType, content: BusinessContent): SectionModel {
  switch (type) {
    case "hero":
      return { type: "hero", props: { name: content.name, tagline: content.tagline, city: content.city } };
    case "services":
      return { type: "services", props: { heading: "Leistungen", services: content.services } };
    case "contact":
      return {
        type: "contact",
        props: { name: content.name, phone: content.phone, email: content.email, address: content.address },
      };
  }
}

export function buildPageModel(spec: DesignSpec, content: BusinessContent): PageModel {
  return {
    slug: spec.businessSlug,
    cssVars: designSpecToCssVars(spec),
    sections: spec.sections.map((t) => sectionFor(t, content)),
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/builder/__tests__/page-model.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/builder/page-model.ts src/builder/__tests__/page-model.test.ts
git commit -m "feat: deterministic page-model assembler"
```

---

### Task 5: Section components + registry

**Files:**
- Create: `src/components/sections/Hero.tsx`
- Create: `src/components/sections/Services.tsx`
- Create: `src/components/sections/Contact.tsx`
- Create: `src/components/section-registry.tsx`
- Test: `src/components/__tests__/sections.test.tsx`

**Interfaces:**
- Consumes: `HeroProps`, `ServicesProps`, `ContactProps`, `SectionModel` from `@/builder/page-model`.
- Produces: `Hero`, `Services`, `Contact` React components; `renderSection(section: SectionModel): JSX.Element`.

- [ ] **Step 1: Write the failing test**

`src/components/__tests__/sections.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderSection } from "@/components/section-registry";
import type { SectionModel } from "@/builder/page-model";

describe("renderSection", () => {
  it("renders a hero with name and tagline", () => {
    const s: SectionModel = { type: "hero", props: { name: "Müller KFZ", tagline: "Schwabing", city: "München" } };
    render(renderSection(s));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Müller KFZ");
    expect(screen.getByText("Schwabing")).toBeInTheDocument();
  });

  it("renders all services", () => {
    const s: SectionModel = {
      type: "services",
      props: { heading: "Leistungen", services: [
        { name: "Inspektion", description: "Nach Vorgabe." },
        { name: "Reifenwechsel", description: "Sommer/Winter." },
      ] },
    };
    render(renderSection(s));
    expect(screen.getByText("Inspektion")).toBeInTheDocument();
    expect(screen.getByText("Reifenwechsel")).toBeInTheDocument();
  });

  it("renders a tel: link in contact", () => {
    const s: SectionModel = {
      type: "contact",
      props: { name: "Müller KFZ", phone: "+49 89 1234567", address: "Leopoldstr. 1" },
    };
    render(renderSection(s));
    expect(screen.getByRole("link", { name: /\+49 89 1234567/ })).toHaveAttribute("href", "tel:+49891234567");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/__tests__/sections.test.tsx`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement the three components**

`src/components/sections/Hero.tsx`:
```tsx
import type { HeroProps } from "@/builder/page-model";

export function Hero({ name, tagline, city }: HeroProps) {
  return (
    <section style={{ background: "var(--bg)", color: "var(--fg)", padding: "6rem 1.5rem" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "3rem", margin: 0 }}>{name}</h1>
      <p style={{ fontFamily: "var(--font-body)", color: "var(--primary)" }}>{tagline}</p>
      <p style={{ fontFamily: "var(--font-body)", color: "var(--muted)" }}>{city}</p>
    </section>
  );
}
```

`src/components/sections/Services.tsx`:
```tsx
import type { ServicesProps } from "@/builder/page-model";

export function Services({ heading, services }: ServicesProps) {
  return (
    <section style={{ background: "var(--bg)", color: "var(--fg)", padding: "4rem 1.5rem" }}>
      <h2 style={{ fontFamily: "var(--font-display)" }}>{heading}</h2>
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "1rem" }}>
        {services.map((s) => (
          <li key={s.name} style={{ borderLeft: "3px solid var(--accent)", paddingLeft: "1rem" }}>
            <strong style={{ fontFamily: "var(--font-body)" }}>{s.name}</strong>
            <p style={{ fontFamily: "var(--font-body)", color: "var(--muted)" }}>{s.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

`src/components/sections/Contact.tsx`:
```tsx
import type { ContactProps } from "@/builder/page-model";

export function Contact({ name, phone, email, address }: ContactProps) {
  const telHref = `tel:${phone.replace(/[^+\d]/g, "")}`;
  return (
    <section style={{ background: "var(--bg)", color: "var(--fg)", padding: "4rem 1.5rem" }}>
      <h2 style={{ fontFamily: "var(--font-display)" }}>Kontakt</h2>
      <p style={{ fontFamily: "var(--font-body)" }}>{name}</p>
      <p>
        <a href={telHref} style={{ color: "var(--primary)" }}>{phone}</a>
      </p>
      {email ? (
        <p>
          <a href={`mailto:${email}`} style={{ color: "var(--primary)" }}>{email}</a>
        </p>
      ) : null}
      <address style={{ fontStyle: "normal", color: "var(--muted)" }}>{address}</address>
    </section>
  );
}
```

- [ ] **Step 4: Implement the registry `src/components/section-registry.tsx`**

```tsx
import type { JSX } from "react";
import type { SectionModel } from "@/builder/page-model";
import { Hero } from "@/components/sections/Hero";
import { Services } from "@/components/sections/Services";
import { Contact } from "@/components/sections/Contact";

export function renderSection(section: SectionModel): JSX.Element {
  switch (section.type) {
    case "hero":
      return <Hero key="hero" {...section.props} />;
    case "services":
      return <Services key="services" {...section.props} />;
    case "contact":
      return <Contact key="contact" {...section.props} />;
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm vitest run src/components/__tests__/sections.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git add src/components
git commit -m "feat: section components + registry"
```

---

### Task 6: LLM provider interface, fake provider, DesignSystemAgent

**Files:**
- Create: `src/agents/provider.ts`
- Create: `src/agents/fake-provider.ts`
- Create: `src/agents/design-system-agent.ts`
- Test: `src/agents/__tests__/design-system-agent.test.ts`

**Interfaces:**
- Consumes: `BusinessInput` from `@/domain/business`; `DesignSpec`, `DesignSpecSchema` from `@/domain/design-spec`.
- Produces:
  - `interface LlmProvider { generateDesignSpec(input: BusinessInput): Promise<unknown>; }`
  - `class FakeProvider implements LlmProvider` (constructed with a queue of raw responses).
  - `async function runDesignSystemAgent(input: BusinessInput, provider: LlmProvider, opts?: { maxRetries?: number }): Promise<DesignSpec>` — validates with `DesignSpecSchema`, retries on invalid up to `maxRetries` (default 2), forces `businessSlug = input.slug`, throws after exhausting retries.

- [ ] **Step 1: Write the failing test**

`src/agents/__tests__/design-system-agent.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { FakeProvider } from "@/agents/fake-provider";
import { runDesignSystemAgent } from "@/agents/design-system-agent";
import type { BusinessInput } from "@/domain/business";

const input: BusinessInput = {
  slug: "mueller-kfz",
  content: {
    name: "Müller KFZ-Werkstatt", trade: "KFZ-Werkstatt", city: "München",
    tagline: "Ihre Werkstatt in Schwabing", about: "Seit 1998.",
    services: [{ name: "Inspektion", description: "Nach Vorgabe." }],
    phone: "+49 89 1234567", address: "Leopoldstr. 1, 80802 München",
  },
  photos: [],
};

const validRaw = {
  businessSlug: "ignored-will-be-overwritten",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#888888" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero", "services", "contact"],
  tone: "industrial",
};

describe("runDesignSystemAgent", () => {
  it("returns a validated spec and forces the slug from input", async () => {
    const spec = await runDesignSystemAgent(input, new FakeProvider([validRaw]));
    expect(spec.businessSlug).toBe("mueller-kfz");
    expect(spec.sections).toEqual(["hero", "services", "contact"]);
  });

  it("retries on invalid output then succeeds", async () => {
    const provider = new FakeProvider([{ palette: "broken" }, validRaw]);
    const spec = await runDesignSystemAgent(input, provider, { maxRetries: 2 });
    expect(spec.tone).toBe("industrial");
    expect(provider.calls).toBe(2);
  });

  it("throws after exhausting retries", async () => {
    const provider = new FakeProvider([{ bad: 1 }, { bad: 2 }, { bad: 3 }]);
    await expect(runDesignSystemAgent(input, provider, { maxRetries: 2 })).rejects.toThrow(/design spec/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/agents/__tests__/design-system-agent.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/agents/provider.ts`**

```ts
import type { BusinessInput } from "@/domain/business";

export interface LlmProvider {
  /** Returns the raw (unvalidated) design-spec object the model produced. */
  generateDesignSpec(input: BusinessInput): Promise<unknown>;
}
```

- [ ] **Step 4: Implement `src/agents/fake-provider.ts`**

```ts
import type { BusinessInput } from "@/domain/business";
import type { LlmProvider } from "@/agents/provider";

export class FakeProvider implements LlmProvider {
  public calls = 0;
  constructor(private readonly queue: unknown[]) {}
  async generateDesignSpec(_input: BusinessInput): Promise<unknown> {
    const next = this.queue[this.calls] ?? this.queue[this.queue.length - 1];
    this.calls += 1;
    return next;
  }
}
```

- [ ] **Step 5: Implement `src/agents/design-system-agent.ts`**

```ts
import type { BusinessInput } from "@/domain/business";
import { DesignSpecSchema, type DesignSpec } from "@/domain/design-spec";
import type { LlmProvider } from "@/agents/provider";

export async function runDesignSystemAgent(
  input: BusinessInput,
  provider: LlmProvider,
  opts: { maxRetries?: number } = {},
): Promise<DesignSpec> {
  const maxRetries = opts.maxRetries ?? 2;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const raw = await provider.generateDesignSpec(input);
    const candidate =
      raw && typeof raw === "object" ? { ...(raw as Record<string, unknown>), businessSlug: input.slug } : raw;
    const result = DesignSpecSchema.safeParse(candidate);
    if (result.success) return result.data;
    lastError = result.error;
  }
  throw new Error(`Failed to produce a valid design spec after ${maxRetries + 1} attempts: ${String(lastError)}`);
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `pnpm vitest run src/agents/__tests__/design-system-agent.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 7: Commit**

```bash
git add src/agents
git commit -m "feat: llm provider interface, fake provider, design-system agent"
```

---

### Task 7: Anthropic provider (real, metered)

**Files:**
- Create: `src/agents/anthropic-provider.ts`
- Create: `src/agents/prompt.ts`
- Test: `src/agents/__tests__/prompt.test.ts`

**Interfaces:**
- Consumes: `BusinessInput`; `SECTION_TYPES` from `@/domain/design-spec`; `LlmProvider`.
- Produces:
  - `buildDesignPrompt(input: BusinessInput): string` (deterministic, testable).
  - `class AnthropicProvider implements LlmProvider` using `@anthropic-ai/sdk`, model `claude-sonnet-5`, that parses the model's JSON and logs `usage` token counts.

- [ ] **Step 1: Write the failing test (prompt only; the SDK call is not unit-tested)**

`src/agents/__tests__/prompt.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { buildDesignPrompt } from "@/agents/prompt";
import type { BusinessInput } from "@/domain/business";

const input: BusinessInput = {
  slug: "mueller-kfz",
  content: {
    name: "Müller KFZ-Werkstatt", trade: "KFZ-Werkstatt", city: "München",
    tagline: "Ihre Werkstatt in Schwabing", about: "Seit 1998.",
    services: [{ name: "Inspektion", description: "Nach Vorgabe." }],
    phone: "+49 89 1234567", address: "Leopoldstr. 1, 80802 München",
  },
  photos: [],
};

describe("buildDesignPrompt", () => {
  it("includes the business name, trade, and the allowed section types", () => {
    const p = buildDesignPrompt(input);
    expect(p).toContain("Müller KFZ-Werkstatt");
    expect(p).toContain("KFZ-Werkstatt");
    expect(p).toContain("hero");
    expect(p).toContain("services");
    expect(p).toContain("contact");
  });
  it("instructs JSON-only output", () => {
    expect(buildDesignPrompt(input).toLowerCase()).toContain("json");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/agents/__tests__/prompt.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/agents/prompt.ts`**

```ts
import type { BusinessInput } from "@/domain/business";
import { SECTION_TYPES } from "@/domain/design-spec";

export function buildDesignPrompt(input: BusinessInput): string {
  const { content } = input;
  return [
    "Du bist Art-Director fuer eine Webagentur. Entwirf ein einzigartiges Design-System",
    `fuer dieses Unternehmen in ${content.city}.`,
    "",
    `Name: ${content.name}`,
    `Branche: ${content.trade}`,
    `Slogan: ${content.tagline}`,
    `Ueber: ${content.about}`,
    `Leistungen: ${content.services.map((s) => s.name).join(", ")}`,
    "",
    "Antworte AUSSCHLIESSLICH mit einem JSON-Objekt, keine Erklaerung, mit den Feldern:",
    '- palette: { bg, fg, primary, accent, muted } (jeweils Hex-Farben wie "#0b0b0b")',
    "- typography: { displayFont, bodyFont } (echte Google-Font-Namen)",
    `- sections: geordnete Teilmenge von ${JSON.stringify([...SECTION_TYPES])}`,
    "- tone: ein Wort, das die Designsprache beschreibt",
    "",
    "Die Farben muessen zur Branche passen und einen klaren Kontrast haben.",
  ].join("\n");
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/agents/__tests__/prompt.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Implement `src/agents/anthropic-provider.ts` (not unit-tested; exercised via CLI in Task 8)**

```ts
import Anthropic from "@anthropic-ai/sdk";
import type { BusinessInput } from "@/domain/business";
import type { LlmProvider } from "@/agents/provider";
import { buildDesignPrompt } from "@/agents/prompt";

export class AnthropicProvider implements LlmProvider {
  private readonly client: Anthropic;
  constructor(apiKey = process.env.ANTHROPIC_API_KEY) {
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    this.client = new Anthropic({ apiKey });
  }

  async generateDesignSpec(input: BusinessInput): Promise<unknown> {
    const msg = await this.client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 1024,
      messages: [{ role: "user", content: buildDesignPrompt(input) }],
    });
    const usage = msg.usage;
    // Metered-billing transparency: record token usage for cost tracking.
    console.error(
      `[design-agent] ${input.slug} tokens in=${usage.input_tokens} out=${usage.output_tokens}`,
    );
    const block = msg.content.find((c) => c.type === "text");
    const text = block && block.type === "text" ? block.text : "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return JSON.parse(json);
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add src/agents/prompt.ts src/agents/anthropic-provider.ts src/agents/__tests__/prompt.test.ts
git commit -m "feat: anthropic design provider + deterministic prompt"
```

---

### Task 8: CLI build-site + persisted site record + live preview route

**Files:**
- Create: `src/builder/site-store.ts`
- Create: `scripts/build-site.ts`
- Create: `examples/mueller-kfz.json`
- Create: `src/app/preview/[slug]/page.tsx`
- Test: `src/builder/__tests__/site-store.test.ts`

**Interfaces:**
- Consumes: `PageModel` from `@/builder/page-model`; `runDesignSystemAgent`; `FakeProvider`/`AnthropicProvider`; `BusinessInputSchema`.
- Produces:
  - `writeSite(model: PageModel, dir?: string): string` (writes `<dir>/<slug>.json`, returns path) and `readSite(slug: string, dir?: string): PageModel`.
  - CLI `scripts/build-site.ts`: reads a business JSON path, builds, writes to `.forge/sites/`.
  - Route `/preview/[slug]` renders the stored `PageModel`.

- [ ] **Step 1: Write the failing test**

`src/builder/__tests__/site-store.test.ts`:
```ts
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeSite, readSite } from "@/builder/site-store";
import type { PageModel } from "@/builder/page-model";

const model: PageModel = {
  slug: "mueller-kfz",
  cssVars: { "--bg": "#0b0b0b" },
  sections: [{ type: "hero", props: { name: "Müller KFZ", tagline: "Schwabing", city: "München" } }],
};

let dir: string;
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

describe("site-store", () => {
  it("writes then reads back an identical page model", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-"));
    const path = writeSite(model, dir);
    expect(path).toBe(join(dir, "mueller-kfz.json"));
    expect(readSite("mueller-kfz", dir)).toEqual(model);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/builder/__tests__/site-store.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/builder/site-store.ts`**

```ts
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PageModel } from "@/builder/page-model";

export const DEFAULT_SITES_DIR = ".forge/sites";

export function writeSite(model: PageModel, dir: string = DEFAULT_SITES_DIR): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${model.slug}.json`);
  writeFileSync(path, JSON.stringify(model, null, 2), "utf8");
  return path;
}

export function readSite(slug: string, dir: string = DEFAULT_SITES_DIR): PageModel {
  return JSON.parse(readFileSync(join(dir, `${slug}.json`), "utf8")) as PageModel;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/builder/__tests__/site-store.test.ts`
Expected: PASS.

- [ ] **Step 5: Create the sample input `examples/mueller-kfz.json`**

```json
{
  "slug": "mueller-kfz",
  "content": {
    "name": "Müller KFZ-Werkstatt",
    "trade": "KFZ-Werkstatt",
    "city": "München",
    "tagline": "Ihre Meisterwerkstatt in Schwabing",
    "about": "Familienbetrieb seit 1998, spezialisiert auf deutsche Fabrikate.",
    "services": [
      { "name": "Inspektion", "description": "Wartung nach Herstellervorgabe." },
      { "name": "HU/AU", "description": "Hauptuntersuchung direkt vor Ort." },
      { "name": "Reifenwechsel", "description": "Einlagerung inklusive." }
    ],
    "phone": "+49 89 1234567",
    "email": "kontakt@mueller-kfz.example",
    "address": "Leopoldstraße 1, 80802 München"
  },
  "photos": []
}
```

- [ ] **Step 6: Implement the CLI `scripts/build-site.ts`**

```ts
import { readFileSync } from "node:fs";
import { BusinessInputSchema } from "@/domain/business";
import { runDesignSystemAgent } from "@/agents/design-system-agent";
import { FakeProvider } from "@/agents/fake-provider";
import { AnthropicProvider } from "@/agents/anthropic-provider";
import type { LlmProvider } from "@/agents/provider";
import { buildPageModel } from "@/builder/page-model";
import { writeSite } from "@/builder/site-store";

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("usage: pnpm build-site <business.json>");
  const input = BusinessInputSchema.parse(JSON.parse(readFileSync(path, "utf8")));

  const useFake = process.env.FORGE_FAKE === "1" || !process.env.ANTHROPIC_API_KEY;
  const provider: LlmProvider = useFake
    ? new FakeProvider([{
        businessSlug: input.slug,
        palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#8a8a8a" },
        typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
        sections: ["hero", "services", "contact"],
        tone: "industrial",
      }])
    : new AnthropicProvider();
  if (useFake) console.error("[build-site] using FakeProvider (no ANTHROPIC_API_KEY or FORGE_FAKE=1)");

  const spec = await runDesignSystemAgent(input, provider);
  const model = buildPageModel(spec, input.content);
  const out = writeSite(model);
  console.log(`built ${input.slug} -> ${out}`);
  console.log(`preview at /preview/${input.slug} (run: pnpm dev)`);
}

main().catch((err) => { console.error(err); process.exit(1); });
```

- [ ] **Step 7: Implement the preview route `src/app/preview/[slug]/page.tsx`**

```tsx
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { readSite } from "@/builder/site-store";
import { renderSection } from "@/components/section-registry";
import type { PageModel } from "@/builder/page-model";

export const dynamic = "force-dynamic";
// Pre-consent preview: never index a business's mockup.
export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let model: PageModel;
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

- [ ] **Step 8: End-to-end check (fake provider, no API key needed)**

Run:
```bash
FORGE_FAKE=1 pnpm build-site examples/mueller-kfz.json
pnpm dev
```
Expected: console prints `built mueller-kfz -> .forge/sites/mueller-kfz.json`; opening `http://localhost:3000/preview/mueller-kfz` shows the dark industrial KFZ site (hero + Leistungen + Kontakt) with a working `tel:` link.

- [ ] **Step 9: Run the full suite + typecheck**

Run: `pnpm test && pnpm typecheck`
Expected: all tests pass; no type errors.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: build-site CLI + persisted site record + preview route"
```

---

## Self-Review

**Spec coverage (engine-core slice of section 6, step 1):**
- DesignSpec agent -> Task 6 (+ real provider Task 7). Build agent + component library -> Tasks 4-5. "One business JSON in, site out (local)" -> Task 8 (CLI + preview). Determinism/metered/German-copy constraints -> Tasks 2-8 honor them. QA loop, discovery, outreach, CMS, data-layer/state-machine are explicitly OUT of this plan (later build-order steps), as intended.

**Placeholder scan:** No TBD/TODO; every code step shows complete code; every run step shows the command + expected output.

**Type consistency:** `DesignSpec`, `BusinessContent`, `SectionType` flow from Task 2; `PageModel`/`SectionModel`/`*Props` defined in Task 4 and consumed unchanged in Tasks 5 + 8; `LlmProvider.generateDesignSpec` signature defined in Task 6 and implemented identically by `FakeProvider` (Task 6) and `AnthropicProvider` (Task 7); `writeSite`/`readSite` defined and used with matching signatures in Task 8.

**Out-of-scope (next plans):** QA agent loop, consent state machine + DB, discovery (Places), compliant outreach (review-and-click), production deploy, CMS. Each gets its own plan per spec section 9.
