import type { ServicesProps } from "@/builder/page-model";

export function Services({ heading, services }: ServicesProps) {
  return (
    <section style={{ background: "var(--bg)", color: "var(--fg)", padding: "4rem 1.5rem" }}>
      <h2 style={{ fontFamily: "var(--font-display)" }}>{heading}</h2>
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "1rem" }}>
        {services.map((s) => (
          <li key={s.name} style={{ borderLeft: "3px solid var(--accent)", paddingLeft: "1rem" }}>
            <strong style={{ fontFamily: "var(--font-body)" }}>{s.name}</strong>
            <p style={{ fontFamily: "var(--font-body)", color: "var(--muted)" }}>{s.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
