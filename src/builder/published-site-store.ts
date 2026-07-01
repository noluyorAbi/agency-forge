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
