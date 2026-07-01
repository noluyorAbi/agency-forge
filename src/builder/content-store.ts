import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BusinessContentSchema, type BusinessContent } from "@/domain/business";

export const DEFAULT_CONTENT_DIR = ".forge/content";

const SLUG_RE = /^[a-z0-9-]+$/;

function assertSafeSlug(slug: string): void {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid slug: ${JSON.stringify(slug)}`);
}

export function writeContent(slug: string, content: BusinessContent, dir: string = DEFAULT_CONTENT_DIR): string {
  assertSafeSlug(slug);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${slug}.json`);
  writeFileSync(path, JSON.stringify(content, null, 2), "utf8");
  return path;
}

export function readContent(slug: string, dir: string = DEFAULT_CONTENT_DIR): BusinessContent {
  assertSafeSlug(slug);
  const raw = JSON.parse(readFileSync(join(dir, `${slug}.json`), "utf8"));
  return BusinessContentSchema.parse(raw);
}
