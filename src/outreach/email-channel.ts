import { Resend } from "resend";
import type { OutreachDraft } from "@/domain/outreach";

export interface OutreachChannel {
  send(draft: OutreachDraft): Promise<void>;
}

export class ResendEmailChannel implements OutreachChannel {
  private readonly client: Resend;
  constructor(
    private readonly from: string,
    apiKey = process.env.RESEND_API_KEY,
  ) {
    if (!apiKey) throw new Error("RESEND_API_KEY is not set");
    this.client = new Resend(apiKey);
  }

  async send(draft: OutreachDraft): Promise<void> {
    if (draft.channel !== "email") {
      throw new Error(`ResendEmailChannel cannot send a "${draft.channel}" draft (only "email")`);
    }
    const { error } = await this.client.emails.send({
      from: this.from,
      to: draft.contact,
      subject: draft.subject,
      text: draft.body,
    });
    if (error) throw new Error(`Resend send failed: ${error.message}`);
  }
}
