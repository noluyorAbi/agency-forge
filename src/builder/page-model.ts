import type { DesignSpec, SectionType } from "@/domain/design-spec";
import type { BusinessContent, Service } from "@/domain/business";
import { designSpecToCssVars } from "@/builder/tokens";

export interface HeroProps {
  name: string;
  tagline: string;
  city: string;
}
export interface ServicesProps {
  heading: string;
  services: Service[];
}
export interface ContactProps {
  name: string;
  phone: string;
  email?: string;
  address: string;
}

export type SectionModel =
  | { type: "hero"; props: HeroProps }
  | { type: "services"; props: ServicesProps }
  | { type: "contact"; props: ContactProps };

export interface PageModel {
  slug: string;
  cssVars: Record<string, string>;
  sections: SectionModel[];
}

function sectionFor(type: SectionType, content: BusinessContent): SectionModel {
  switch (type) {
    case "hero":
      return { type: "hero", props: { name: content.name, tagline: content.tagline, city: content.city } };
    case "services":
      return { type: "services", props: { heading: "Leistungen", services: content.services } };
    case "contact":
      return {
        type: "contact",
        props: { name: content.name, phone: content.phone, email: content.email, address: content.address },
      };
  }
}

export function buildPageModel(spec: DesignSpec, content: BusinessContent): PageModel {
  return {
    slug: spec.businessSlug,
    cssVars: designSpecToCssVars(spec),
    sections: spec.sections.map((t) => sectionFor(t, content)),
  };
}
