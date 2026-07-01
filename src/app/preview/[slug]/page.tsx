import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { readSite } from "@/builder/site-store";
import { readToken } from "@/builder/preview-token-store";
import { renderSection } from "@/components/section-registry";
import type { PageModel } from "@/builder/page-model";

export const dynamic = "force-dynamic";
// Pre-consent preview: never index a business's mockup.
export const metadata = { robots: { index: false, follow: false } };

export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const { token } = await searchParams;

  const expected = readToken(slug);
  if (!expected || token !== expected) notFound();

  let model: PageModel | null = null;
  try {
    model = readSite(slug);
  } catch {
    notFound();
  }
  return (
    <main style={model!.cssVars as CSSProperties}>
      {model!.sections.map((s) => renderSection(s))}
    </main>
  );
}
