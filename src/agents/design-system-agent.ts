import type { BusinessInput } from "@/domain/business";
import { DesignSpecSchema, type DesignSpec } from "@/domain/design-spec";
import type { LlmProvider } from "@/agents/provider";

export async function runDesignSystemAgent(
  input: BusinessInput,
  provider: LlmProvider,
  opts: { maxRetries?: number; feedback?: string[] } = {},
): Promise<DesignSpec> {
  const maxRetries = opts.maxRetries ?? 2;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const raw = await provider.generateDesignSpec(input, opts.feedback);
    const candidate =
      raw && typeof raw === "object"
        ? { ...(raw as Record<string, unknown>), businessSlug: input.slug }
        : raw;
    const result = DesignSpecSchema.safeParse(candidate);
    if (result.success) return result.data;
    lastError = result.error;
  }
  throw new Error(
    `Failed to produce a valid design spec after ${maxRetries + 1} attempts: ${String(lastError)}`,
  );
}
