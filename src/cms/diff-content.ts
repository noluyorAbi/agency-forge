import type { BusinessContent } from "@/domain/business";
import type { DiffEntry } from "@/domain/cms";

const SCALAR_FIELDS = ["name", "trade", "city", "tagline", "about", "phone", "email", "address"] as const;

export function diffContent(before: BusinessContent, after: BusinessContent): DiffEntry[] {
  const diff: DiffEntry[] = [];

  for (const field of SCALAR_FIELDS) {
    const b = before[field] ?? "";
    const a = after[field] ?? "";
    if (b !== a) diff.push({ field, before: String(b), after: String(a) });
  }

  const beforeServices = JSON.stringify(before.services);
  const afterServices = JSON.stringify(after.services);
  if (beforeServices !== afterServices) {
    diff.push({ field: "services", before: beforeServices, after: afterServices });
  }

  return diff;
}
