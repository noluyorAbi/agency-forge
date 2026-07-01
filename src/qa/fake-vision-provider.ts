import type { Screenshot, VisionProvider } from "@/qa/vision-provider";

export class FakeVisionProvider implements VisionProvider {
  public calls = 0;
  constructor(private readonly queue: unknown[]) {}
  async critique(_screenshots: Screenshot[], _context: { slug: string }): Promise<unknown> {
    const next = this.queue[this.calls] ?? this.queue[this.queue.length - 1];
    this.calls += 1;
    return next;
  }
}
