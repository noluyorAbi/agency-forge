import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { markPublished, isPublished, unpublish } from "@/builder/published-site-store";

let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("published-site-store", () => {
  it("is not published by default", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    expect(isPublished("mueller-kfz", dir)).toBe(false);
  });

  it("reports published after markPublished", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    markPublished("mueller-kfz", dir);
    expect(isPublished("mueller-kfz", dir)).toBe(true);
  });

  it("reports not published after unpublish", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    markPublished("mueller-kfz", dir);
    unpublish("mueller-kfz", dir);
    expect(isPublished("mueller-kfz", dir)).toBe(false);
  });

  it("unpublish on a never-published slug is a safe no-op", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-pub-"));
    expect(() => unpublish("never-published", dir)).not.toThrow();
  });

  it("rejects path-traversal slugs", () => {
    expect(() => isPublished("../../etc/passwd")).toThrow(/invalid slug/);
    expect(() => markPublished("a/b")).toThrow(/invalid slug/);
  });
});
