import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PageModel } from "@/builder/page-model";

export const DEFAULT_SITES_DIR = ".forge/sites";

const SLUG_RE = /^[a-z0-9-]+$/;

/** Guard against path traversal: a slug becomes a filename, so reject anything
 *  that is not a plain `[a-z0-9-]+` token (no `/`, `..`, `.`, or separators). */
function assertSafeSlug(slug: string): void {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid slug: ${JSON.stringify(slug)}`);
}

export function writeSite(model: PageModel, dir: string = DEFAULT_SITES_DIR): string {
  assertSafeSlug(model.slug);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${model.slug}.json`);
  writeFileSync(path, JSON.stringify(model, null, 2), "utf8");
  return path;
}

export function readSite(slug: string, dir: string = DEFAULT_SITES_DIR): PageModel {
  assertSafeSlug(slug);
  return JSON.parse(readFileSync(join(dir, `${slug}.json`), "utf8")) as PageModel;
}
