import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeContent, readContent } from "@/builder/content-store";
import type { BusinessContent } from "@/domain/business";

const content: BusinessContent = {
  name: "Müller KFZ",
  trade: "KFZ-Werkstatt",
  city: "München",
  tagline: "t",
  about: "a",
  services: [{ name: "Inspektion", description: "d" }],
  phone: "+49 89 1",
  address: "Leopoldstr. 1",
};

let dir: string;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("content-store", () => {
  it("writes then reads back identical content", () => {
    dir = mkdtempSync(join(tmpdir(), "forge-content-"));
    writeContent("mueller-kfz", content, dir);
    expect(readContent("mueller-kfz", dir)).toEqual(content);
  });

  it("rejects path-traversal slugs", () => {
    expect(() => readContent("../../etc/passwd")).toThrow(/invalid slug/);
  });
});
