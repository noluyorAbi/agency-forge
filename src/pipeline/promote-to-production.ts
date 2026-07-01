import type { BusinessRecord } from "@/domain/pipeline";
import type { BusinessStore } from "@/pipeline/business-store";
import { markPublished, unpublish } from "@/builder/published-site-store";

export interface PromoteOpts {
  dir?: string;
}

export async function promoteToProduction(
  businesses: BusinessStore,
  id: string,
  slug: string,
  now: string,
  opts: PromoteOpts = {},
): Promise<BusinessRecord> {
  const record = await businesses.apply(id, "publish", { now });
  markPublished(slug, opts.dir);
  return record;
}

export async function demoteFromProduction(
  businesses: BusinessStore,
  id: string,
  slug: string,
  now: string,
  opts: PromoteOpts = {},
): Promise<BusinessRecord> {
  const record = await businesses.apply(id, "suppress", { now });
  unpublish(slug, opts.dir);
  return record;
}
