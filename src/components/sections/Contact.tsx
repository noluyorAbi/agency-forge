import type { ContactProps } from "@/builder/page-model";

export function Contact({ name, phone, email, address }: ContactProps) {
  const telHref = `tel:${phone.replace(/[^+\d]/g, "")}`;
  return (
    <section style={{ background: "var(--bg)", color: "var(--fg)", padding: "4rem 1.5rem" }}>
      <h2 style={{ fontFamily: "var(--font-display)" }}>Kontakt</h2>
      <p style={{ fontFamily: "var(--font-body)" }}>{name}</p>
      <p>
        <a href={telHref} style={{ color: "var(--primary)" }}>{phone}</a>
      </p>
      {email ? (
        <p>
          <a href={`mailto:${email}`} style={{ color: "var(--primary)" }}>{email}</a>
        </p>
      ) : null}
      <address style={{ fontStyle: "normal", color: "var(--muted)" }}>{address}</address>
    </section>
  );
}
