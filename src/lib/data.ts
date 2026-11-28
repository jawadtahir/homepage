/** The site's content (src/data/*.yaml), parsed once at build time. */
import { parse } from "yaml";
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
}

export interface Publication {
  title: string;
  venue: string;
  year: number;
  url: string;
}

export const site = parse(siteYaml) as Site;
export const publications = parse(publicationsYaml) as Publication[];
