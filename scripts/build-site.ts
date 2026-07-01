import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BusinessInputSchema } from "@/domain/business";
import { runDesignSystemAgent } from "@/agents/design-system-agent";
import { FakeProvider } from "@/agents/fake-provider";
import { AnthropicProvider } from "@/agents/anthropic-provider";
import type { LlmProvider } from "@/agents/provider";
import { writeSite } from "@/builder/site-store";
import { writeContent } from "@/builder/content-store";
import { generateToken, readToken, writeToken } from "@/builder/preview-token-store";
import { runQaAgent } from "@/qa/qa-agent";
import { captureScreenshots as capturePreviewScreenshots } from "@/qa/screenshots";
import { AnthropicVisionProvider } from "@/qa/anthropic-vision-provider";
import type { VisionProvider } from "@/qa/vision-provider";

const FAKE_DESIGN_SPEC = {
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#8a8a8a" },
  typography: { displayFont: "Bodoni Moda", bodyFont: "Inter" },
  sections: ["hero", "services", "contact"] as const,
  tone: "industrial",
};

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("usage: pnpm build-site <business.json>");
  const input = BusinessInputSchema.parse(JSON.parse(readFileSync(path, "utf8")));

  const useFake = process.env.FORGE_FAKE === "1" || !process.env.ANTHROPIC_API_KEY;
  const designProvider: LlmProvider = useFake
    ? new FakeProvider([{ ...FAKE_DESIGN_SPEC, businessSlug: input.slug, sections: [...FAKE_DESIGN_SPEC.sections] }])
    : new AnthropicProvider();
  if (useFake) console.error("[build-site] using FakeProvider (no ANTHROPIC_API_KEY or FORGE_FAKE=1)");

  const initialSpec = await runDesignSystemAgent(input, designProvider);

  const skipVision = process.env.FORGE_SKIP_VISION === "1" || useFake;
  const visionProvider: VisionProvider | null = skipVision ? null : new AnthropicVisionProvider();
  if (skipVision) console.error("[build-site] skipping vision QA (fake mode or FORGE_SKIP_VISION=1)");

  const previewBase = process.env.FORGE_PREVIEW_BASE_URL ?? "http://localhost:3000";
  const { report, model, spec } = await runQaAgent({
    input,
    initialSpec,
    designProvider,
    visionProvider,
    // The preview route is token-gated, and the fix loop rebuilds the model between
    // iterations, so persist each candidate + its token before screenshotting it live.
    captureScreenshots: (slug, currentModel) => {
      writeSite(currentModel);
      const token = readToken(slug) ?? generateToken();
      writeToken(slug, token);
      return capturePreviewScreenshots(`${previewBase}/preview/${slug}?token=${token}`, join(".forge/qa", slug));
    },
  });

  const out = writeSite(model);
  writeContent(input.slug, input.content);
  const token = generateToken();
  writeToken(input.slug, token);

  mkdirSync(join(".forge/qa", input.slug), { recursive: true });
  writeFileSync(join(".forge/qa", input.slug, "report.json"), JSON.stringify({ ...report, spec }, null, 2));

  console.log(`built ${input.slug} -> ${out}`);
  console.log(`qa: pass=${report.pass} iterations=${report.iterations} issues=${report.issues.length}`);
  console.log(`preview: ${previewBase}/preview/${input.slug}?token=${token}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
