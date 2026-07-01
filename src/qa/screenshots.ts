import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import type { Screenshot } from "@/qa/vision-provider";

const VIEWPORTS: Array<{ name: Screenshot["viewport"]; width: number; height: number }> = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

export async function captureScreenshots(url: string, outDir: string): Promise<Screenshot[]> {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const results: Screenshot[] = [];
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.goto(url, { waitUntil: "networkidle" });
      const path = join(outDir, `${vp.name}.png`);
      await page.screenshot({ path, fullPage: true });
      await page.close();
      results.push({ viewport: vp.name, path });
    }
    return results;
  } finally {
    await browser.close();
  }
}
