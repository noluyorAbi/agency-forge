import type { BusinessRecord } from "@/domain/pipeline";
import type { BusinessContent } from "@/domain/business";
import type { OutreachChannel, OutreachDraft } from "@/domain/outreach";

export interface DraftOutreachParams {
  id: string;
  record: BusinessRecord;
  content: BusinessContent;
  contact: string;
  previewUrl: string;
  channel?: OutreachChannel;
  now: string;
}

export function draftOutreach(params: DraftOutreachParams): OutreachDraft {
  const { id, record, content, contact, previewUrl, now } = params;
  const channel = params.channel ?? "postal";

  const body = [
    "Sehr geehrte Damen und Herren,",
    "",
    `wir haben fuer ${content.name} in ${content.city} bereits eine Website erstellt.`,
    `Sie koennen sie hier ansehen: ${previewUrl}`,
    "",
    "Wenn Sie sie behalten moechten, melden Sie sich gerne bei uns.",
    "",
    "Mit freundlichen Gruessen",
  ].join("\n");

  return {
    id,
    businessId: record.id,
    slug: record.slug,
    channel,
    contact,
    subject: `Ihre neue Website: ${content.name}`,
    body,
    previewUrl,
    status: "pending_approval",
    createdAt: now,
    decidedAt: null,
  };
}
