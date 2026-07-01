import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { readSite } from "@/builder/site-store";
import { isPublished } from "@/builder/published-site-store";
import { renderSection } from "@/components/section-registry";
import type { PageModel } from "@/builder/page-model";

export const dynamic = "force-dynamic";

export default async function PublicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isPublished(slug)) notFound();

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
