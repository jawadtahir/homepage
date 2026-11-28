# jawadtahir.de

Personal homepage of Dr. Jawad Tahir: a static [Astro](https://astro.build)
site served by unprivileged nginx on the self-hosted cluster
([jawadtahir/self-hosting-blog](https://github.com/jawadtahir/self-hosting-blog)).

## Editing content

All text lives in two files; no code changes are needed:

- `src/data/site.yaml`: headline, about, numbers, experience, projects, links,
  and the operator's address for the legal pages
- `src/data/publications.yaml`: publications, newest first

The portrait is `public/portrait.jpg` (square, at least 400×400). Without it the
page shows the initials. Latest blog posts are read from the blog's RSS feed
when the site is built (`BLOG_FEED_URL`, default `https://jawadtahir.de/rss/`);
if the feed is unreachable the section is left out.

The legal notice (`src/pages/impressum.astro`) and privacy policy
(`src/pages/datenschutz.astro`) describe what the site does: no cookies, no
analytics, nothing loaded from other servers. Update the policy and its date
if that ever changes.

## Develop and test

Node 26 (`nvm use`):

```bash
npm ci
npm run dev                       # http://localhost:4321
PW_CHANNEL=chrome npm test        # Playwright suite against a production build
npm run check                     # type check
```

The tests build the site against `tests/fixtures/feed.xml` and check content,
links, WCAG 2.1 AA (axe), layout at 375/768/1280 px (screenshots in
`test-results/`), that nothing is loaded from other sites, and that no inline
script would be blocked by the Content-Security-Policy in `nginx.conf`.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml` on the cluster's
`homepage-deploy` runner: the `test` stage of the `Dockerfile` runs the
Playwright suite, the `production` image is pushed to the in-cluster registry,
its tag is recorded in self-hosting-blog (`k8s/overlays/homepage-staging/images.yaml`)
and staging is updated: https://homepage-staging.jawadtahir.de, reachable from
the admin VPN only. Production (`jawadtahir.de`, with the blog moving to
`blog.jawadtahir.de`) is switched on separately once the site is approved.
