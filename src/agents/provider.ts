import type { BusinessInput } from "@/domain/business";

export interface LlmProvider {
  /** Returns the raw (unvalidated) design-spec object the model produced.
   *  `feedback`, when present, lists issues the previous attempt must fix. */
  generateDesignSpec(input: BusinessInput, feedback?: string[]): Promise<unknown>;
}
