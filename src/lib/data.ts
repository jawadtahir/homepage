/** The site's content (src/data/*.yaml), parsed once at build time. */
import { parse } from "yaml";
import type { Chapter } from "./journey";
import publicationsYaml from "../data/publications.yaml?raw";
import siteYaml from "../data/site.yaml?raw";

export interface Site {
  name: string;
  short_name: string;
  portrait_alt: string;
  location: string;
  headline: string;
  headline_emphasis: string;
  lead: string;
  about: string;
  availability: string;
  email_user: string;
  email_domain: string;
  links: Record<"cv" | "match" | "github" | "linkedin" | "scholar" | "blog", string>;
  stats: { value: string; label: string }[];
  experience: { title: string; org: string; when: string; text: string }[];
  projects: { name: string; url: string; text: string; tags: string[] }[];
  operator: { street: string; postal_code: string; city: string; country: string };

  /** The meta and link-preview description. */
  description: string;
  /** The hero: greeting, hook headline (headline_mark is the underlined phrase in it), fact row, one line. */
  intro: { greeting: string; headline: string; headline_mark: string; facts: { value: string; label: string }[]; line: string };
  /** The "In this report" list under the hero. */
  contents: { id: string; title: string }[];
  now: {
    intro: string;
    recent: string;
    case: { name: string; url: string; title: string; notes: { label: string; text: string }[] };
  };
  platform: { title: string; intro: string };
  /** Blog posts shown under the platform; entries without a url (unpublished drafts) are not shown. */
  field_notes: { title: string; topic: string; url?: string }[];
  /** A root without a url is shown without a link. */
  roots: { name: string; venue: string; url?: string; text: string }[];
  chapters: Chapter[];
  teaching: { title: string; org: string; when: string }[];
  toolbox: { group: string; items: string[] }[];
  contact_line: string;
}

export interface Publication {
  title: string;
  venue: string;
  year: number;
  url: string;
  /** Shown in full in the research section; the others are folded away. */
  featured?: boolean;
}

export const site = parse(siteYaml) as Site;
export const publications = parse(publicationsYaml) as Publication[];
