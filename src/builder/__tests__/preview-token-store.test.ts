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
