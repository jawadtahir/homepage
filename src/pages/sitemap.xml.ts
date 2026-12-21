/**
 * /sitemap.xml: every page except the 404 page and the talk page (/jku, kept out of
 * search), by its canonical URL. Pages are found from the files in this folder, so a
 * new page is listed automatically.
 */
import type { APIRoute } from "astro";

const pageFiles = Object.keys(import.meta.glob("./*.astro"));

export const GET: APIRoute = ({ site }) => {
  const paths = pageFiles
    .map((file) => file.replace(/^\.\//, "").replace(/\.astro$/, ""))
    .filter((name) => name !== "404" && name !== "jku")
    .map((name) => (name === "index" ? "/" : `/${name}/`));
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site)}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
