/** The site's content (src/data/*.yaml), parsed once at build time. */
import { parse } from "yaml";
import type { Chapter } from "./journey";
import publicationsYaml from "../data/publications.yaml?raw";
import siteYaml from "../data/site.yaml?raw";

/** The layers of the stack, top (the product) to bottom (the hardware). */
export type LayerId = "product" | "ai" | "data" | "platform" | "network" | "hardware";

export type StoryKind = "built" | "researched";

/** One visual story: an intro, a figure, and beats, each beat one change in the figure. */
export interface Story {
  kind: StoryKind;
  title: string;
  intro: string;
  beats: string[];
  /** Researched stories: where it was published or done, e.g. "VLDB '25". */
  venue?: string;
  link?: { label: string; url: string };
}

/** One layer of the stack and its stories (one or two). */
export interface Layer {
  id: LayerId;
  name: string;
  /** The layer's label in the hero stack, e.g. "AIRel, shipped". */
  short: string;
  /** The hero ticker's line while this layer is lit. */
  ticker: string;
  stories: Story[];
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
  /** `return_step` is the hero ticker's line on the request's way back up. */
  intro: { greeting: string; headline: string; headline_mark: string; return_step: string; facts: { value: string; label: string }[] };
  /** The stack, top to bottom. */
  stack: Layer[];
  /** The journey's route, oldest first, for its flight map (see `route` in site.yaml). */
  route: {
    city: string;
    year: string;
    kind: "home" | "visit" | "now";
    /** [latitude, longitude]. */
    at: [number, number];
    /** Where the city (and its year, on the line below) sits by the dot on wide screens. */
    label: "above" | "below" | "left" | "right";
    /** The label on phones, if any: the name, its years, and whether it sits above or below. */
    phone?: [string, string, "above" | "below"];
  }[];
  chapters: Chapter[];
  contact_line: string;
}

export interface Publication {
  title: string;
  venue: string;
  year: number;
  url: string;
  /** Shown in full under Publications; the others are folded away. */
  featured?: boolean;
  /** A featured paper's card: one line on what the paper shows. */
  summary?: string;
  /** A featured paper's card: the stack story that tells this work, as `${layer}-${n}` (n from 1). */
  story?: string;
  /** A featured paper's card: its cover, src/assets/papers/<cover>.png (scripts/make-paper-cover.mjs). */
  cover?: string;
}

export const site = parse(siteYaml) as Site;
export const publications = parse(publicationsYaml) as Publication[];
