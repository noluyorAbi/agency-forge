import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readContent, writeContent } from "@/builder/content-store";
import { writeSite } from "@/builder/site-store";
import { applyContentChange } from "@/cms/apply-content-change";
import { FakeCmsProvider } from "@/cms/fake-cms-provider";
import { AnthropicCmsProvider } from "@/cms/anthropic-cms-provider";
import type { CmsProvider } from "@/cms/cms-provider";
import type { DesignSpec } from "@/domain/design-spec";

async function main() {
  const [slug, instruction] = process.argv.slice(2);
  if (!slug || !instruction) throw new Error('usage: pnpm cms-edit <slug> "<instruction>"');

  const currentContent = readContent(slug);
  const qaReport = JSON.parse(readFileSync(join(".forge/qa", slug, "report.json"), "utf8")) as { spec: DesignSpec };

  const useFake = process.env.FORGE_FAKE === "1" || !process.env.ANTHROPIC_API_KEY;
  const provider: CmsProvider = useFake ? new FakeCmsProvider([{}]) : new AnthropicCmsProvider();
  if (useFake) {
    console.error(
      "[cms-edit] using FakeCmsProvider (no ANTHROPIC_API_KEY or FORGE_FAKE=1) - patch will be a no-op unless queued",
    );
  }

  const { content, model, change } = await applyContentChange({
    id: `c-${Date.now()}`,
    slug,
    currentContent,
    spec: qaReport.spec,
    instruction,
    provider,
    now: new Date().toISOString(),
  });

  writeContent(slug, content);
  writeSite(model);

  console.log(`applied change to ${slug}:`);
  for (const entry of change.diff) {
    console.log(`  ${entry.field}: "${entry.before}" -> "${entry.after}"`);
  }
  if (change.diff.length === 0) console.log("  (no fields changed)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
