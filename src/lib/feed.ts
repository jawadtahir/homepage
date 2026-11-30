/**
 * The newest posts of the blog, read from its RSS feed when the site is built.
 *
 * BLOG_FEED_URL selects the feed (default: the live blog at blog.jawadtahir.de; tests use a file).
 * If the feed cannot be read, no posts are listed (the section keeps its intro): the homepage
 * must never fail to build because the blog is down.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export interface Post {
  title: string;
  url: string;
  date: Date;
}

const DEFAULT_FEED = "https://blog.jawadtahir.de/rss/";

function decode(text: string): string {
  return text
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&")
    .trim();
}

function field(item: string, name: string): string {
  const match = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return match ? decode(match[1].trim()) : "";
}

export function parseFeed(xml: string): Post[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map(([, item]) => ({ title: field(item, "title"), url: field(item, "link"), date: new Date(field(item, "pubDate")) }))
    .filter((post) => post.title && post.url.startsWith("https://") && !Number.isNaN(post.date.getTime()))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

export async function latestPosts(count = 3): Promise<Post[]> {
  const source = process.env.BLOG_FEED_URL || DEFAULT_FEED;
  try {
    const xml = source.startsWith("file://")
      ? await readFile(fileURLToPath(source), "utf8")
      : await (await fetch(source, { signal: AbortSignal.timeout(10_000) })).text();
    return parseFeed(xml).slice(0, count);
  } catch (error) {
    console.warn(`Blog feed ${source} unavailable; leaving out the posts section:`, error);
    return [];
  }
}
