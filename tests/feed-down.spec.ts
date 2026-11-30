// The blog feed is read at build time. When it cannot be read, the homepage still builds and
// keeps its Writing section (the header links to it), with the intro and the blog link.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "yaml";

test("the writing section stays when the blog feed is down", () => {
  const outDir = test.info().outputPath("dist");
  try {
    execFileSync("node_modules/.bin/astro", ["build", "--outDir", outDir], {
      env: { ...process.env, BLOG_FEED_URL: "file:///nonexistent/feed.xml" },
      stdio: "pipe",
    });
    const html = readFileSync(`${outDir}/index.html`, "utf8");
    const { writing_intro: intro } = parse(readFileSync("src/data/site.yaml", "utf8")) as { writing_intro: string };
    // Booleans, so a failure names what is missing instead of printing the whole page.
    expect(html.includes('id="writing"'), "the writing section").toBe(true);
    expect(html.includes(intro), "the writing intro").toBe(true);
    expect(html.includes("All posts on the blog"), "the blog link").toBe(true);
    expect(html.includes('data-testid="post"'), "no posts").toBe(false);
    expect(html.includes("Latest from the blog"), "no promise of latest posts").toBe(false);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
