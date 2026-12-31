import Link from "next/link";
import { connection } from "next/server";
import { getAdminPosts, getDashboardStats } from "../../lib/admin-data";

export const instant = false;

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export default async function DashboardHome() {
  await connection();
  const [stats, { posts }] = await Promise.all([
    getDashboardStats(),
    getAdminPosts({ pageSize: 8 }),
  ]);
  const now = new Date();
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(now);
  const cards = [
    { label: "Published articles", value: stats.published, icon: "↗", tone: "blue" },
    { label: "Drafts in progress", value: stats.drafts, icon: "◷", tone: "amber" },
    { label: "Categories", value: stats.categories, icon: "▦", tone: "violet" },
    { label: "Story tags", value: stats.tags, icon: "#", tone: "green" },
  ];

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">{today.toUpperCase()}</p>
          <h1>{greeting}, News Square <span>✦</span></h1>
          <p>Here’s what’s happening across your newsroom today.</p>
        </div>
        <Link className="admin-primary-button" href="/admin/posts/new">
          <span aria-hidden="true">＋</span> Create article
        </Link>
      </div>

      <section className="admin-stat-grid" aria-label="Content overview">
        {cards.map((card) => (
          <article className="admin-stat-card" key={card.label}>
            <div className={`admin-stat-icon ${card.tone}`}>{card.icon}</div>
            <p>{card.label}</p>
            <strong>{card.value.toLocaleString("en-IN")}</strong>
            <span className="admin-stat-footnote">Across both content sources</span>
          </article>
        ))}
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="admin-eyebrow">CONTENT</p>
            <h2>Recent articles</h2>
          </div>
          <Link className="admin-text-link" href="/admin/posts">
            View all articles <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Category</th>
                <th>Status</th>
                <th>Last updated</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {posts.map((post) => (
                <tr key={`${post.source}-${post.id}`}>
                  <td>
                    <Link
                      className="admin-table-title"
                      href={`/admin/posts/${post.source}/${post.id}`}
                    >
                      {post.title || "Untitled article"}
                    </Link>
                    <span className="admin-table-subtitle">
                      {post.source.toUpperCase()} · #{post.id}
                    </span>
                  </td>
                  <td>{post.categories || "—"}</td>
                  <td>
                    <span className={`admin-status status-${post.status}`}>
                      <span /> {post.status}
                    </span>
                  </td>
                  <td>{dateLabel(post.publishedAt)}</td>
                  <td>
                    <Link
                      className="admin-row-action"
                      href={`/admin/posts/${post.source}/${post.id}`}
                      aria-label={`Edit ${post.title}`}
                    >
                      ↗
                    </Link>
                  </td>
                </tr>
              ))}
              {posts.length === 0 && (
                <tr>
                  <td className="admin-table-empty" colSpan={5}>
                    No articles yet. Create your first story to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-callout">
        <div className="admin-callout-icon">✦</div>
        <div>
          <strong>Your content, all in one place</strong>
          <p>
            News, categories, and tags are managed in this app’s own database.
            The original content collections remain available for organization.
          </p>
        </div>
        <Link href="/admin/posts">Explore content <span aria-hidden="true">→</span></Link>
      </section>
    </>
  );
}
