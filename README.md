# News Square

The site reads published posts, categories, and tags from the local WordPress
database imported from `newssquareco_wp527.sql`. It reads the `wp_` and `wpos_`
content tables and does not query WordPress user tables.

## Run with XAMPP

1. Start MySQL in the XAMPP Control Panel.
2. The SQL dump is imported into the `newssquareco_wp527` database. If setting
   up another machine, create that database in phpMyAdmin and import
   `newssquareco_wp527.sql`.
3. Configure the database and private dashboard bootstrap key in `.env.local` by
   copying `.env.example`. The database defaults to XAMPP (`127.0.0.1:3306`,
   user `root`, empty password). Set a private bootstrap key of at least 12
   characters and a random session secret of at least 32 characters.
4. Run `npm install`, then `npm run dev`, and open <http://localhost:3000>.
5. Apply `database/migrations/001_dashboard_accounts.sql` to the configured
   database. On the first visit to `/admin`, use the bootstrap key to create
   the first Super Admin account. The setup endpoint is disabled as soon as an
   account exists.

The `/news` page lists the published articles with category and tag filters.
Each article is available at its own `/news/{source}/{id}` URL.

The private content dashboard is at `/admin`. Dashboard accounts are separate
from WordPress users; sign in with the email and password created during setup.
Super Admin and Admin have identical full access, including creating accounts
and assigning roles. Users change their own passwords from the Security page.
The dashboard supports article search, status filters, creating and editing
posts in either WordPress content source, category assignment and creation,
comma-separated tags, publishing status, moving posts to trash, and restoring
trashed posts as drafts. Signed HTTP-only sessions expire after eight hours
and are revoked when an account is disabled or its password/access changes.
Dashboard activity and live notifications are kept for 90 days.
