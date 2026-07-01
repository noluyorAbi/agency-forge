import type { OutreachQueue } from "@/outreach/outreach-queue";
import type { OutreachDraft } from "@/domain/outreach";
import type { BusinessStore } from "@/pipeline/business-store";
import type { BusinessRecord } from "@/domain/pipeline";

export async function approveAndContact(
  queue: OutreachQueue,
  businesses: BusinessStore,
  draftId: string,
  now: string,
): Promise<{ draft: OutreachDraft; business: BusinessRecord }> {
  const draft = await queue.approve(draftId, now);
  try {
    const business = await businesses.apply(draft.businessId, "contact", { now });
    return { draft, business };
  } catch (err) {
    await queue.reject(draftId, now).catch(() => {});
    // Restore to pending_approval rather than leaving it rejected, since the
    // failure was the business's state, not a human decision to reject.
    const reverted: OutreachDraft = { ...draft, status: "pending_approval", decidedAt: null };
    await queue.enqueue(reverted).catch(() => {});
    throw err;
  }
}
