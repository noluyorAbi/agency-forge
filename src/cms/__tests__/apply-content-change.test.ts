import { describe, it, expect } from "vitest";
import { applyContentChange } from "@/cms/apply-content-change";
import { FakeCmsProvider } from "@/cms/fake-cms-provider";
import type { BusinessContent } from "@/domain/business";
import type { DesignSpec } from "@/domain/design-spec";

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
const spec: DesignSpec = {
  businessSlug: "mueller-kfz",
  palette: { bg: "#0b0b0b", fg: "#f5f5f5", primary: "#e2b714", accent: "#c0392b", muted: "#aaaaaa" },
  typography: { displayFont: "Inter", bodyFont: "Inter" },
  sections: ["hero", "contact"],
  tone: "industrial",
};
const NOW = "2026-07-01T10:00:00.000Z";

describe("applyContentChange", () => {
  it("applies a validated patch, updates content, and rebuilds the model", async () => {
    const provider = new FakeCmsProvider([{ phone: "+49 89 999" }]);
    const {
      content: updated,
      model,
      change,
    } = await applyContentChange({
      id: "c1",
      slug: "mueller-kfz",
      currentContent: content,
      spec,
      instruction: "Telefonnummer auf +49 89 999 aendern",
      provider,
      now: NOW,
    });
    expect(updated.phone).toBe("+49 89 999");
    expect(updated.name).toBe("Müller KFZ");
    const contactSection = model.sections.find((s) => s.type === "contact");
    expect(contactSection?.type === "contact" && contactSection.props.phone).toBe("+49 89 999");
    expect(change.diff).toEqual([{ field: "phone", before: "+49 89 1", after: "+49 89 999" }]);
  });

  it("retries when the provider returns an invalid patch", async () => {
    const provider = new FakeCmsProvider([{ phone: "" }, { phone: "+49 89 999" }]);
    const { content: updated } = await applyContentChange({
      id: "c1",
      slug: "mueller-kfz",
      currentContent: content,
      spec,
      instruction: "x",
      provider,
      now: NOW,
    });
    expect(updated.phone).toBe("+49 89 999");
    expect(provider.calls).toBe(2);
  });

  it("throws after exhausting retries on a persistently invalid patch", async () => {
    const provider = new FakeCmsProvider([{ notAField: "x" }]);
    await expect(
      applyContentChange({
        id: "c1",
        slug: "mueller-kfz",
        currentContent: content,
        spec,
        instruction: "x",
        provider,
        now: NOW,
        maxRetries: 1,
      }),
    ).rejects.toThrow(/patch/i);
  });

  it("leaves currentContent untouched when a change is rejected", async () => {
    const provider = new FakeCmsProvider([{ notAField: "x" }]);
    await applyContentChange({
      id: "c1",
      slug: "mueller-kfz",
      currentContent: content,
      spec,
      instruction: "x",
      provider,
      now: NOW,
      maxRetries: 1,
    }).catch(() => {});
    expect(content.phone).toBe("+49 89 1");
  });
});
