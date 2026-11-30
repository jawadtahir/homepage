/** Where a link opens: other sites in a new tab, in-page and same-site links in place. */

export interface LinkAttrs {
  target?: "_blank";
  rel?: "noopener";
  /** Points at the hidden "opens in a new tab" text in Base.astro, for screen readers. */
  "aria-describedby"?: "new-tab";
}

/** New-tab attributes for an http(s) URL; `{}` for `#…`, `/…` and `mailto:` links. */
export function linkAttrs(href: string): LinkAttrs {
  return /^https?:\/\//.test(href) ? { target: "_blank", rel: "noopener", "aria-describedby": "new-tab" } : {};
}
