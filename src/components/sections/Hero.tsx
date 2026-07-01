import type { HeroProps } from "@/builder/page-model";

export function Hero({ name, tagline, city }: HeroProps) {
  return (
    <section style={{ background: "var(--bg)", color: "var(--fg)", padding: "6rem 1.5rem" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "3rem", margin: 0 }}>{name}</h1>
      <p style={{ fontFamily: "var(--font-body)", color: "var(--primary)" }}>{tagline}</p>
      <p style={{ fontFamily: "var(--font-body)", color: "var(--muted)" }}>{city}</p>
    </section>
  );
}
