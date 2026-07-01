import type { BusinessInput } from "@/domain/business";
import { SECTION_TYPES } from "@/domain/design-spec";

export function buildDesignPrompt(input: BusinessInput, opts: { feedback?: string[] } = {}): string {
  const { content } = input;
  const lines = [
    "Du bist Art-Director fuer eine Webagentur. Entwirf ein einzigartiges Design-System",
    `fuer dieses Unternehmen in ${content.city}.`,
    "",
    `Name: ${content.name}`,
    `Branche: ${content.trade}`,
    `Slogan: ${content.tagline}`,
    `Ueber: ${content.about}`,
    `Leistungen: ${content.services.map((s) => s.name).join(", ")}`,
    "",
    "Antworte AUSSCHLIESSLICH mit einem JSON-Objekt, keine Erklaerung, mit den Feldern:",
    '- palette: { bg, fg, primary, accent, muted } (jeweils Hex-Farben wie "#0b0b0b")',
    "- typography: { displayFont, bodyFont } (echte Google-Font-Namen)",
    `- sections: geordnete Teilmenge von ${JSON.stringify([...SECTION_TYPES])}`,
    "- tone: ein Wort, das die Designsprache beschreibt",
    "",
    "Die Farben muessen zur Branche passen und einen klaren Kontrast haben.",
  ];
  if (opts.feedback && opts.feedback.length > 0) {
    lines.push("", "Vorherige Probleme, die in diesem Entwurf behoben werden muessen:");
    for (const f of opts.feedback) lines.push(`- ${f}`);
  }
  return lines.join("\n");
}
