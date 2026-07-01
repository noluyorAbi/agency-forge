import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import type { Screenshot, VisionProvider } from "@/qa/vision-provider";

const CHECKLIST = [
  "Ist der Text auf jedem Viewport lesbar (ausreichender Kontrast, keine Ueberlappungen)?",
  "Wirkt das Layout auf Mobile zusammengedraengt oder abgeschnitten?",
  "Sieht das Design wie eine generische KI-Vorlage aus (violette Farbverlaeufe, Stock-Icons) statt bespoke?",
].join("\n- ");

export class AnthropicVisionProvider implements VisionProvider {
  private readonly client: Anthropic;
  constructor(apiKey = process.env.ANTHROPIC_API_KEY) {
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    this.client = new Anthropic({ apiKey });
  }

  async critique(screenshots: Screenshot[], context: { slug: string }): Promise<unknown> {
    const imageBlocks = screenshots.map((s) => ({
      type: "image" as const,
      source: {
        type: "base64" as const,
        media_type: "image/png" as const,
        data: readFileSync(s.path).toString("base64"),
      },
    }));
    const msg = await this.client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Pruefe diese Website-Screenshots (${screenshots.map((s) => s.viewport).join(", ")}) gegen diese Checkliste:\n- ${CHECKLIST}\n\nAntworte AUSSCHLIESSLICH mit JSON: { "pass": boolean, "issues": [{ "severity": "error"|"warning", "code": string, "message": string }] }`,
            },
            ...imageBlocks,
          ],
        },
      ],
    });
    const usage = msg.usage;
    console.error(`[qa-vision] ${context.slug} tokens in=${usage.input_tokens} out=${usage.output_tokens}`);
    const block = msg.content.find((c) => c.type === "text");
    const text = block && block.type === "text" ? block.text : "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return JSON.parse(json);
  }
}
