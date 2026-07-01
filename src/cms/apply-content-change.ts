import { BusinessContentSchema, type BusinessContent } from "@/domain/business";
import { ContentPatchSchema, type CmsChange } from "@/domain/cms";
import type { DesignSpec } from "@/domain/design-spec";
import type { CmsProvider } from "@/cms/cms-provider";
import { diffContent } from "@/cms/diff-content";
import { buildPageModel, type PageModel } from "@/builder/page-model";

export interface ApplyContentChangeParams {
  id: string;
  slug: string;
  currentContent: BusinessContent;
  spec: DesignSpec;
  instruction: string;
  provider: CmsProvider;
  now: string;
  maxRetries?: number;
}

export interface ApplyContentChangeResult {
  content: BusinessContent;
  model: PageModel;
  change: CmsChange;
}

export async function applyContentChange(params: ApplyContentChangeParams): Promise<ApplyContentChangeResult> {
  const maxRetries = params.maxRetries ?? 2;
  let lastError: unknown;
  let patch: Record<string, unknown> | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const raw = await params.provider.interpretChange(params.currentContent, params.instruction);
    const result = ContentPatchSchema.safeParse(raw);
    if (result.success) {
      patch = result.data;
      break;
    }
    lastError = result.error;
  }

  if (!patch) {
    throw new Error(`Failed to produce a valid content patch after ${maxRetries + 1} attempts: ${String(lastError)}`);
  }

  const merged = BusinessContentSchema.parse({ ...params.currentContent, ...patch });
  const diff = diffContent(params.currentContent, merged);
  const model = buildPageModel(params.spec, merged);

  const change: CmsChange = {
    id: params.id,
    slug: params.slug,
    instruction: params.instruction,
    diff,
    appliedAt: params.now,
  };

  return { content: merged, model, change };
}
