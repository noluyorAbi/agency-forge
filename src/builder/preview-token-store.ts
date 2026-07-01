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
