import type { Action, BusinessRecord, BusinessStatus } from "@/domain/pipeline";

export class IllegalTransitionError extends Error {}

const ALLOWED: Record<BusinessStatus, Partial<Record<Action, BusinessStatus>>> = {
  discovered: { preview: "previewed", suppress: "suppressed" },
  previewed: { contact: "contacted", suppress: "suppressed" },
  contacted: { consent: "consented", decline: "declined", suppress: "suppressed" },
  consented: { publish: "published", decline: "declined", suppress: "suppressed" },
  published: { suppress: "suppressed" },
  managed: { suppress: "suppressed" },
  declined: { reactivate: "discovered", suppress: "suppressed" },
  suppressed: { reactivate: "discovered" },
};

export function transition(
  record: BusinessRecord,
  action: Action,
  opts: { now: string; consentMethod?: string },
): BusinessRecord {
  if (action === "publish" && !record.consent) {
    throw new IllegalTransitionError(
      `cannot publish "${record.slug}": no consent has been recorded for this business`,
    );
  }
  if (action === "consent" && !opts.consentMethod) {
    throw new IllegalTransitionError(`cannot record consent for "${record.slug}": consentMethod is required`);
  }

  const nextStatus = ALLOWED[record.status]?.[action];
  if (!nextStatus) {
    throw new IllegalTransitionError(
      `illegal transition "${action}" from status "${record.status}" for "${record.slug}"`,
    );
  }

  return {
    ...record,
    status: nextStatus,
    consent:
      action === "consent" ? { method: opts.consentMethod!, grantedAt: opts.now } : record.consent,
    history: [...record.history, { action, at: opts.now }],
  };
}
