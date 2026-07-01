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
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("site-store", () => {
  it("writes then reads back an identical page model", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-"));
    const path = writeSite(model, dir);
    expect(path).toBe(join(dir, "mueller-kfz.json"));
    expect(readSite("mueller-kfz", dir)).toEqual(model);
  });

  it("rejects path-traversal slugs instead of reading outside the dir", () => {
    expect(() => readSite("../../../../etc/passwd")).toThrow(/invalid slug/);
    expect(() => readSite("a/b")).toThrow(/invalid slug/);
    expect(() => readSite("..")).toThrow(/invalid slug/);
  });
});
