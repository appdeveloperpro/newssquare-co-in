import Link from "next/link";
import { connection } from "next/server";
import { getAdminPosts } from "../../../lib/admin-data";
import {
  PermanentlyDeletePostForm,
  RestorePostForm,
  TrashPostForm,
} from "../../components/TrashPostForm";

export const instant = false;

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
  saved?: string;
  trashed?: string;
  restored?: string;
  deleted?: string;
}>;

const statuses = ["all", "publish", "draft", "pending", "private", "trash"];

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const params = await searchParams;
  const status = statuses.includes(params.status ?? "")
    ? params.status ?? "all"
    : "all";
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  const search = params.q?.slice(0, 100) ?? "";
  const result = await getAdminPosts({ search, status, page, pageSize: 20 });
  const totalPages = Math.max(1, Math.ceil(result.total / 20));

  function pageHref(nextPage: number) {
    const query = new URLSearchParams();
    if (search) query.set("q", search);
    if (status !== "all") query.set("status", status);
    query.set("page", String(nextPage));
    return `/admin/posts?${query.toString()}`;
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">NEWSROOM LIBRARY</p>
          <h1>Articles</h1>
          <p>Search, review, and manage your news articles.</p>
        </div>
        <Link className="admin-primary-button" href="/admin/posts/new">
          <span aria-hidden="true">＋</span> Create article
        </Link>
      </div>

      {params.saved && (
        <p className="admin-success-banner" role="status">
          Article saved successfully.
        </p>
      )}
      {params.trashed && (
        <p className="admin-success-banner" role="status">
          Article moved to trash. It is no longer visible on the website.
        </p>
      )}
      {params.restored && (
        <p className="admin-success-banner" role="status">
          Article restored as a draft.
        </p>
      )}
      {params.deleted && (
        <p className="admin-success-banner" role="status">
          Article permanently deleted.
        </p>
      )}

      <section className="admin-panel">
        <div className="admin-post-toolbar">
          <form action="/admin/posts" method="get" className="admin-post-search">
            <span aria-hidden="true">⌕</span>
            <input
              name="q"
              type="search"
              placeholder="Search article titles or slugs…"
              defaultValue={search}
              aria-label="Search articles"
            />
            {status !== "all" && <input type="hidden" name="status" value={status} />}
          </form>
          <span className="admin-result-count">
            {result.total.toLocaleString("en-IN")} articles
          </span>
        </div>
        <nav className="admin-status-tabs" aria-label="Filter by status">
          {statuses.map((value) => {
            const query = new URLSearchParams();
            if (search) query.set("q", search);
            if (value !== "all") query.set("status", value);
            const href = `/admin/posts${query.size ? `?${query.toString()}` : ""}`;
            return (
              <Link
                className={status === value ? "admin-status-tab is-active" : "admin-status-tab"}
                href={href}
                key={value}
              >
                {value === "all" ? "All articles" : value}
              </Link>
            );
          })}
        </nav>
        <div className="admin-table-wrap">
          <table className="admin-table admin-posts-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Category</th>
                <th>Source</th>
                <th>Status</th>
                <th>Updated</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {result.posts.map((post) => (
                <tr key={`${post.source}-${post.id}`}>
                  <td>
                    {post.status === "trash" ? (
                      <span className="admin-table-title">
                        {post.title || "Untitled article"}
                      </span>
                    ) : (
                      <Link
                        className="admin-table-title"
                        href={`/admin/posts/${post.source}/${post.id}`}
                      >
                        {post.title || "Untitled article"}
                      </Link>
                    )}
                    {post.excerpt && (
                      <span className="admin-table-subtitle">
                        {post.excerpt}
                      </span>
                    )}
                  </td>
                  <td>{post.categories || "—"}</td>
                  <td>
                    <span className="admin-source-badge">{post.source}</span>
                  </td>
                  <td>
                    <span className={`admin-status status-${post.status}`}>
                      <span /> {post.status}
                    </span>
                  </td>
                  <td>{dateLabel(post.publishedAt)}</td>
                  <td>
                    <div className="admin-row-actions">
                      {post.status === "trash" ? (
                        <>
                          <RestorePostForm source={post.source} id={post.id} />
                          <PermanentlyDeletePostForm
                            source={post.source}
                            id={post.id}
                            title={post.title}
                          />
                        </>
                      ) : (
                        <>
                          <Link
                            className="admin-row-action"
                            href={`/admin/posts/${post.source}/${post.id}`}
                            aria-label={`Edit ${post.title}`}
                          >
                            ↗
                          </Link>
                          <TrashPostForm source={post.source} id={post.id} />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {result.posts.length === 0 && (
                <tr>
                  <td className="admin-table-empty" colSpan={6}>
                    No articles match these filters. Try another search or status.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="admin-pagination">
          <span>
            Page {page} of {totalPages}
          </span>
          <div>
            {page > 1 && <Link href={pageHref(page - 1)}>← Previous</Link>}
            {page < totalPages && <Link href={pageHref(page + 1)}>Next →</Link>}
          </div>
        </div>
      </section>
    </>
  );
}
