import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderSection } from "@/components/section-registry";
import type { SectionModel } from "@/builder/page-model";

describe("renderSection", () => {
  it("renders a hero with name and tagline", () => {
    const s: SectionModel = { type: "hero", props: { name: "Müller KFZ", tagline: "Schwabing", city: "München" } };
    render(renderSection(s));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Müller KFZ");
    expect(screen.getByText("Schwabing")).toBeInTheDocument();
  });

  it("renders all services", () => {
    const s: SectionModel = {
      type: "services",
      props: {
        heading: "Leistungen",
        services: [
          { name: "Inspektion", description: "Nach Vorgabe." },
          { name: "Reifenwechsel", description: "Sommer/Winter." },
        ],
      },
    };
    render(renderSection(s));
    expect(screen.getByText("Inspektion")).toBeInTheDocument();
    expect(screen.getByText("Reifenwechsel")).toBeInTheDocument();
  });

  it("renders a tel: link in contact", () => {
    const s: SectionModel = {
      type: "contact",
      props: { name: "Müller KFZ", phone: "+49 89 1234567", address: "Leopoldstr. 1" },
    };
    render(renderSection(s));
    expect(screen.getByRole("link", { name: /\+49 89 1234567/ })).toHaveAttribute("href", "tel:+49891234567");
  });
});
