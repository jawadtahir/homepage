/** Where a link opens: other sites in a new tab, in-page and same-site links in place. */

export interface LinkAttrs {
  target?: "_blank";
  rel?: "noopener";
}

/** `{ target: "_blank", rel: "noopener" }` for an http(s) URL, `{}` for `#…`, `/…` and `mailto:` links. */
export function linkAttrs(href: string): LinkAttrs {
  return /^https?:\/\//.test(href) ? { target: "_blank", rel: "noopener" } : {};
}
