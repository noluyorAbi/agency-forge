import type { BusinessInput } from "@/domain/business";
import type { DesignSpec } from "@/domain/design-spec";
import type { QaIssue } from "@/domain/qa";
import { buildPageModel, type PageModel } from "@/builder/page-model";
import { runDesignSystemAgent } from "@/agents/design-system-agent";
import type { LlmProvider } from "@/agents/provider";
import { runStaticChecks } from "@/qa/static-checks";
import { runVisionCritique } from "@/qa/run-vision-critique";
import type { VisionProvider, Screenshot } from "@/qa/vision-provider";

export interface QaReport {
  slug: string;
  pass: boolean;
  iterations: number;
  issues: QaIssue[];
}

export interface RunQaAgentParams {
  input: BusinessInput;
  initialSpec: DesignSpec;
  designProvider: LlmProvider;
  visionProvider: VisionProvider | null;
  /** Called once per iteration with the PageModel currently under review, so the
   *  caller can persist it (site file + preview token) before screenshotting the
   *  live preview route — the model changes between iterations when the fix loop
   *  regenerates the design spec. */
  captureScreenshots: (slug: string, model: PageModel) => Promise<Screenshot[]>;
  maxIters?: number;
}

export interface RunQaAgentResult {
  report: QaReport;
  model: PageModel;
  spec: DesignSpec;
}

function hasBlockingIssue(issues: QaIssue[]): boolean {
  return issues.some((i) => i.severity === "error");
}

export async function runQaAgent(params: RunQaAgentParams): Promise<RunQaAgentResult> {
  const { input, designProvider, visionProvider, captureScreenshots } = params;
  const maxIters = params.maxIters ?? 3;

  let spec = params.initialSpec;
  let model = buildPageModel(spec, input.content);
  let issues: QaIssue[] = [];
  let iterations = 0;

  for (iterations = 1; iterations <= maxIters; iterations++) {
    issues = runStaticChecks(model);

    if (visionProvider) {
      const screenshots = await captureScreenshots(input.slug, model);
      const visionCritique = await runVisionCritique(screenshots, input.slug, visionProvider);
      issues = [...issues, ...visionCritique.issues];
    }

    if (!hasBlockingIssue(issues)) {
      return { report: { slug: input.slug, pass: true, iterations, issues }, model, spec };
    }

    if (iterations === maxIters) break;

    const feedback = issues.filter((i) => i.severity === "error").map((i) => i.message);
    spec = await runDesignSystemAgent(input, designProvider, { feedback });
    model = buildPageModel(spec, input.content);
  }

  return { report: { slug: input.slug, pass: false, iterations, issues }, model, spec };
}
