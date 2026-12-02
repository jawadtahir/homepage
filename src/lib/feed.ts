/**
 * The newest posts of the blog, read from its RSS feed when the site is built.
 *
 * BLOG_FEED_URL selects the feed (default: the live blog at blog.jawadtahir.de; tests use a file).
 * If the feed cannot be read, no posts are listed (the section keeps its intro): the homepage
 * must never fail to build because the blog is down.
 *
 * Each post's banner (`media:content`) is fetched at build time, made into a small WebP and
 * inlined as a data: URL, so the page makes no request to the blog and its Content-Security-Policy
 * (img-src 'self' data:) stays as it is. A banner that cannot be read is left out.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export interface Post {
  title: string;
  url: string;
  date: Date;
  /** The post's subtitle, from the feed's description. */
  excerpt: string;
  /** The banner's URL, as the feed gives it (resolved against the feed's URL). */
  bannerUrl?: string;
}

/** A post ready for its card: its banner, if any, as a data: URL with its size. */
export interface PostCard extends Post {
  banner?: { src: string; width: number; height: number };
}

/** How wide a banner is drawn: a card at 2x pixel density. */
const BANNER_WIDTH = 640;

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

/** The URL of an item's `<media:content medium="image">`, resolved against the feed's URL. */
function mediaUrl(item: string, feedUrl: string): string | undefined {
  const match = item.match(/<media:content\b[^>]*\burl="([^"]+)"/);
  if (!match) return undefined;
  try {
    return new URL(decode(match[1]), feedUrl).href;
  } catch {
    return undefined;
  }
}

export function parseFeed(xml: string, feedUrl = DEFAULT_FEED): Post[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map(([, item]) => ({
      title: field(item, "title"),
      url: field(item, "link"),
      date: new Date(field(item, "pubDate")),
      excerpt: field(item, "description"),
      bannerUrl: mediaUrl(item, feedUrl),
    }))
    .filter((post) => post.title && post.url.startsWith("https://") && !Number.isNaN(post.date.getTime()))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

/**
 * Reads a URL: https always; file:// only for a feed that is itself a file (the tests), so the
 * live feed can never make the build read a local file.
 */
async function read(url: string, feedIsFile: boolean): Promise<Buffer> {
  if (url.startsWith("file://") && feedIsFile) return readFile(fileURLToPath(url));
  if (!url.startsWith("https://")) throw new Error(`not fetching ${url}`);
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** A banner as a small WebP data: URL, or undefined if it cannot be read or decoded. */
async function bannerFor(post: Post, feedIsFile: boolean): Promise<PostCard["banner"]> {
  if (!post.bannerUrl) return undefined;
  try {
    // density: render SVG banners sharply before scaling them down.
    const { data, info } = await sharp(await read(post.bannerUrl, feedIsFile), { density: 150 })
      .resize({ width: BANNER_WIDTH, withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer({ resolveWithObject: true });
    return { src: `data:image/webp;base64,${data.toString("base64")}`, width: info.width, height: info.height };
  } catch (error) {
    console.warn(`Banner ${post.bannerUrl} unavailable; leaving it out:`, error);
    return undefined;
  }
}

export async function latestPosts(count = 3): Promise<PostCard[]> {
  const source = process.env.BLOG_FEED_URL || DEFAULT_FEED;
  const feedIsFile = source.startsWith("file://");
  let posts: Post[];
  try {
    posts = parseFeed((await read(source, feedIsFile)).toString("utf8"), source).slice(0, count);
  } catch (error) {
    console.warn(`Blog feed ${source} unavailable; leaving out the posts section:`, error);
    return [];
  }
  return Promise.all(posts.map(async (post) => ({ ...post, banner: await bannerFor(post, feedIsFile) })));
}
