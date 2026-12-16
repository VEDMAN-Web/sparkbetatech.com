# sparkbetatech.com: build plan

One Next.js app serves two sides from one MongoDB database.

| Side | Address | Who |
|---|---|---|
| Public website | sparkbetatech.com | visitors, search engines |
| Admin panel and CMS | admin.sparkbetatech.com, all under `/admin` | SparkBeta staff |

## Rules we hold ourselves to

1. Every word, picture, section, button, menu item and SEO line on the public site comes from the database and can be changed in the admin.
2. Public pages are stored as ready HTML. The database is read once after a change, never on each visit.
3. No admin code, editor library or private data reaches a public page.
4. Smallest code that does the job. No feature that nobody asked for.
5. Public site budget, phone, slow 4G: LCP under 2.5 s, CLS under 0.05, INP under 200 ms, under 130 KB of JavaScript and under 400 KB in total before the first scroll.
6. Never on the site: Vahaka, Upwork, Reyu Jewels, prices, delivery times, invented facts.
7. Text people read is plain English. Descriptions are justified without wide gaps.

## Where things are

```
src/cms/fields.ts      kinds of field an editor can change, and the six colours
src/cms/sections.ts    every section type and its fields. The admin form and the site both read this
src/cms/types.ts       shape of every document in the database
src/lib/db.ts          database connection
src/lib/refresh.ts     refreshSite(): call after each public change
src/app/(site)/        public website            (site developer)
src/components/site/   one component per section (site developer)
src/app/admin/         admin panel               (admin developer)
src/app/api/admin/     admin API                 (admin developer)
src/components/admin/  admin parts               (admin developer)
src/lib/admin/         login, uploads, marketing numbers (admin developer)
src/proxy.ts           keeps the two addresses apart (site developer)
seed/, scripts/        first content and tools   (site developer)
```

Each developer edits only their own folders. A change to `src/cms` is agreed first.

## Database

| Collection | Holds | Admin screen |
|---|---|---|
| pages | every page with its ordered `sections` and `seo` | Pages |
| posts | blog articles | Blog |
| services, projects, testimonials, technologies, authors | shared lists used by many sections, sorted by `order` | Content |
| settings (`_id: "site"`) | contact, menu, footer, social, tracking, defaults | Settings |
| redirects | old address to new address, or 410 for gone | SEO |
| leads | enquiries from the forms | Enquiries |
| media | uploaded pictures | Media |
| users, sessions | admin logins | Team |
| revisions | last 30 versions of each page, post and setting | History buttons |

Section order is simply the order of `page.sections`. Moving a section up or down, hiding, copying, adding and removing are changes to that one list.

## Build steps and how each is checked

| # | Step | Check |
|---|---|---|
| 1 | Shared base: types, sections, database, first content | seed runs twice without duplicates, type check passes |
| 2 | Public pages from the approved design | side by side with the design on 390, 768, 1100 and 1440 wide |
| 3 | Admin and CMS | log in, reorder two sections, see the public page change |
| 4 | SEO layer: titles, sitemap, structured data, redirects, share pictures | every URL in the sitemap returns 200, has one H1, one canonical and a unique title |
| 5 | Make it light: images, fonts, scripts, animation only while visible | Lighthouse on phone 95 or more for speed and 100 for SEO |
| 6 | Deploy to the existing droplet, backups, HTTPS | health check, restart test, restore test |
| 7 | Admin live on its address with Marketing inside it | old numbers and new numbers match |
| 8 | Domain, Cloudflare, Search Console | old addresses redirect, email still works, sitemap accepted |

## Hosting

The existing 8 GB Bangalore droplet, so the monthly cost does not change. nginx in front, the app under pm2, MongoDB on the same machine listening only to itself, nightly backup kept 14 days, uploads outside the code folder. Cloudflare in front of the public site for cache and protection.
