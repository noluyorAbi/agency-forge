import type { JSX } from "react";
import type { SectionModel } from "@/builder/page-model";
import { Hero } from "@/components/sections/Hero";
import { Services } from "@/components/sections/Services";
import { Contact } from "@/components/sections/Contact";

export function renderSection(section: SectionModel): JSX.Element {
  switch (section.type) {
    case "hero":
      return <Hero key="hero" {...section.props} />;
    case "services":
      return <Services key="services" {...section.props} />;
    case "contact":
      return <Contact key="contact" {...section.props} />;
  }
}
