import { QaCritiqueSchema, type QaCritique } from "@/domain/qa";
import type { Screenshot, VisionProvider } from "@/qa/vision-provider";

export async function runVisionCritique(
  screenshots: Screenshot[],
  slug: string,
  provider: VisionProvider,
  opts: { maxRetries?: number } = {},
): Promise<QaCritique> {
  const maxRetries = opts.maxRetries ?? 2;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const raw = await provider.critique(screenshots, { slug });
    const result = QaCritiqueSchema.safeParse(raw);
    if (result.success) return result.data;
    lastError = result.error;
  }
  throw new Error(
    `Failed to produce a valid vision critique after ${maxRetries + 1} attempts: ${String(lastError)}`,
  );
}
