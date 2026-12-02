/** The career journey: work and study entries grouped into chapters by place. */

export type EntryKind = "work" | "study" | "visit";

export interface Entry {
  kind: EntryKind;
  title: string;
  org: string;
  /** Shown as written, e.g. "2013–17" or "Aug–Nov 2026". */
  when: string;
  /** For ordering only: "YYYY-MM", or "present" for an ongoing entry. */
  end: string;
  note?: string;
  /** One standout, shown as a red-pencil chip (an award, a role, a lab). */
  highlight?: string;
}

export interface Chapter {
  place: string;
  years: string;
  title: string;
  entries: Entry[];
}

/** "present" sorts after every date; "YYYY-MM" strings sort correctly as text. */
const sortKey = (end: string) => (end === "present" ? "9999-99" : end);
const newer = (a: string, b: string) => sortKey(b).localeCompare(sortKey(a));
const newestEnd = (chapter: Chapter) => chapter.entries.map((e) => e.end).sort(newer)[0] ?? "";

/**
 * The chapters newest first, and the entries in each chapter newest first, by `end`.
 * Ties keep their YAML order (Array.prototype.sort is stable). The input is not changed.
 */
export function newestFirst(chapters: Chapter[]): Chapter[] {
  return chapters
    .map((chapter) => ({ ...chapter, entries: [...chapter.entries].sort((a, b) => newer(a.end, b.end)) }))
    .sort((a, b) => newer(newestEnd(a), newestEnd(b)));
}
