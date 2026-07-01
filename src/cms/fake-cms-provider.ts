import type { BusinessContent } from "@/domain/business";
import type { CmsProvider } from "@/cms/cms-provider";

export class FakeCmsProvider implements CmsProvider {
  public calls = 0;
  public lastInstruction: string | undefined;
  constructor(private readonly queue: unknown[]) {}
  async interpretChange(_current: BusinessContent, instruction: string): Promise<unknown> {
    this.lastInstruction = instruction;
    const next = this.queue[this.calls] ?? this.queue[this.queue.length - 1];
    this.calls += 1;
    return next;
  }
}
