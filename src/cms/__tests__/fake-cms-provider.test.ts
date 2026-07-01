import { describe, it, expect } from "vitest";
import { FakeCmsProvider } from "@/cms/fake-cms-provider";
import type { BusinessContent } from "@/domain/business";

const content: BusinessContent = {
  name: "Müller KFZ",
  trade: "KFZ-Werkstatt",
  city: "München",
  tagline: "t",
  about: "a",
  services: [{ name: "Inspektion", description: "d" }],
  phone: "+49 89 1",
  address: "Leopoldstr. 1",
};

describe("FakeCmsProvider", () => {
  it("returns the injected patch and records the instruction", async () => {
    const provider = new FakeCmsProvider([{ phone: "+49 89 2" }]);
    const patch = await provider.interpretChange(content, "Telefonnummer aendern");
    expect(patch).toEqual({ phone: "+49 89 2" });
    expect(provider.lastInstruction).toBe("Telefonnummer aendern");
  });
});
