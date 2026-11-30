/** The site's content (src/data/*.yaml), parsed once at build time. */
import { parse } from "yaml";
import type { Chapter } from "./journey";
import publicationsYaml from "../data/publications.yaml?raw";
import siteYaml from "../data/site.yaml?raw";

/** One salient feature: a short label and a sentence. */
export interface Feature {
  label: string;
  text: string;
}

export interface Site {
  name: string;
  short_name: string;
  portrait_alt: string;
  portrait_caption: string;
  location: string;
  availability: string;
  email_user: string;
  email_domain: string;
  links: Record<"cv" | "match" | "github" | "linkedin" | "scholar" | "blog", string>;
  operator: { street: string; postal_code: string; city: string; country: string };

  /** The meta and link-preview description. */
  description: string;
  /** The hero: greeting, headline (headline_mark is the underlined phrase in it) and fact row. */
  intro: { greeting: string; headline: string; headline_mark: string; facts: { value: string; label: string }[] };
  /** §1: what Jawad builds, the Daisytuner work, and AIRel as a live system. */
  now: {
    title: string;
    intro: string;
    daisytuner: string;
    airel: { name: string; url: string; tagline: string; features: Feature[] };
  };
  /** §2: the platform Jawad builds and runs (the target design, without sizes). */
  platform: { title: string; intro: string; features: Feature[] };
  /** Blog posts shown under the platform; entries without a url (unpublished drafts) are not shown. */
  field_notes: { title: string; topic: string; url?: string }[];
  /** §4: the PhD research and its tools; a tool without a url is shown without a link. */
  research: { intro: string; tools: { name: string; venue: string; url?: string; text: string }[] };
  chapters: Chapter[];
  teaching: { title: string; org: string; when?: string }[];
  toolbox: { group: string; items: string[] }[];
  /** The sentence above the newest blog posts. */
  writing_intro: string;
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
