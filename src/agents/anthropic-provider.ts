import Anthropic from "@anthropic-ai/sdk";
import type { BusinessInput } from "@/domain/business";
import type { LlmProvider } from "@/agents/provider";
import { buildDesignPrompt } from "@/agents/prompt";

export class AnthropicProvider implements LlmProvider {
  private readonly client: Anthropic;
  constructor(apiKey = process.env.ANTHROPIC_API_KEY) {
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    this.client = new Anthropic({ apiKey });
  }

  async generateDesignSpec(input: BusinessInput, feedback?: string[]): Promise<unknown> {
    const msg = await this.client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 1024,
      messages: [{ role: "user", content: buildDesignPrompt(input, { feedback }) }],
    });
    const usage = msg.usage;
    // Metered-billing transparency: record token usage for cost tracking.
    console.error(
      `[design-agent] ${input.slug} tokens in=${usage.input_tokens} out=${usage.output_tokens}`,
    );
    const block = msg.content.find((c) => c.type === "text");
    const text = block && block.type === "text" ? block.text : "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return JSON.parse(json);
  }
}
