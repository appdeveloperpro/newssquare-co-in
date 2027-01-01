# News Square

News Square is a Next.js newsroom site with a private dashboard. The app owns
its content and dashboard data in a MySQL database managed through Prisma. It
does not query WordPress tables at runtime.

## Local setup

1. Start MySQL in XAMPP and create a new, empty database such as
   `newssquare_app`. Keep the existing WordPress database as a separate source
   for the one-time content import.
2. Copy `.env.example` to `.env`. Set `DATABASE_URL` to the new app database,
   `LEGACY_DATABASE_URL` to the database containing the imported WordPress SQL
   dump, and choose private dashboard secrets. The importer loads `.env.local`
   before `.env` when both exist; process environment variables take precedence.
   Use a bootstrap password of at least 12 characters and a session secret of
   at least 32 characters.
3. Run `npm install`, then `npm run db:deploy` to create the app-owned schema.
4. If migrating existing content, import `newssquareco_wp527.sql` into a
   separate staging database, confirm `LEGACY_DATABASE_URL` points to it, and
   run `npm run db:import-wordpress`. The importer copies posts, categories,
   tags, featured images, and the existing banner slides. Scheduled WordPress
   posts are imported as drafts because this app does not run a publishing
   scheduler. If the source database also contains all three `ns_admin_*`
   tables from an existing News Square install, the importer also copies
   dashboard accounts, activity, and notifications. It refuses to run when the
   new database already contains app data.
5. Run `npm run dev`, then open <http://localhost:3000>. On the first visit to
   `/admin`, create the first Super Admin with the configured bootstrap key.

## Deployment

Create a new empty MySQL database and user in Hostinger, then set
`DATABASE_URL`, `DASHBOARD_PASSWORD`, and `DASHBOARD_SESSION_SECRET` in the
deployment environment. Set `APP_ORIGIN` to the app's public origin (for
example, `https://your-hostinger-preview.hostingersite.com`) so same-origin
checks continue to work behind Hostinger's reverse proxy. Update it if the
public app domain changes. The build command generates Prisma Client and applies
checked-in Prisma migrations before building Next.js, so `DATABASE_URL` must
reach the Hostinger database during builds. Do not set `LEGACY_DATABASE_URL`
on the live site unless you are intentionally performing the one-time import.
Set `GOOGLE_SITE_VERIFICATION` to the token from Google Search Console when
verifying the production domain. The app publishes `/robots.txt`, `/sitemap.xml`,
and branded icon/manifest files automatically. Keep `APP_ORIGIN` pointed at the
exact public app hostname so canonical URLs, sitemaps, and social previews never
reference localhost or an old domain.
Article previews use each post's existing public featured-image URL, with a
branded fallback when a post has no image. When moving away from WordPress,
keep those image URLs publicly reachable or migrate the media and update the
stored URLs before switching the domain.

To migrate the existing news, restore the WordPress SQL dump into a separate
staging database accessible from the machine running the importer, set
`LEGACY_DATABASE_URL` to that staging database and `DATABASE_URL` to the
empty Hostinger database, then run `npm run db:import-wordpress` once. When
running locally, `127.0.0.1` refers to your computer, not Hostinger; use a
remote MySQL hostname or run the importer on Hostinger for an internal
`127.0.0.1` database URL. If
preserving existing dashboard accounts is required, the source must also
contain `ns_admin_accounts`, `ns_admin_activity`, and
`ns_admin_notifications`; the WordPress dump alone does not include them.
Otherwise, create the first dashboard administrator through `/admin` after
deploy. WordPress users, plugin tables, comments, and backups are not imported.

## Features

- Public news listings, article pages, category/tag filters, and banner slides.
- Public articles use root-level permalinks (`/<post-slug>`); duplicate or
  reserved slugs receive a numeric suffix. Previous `/news/<source>/<id>`
  article URLs permanently redirect to the root-level permalink.
- Per-article canonical, Open Graph, Twitter Card, and NewsArticle metadata;
  sitemap, robots rules, and branded web/app icons.
- Facebook, WhatsApp, X, and LinkedIn share links on each article. Instagram
  has no general web share URL, so the article offers the native device share
  menu and a copy-link action instead.
- Admin tools for creating, editing, publishing, trashing, restoring, and
  permanently deleting trashed articles, including featured-image URLs, plus
  dashboard accounts, activity, and notifications.
- Signed HTTP-only admin sessions expire after eight hours. Access changes and
  password changes revoke active sessions. Dashboard activity and notifications
  are retained for 90 days.

Run `npm run test:import` to test WordPress date and status conversion.
