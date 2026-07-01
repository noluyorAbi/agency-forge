import type { BusinessContent } from "@/domain/business";

export interface CmsProvider {
  /** Returns the raw (unvalidated) content patch object the model produced. */
  interpretChange(current: BusinessContent, instruction: string): Promise<unknown>;
}
