const TRANSLITERATIONS: Record<string, string> = {
  ä: "ae", ö: "oe", ü: "ue", ß: "ss",
  Ä: "ae", Ö: "oe", Ü: "ue",
};

export function slugify(name: string): string {
  const germanTransliterated = name
    .split("")
    .map((ch) => TRANSLITERATIONS[ch] ?? ch)
    .join("");
  // Strip remaining diacritics (é -> e, à -> a, ...) that aren't German-specific.
  const withoutDiacritics = germanTransliterated.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return withoutDiacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
