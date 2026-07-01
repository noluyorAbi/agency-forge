import type { BusinessInput } from "@/domain/business";
import type { LlmProvider } from "@/agents/provider";

export class FakeProvider implements LlmProvider {
  public calls = 0;
  public lastFeedback: string[] | undefined;
  constructor(private readonly queue: unknown[]) {}
  async generateDesignSpec(_input: BusinessInput, feedback?: string[]): Promise<unknown> {
    this.lastFeedback = feedback;
    const next = this.queue[this.calls] ?? this.queue[this.queue.length - 1];
    this.calls += 1;
    return next;
  }
}
