import Anthropic from "@anthropic-ai/sdk";
import type { BusinessContent } from "@/domain/business";
import type { CmsProvider } from "@/cms/cms-provider";

export class AnthropicCmsProvider implements CmsProvider {
  private readonly client: Anthropic;
  constructor(apiKey = process.env.ANTHROPIC_API_KEY) {
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    this.client = new Anthropic({ apiKey });
  }

  async interpretChange(current: BusinessContent, instruction: string): Promise<unknown> {
    const prompt = [
      "Du bist der CMS-Assistent fuer eine Business-Website. Der Inhaber beschreibt eine Aenderung in einfachem Deutsch.",
      "",
      `Aktueller Inhalt: ${JSON.stringify(current)}`,
      `Gewuenschte Aenderung: ${instruction}`,
      "",
      "Antworte AUSSCHLIESSLICH mit einem JSON-Objekt, das NUR die Felder enthaelt, die sich aendern",
      "(name, trade, city, tagline, about, services, phone, email, address). Lass alle unveraenderten Felder weg.",
    ].join("\n");

    const msg = await this.client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });
    const usage = msg.usage;
    console.error(`[cms-agent] tokens in=${usage.input_tokens} out=${usage.output_tokens}`);
    const block = msg.content.find((c) => c.type === "text");
    const text = block && block.type === "text" ? block.text : "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return JSON.parse(json);
  }
}
