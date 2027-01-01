import Link from "next/link";
import type { DashboardUser } from "../../lib/admin-users-data";
import { AdminNotifications } from "./AdminNotifications";

export function AdminShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: DashboardUser;
}) {
  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/admin" aria-label="News Square dashboard">
          <span className="admin-brand-mark">N</span>
          <span>
            <strong>NEWS SQUARE</strong>
            <small>CONTENT STUDIO</small>
          </span>
        </Link>
        <div className="admin-workspace">
          <span className="admin-workspace-avatar">NS</span>
          <span>
            <strong>News Square</strong>
            <small>{user.role === "super_admin" ? "Super Admin" : "Admin"}</small>
          </span>
          <span className="admin-chevron">⌄</span>
        </div>
        <p className="admin-nav-label">WORKSPACE</p>
        <nav className="admin-navigation" aria-label="Dashboard navigation">
          <Link className="admin-nav-link" href="/admin">
            <span className="admin-nav-icon">◫</span> Overview
          </Link>
          <Link className="admin-nav-link" href="/admin/posts">
            <span className="admin-nav-icon">▤</span> All articles
          </Link>
          <Link className="admin-nav-link" href="/admin/posts/new">
            <span className="admin-nav-icon">＋</span> New article
          </Link>
          <Link className="admin-nav-link" href="/admin/users">
            <span className="admin-nav-icon">♙</span> Team & access
          </Link>
          <Link className="admin-nav-link" href="/admin/activity">
            <span className="admin-nav-icon">◷</span> Activity log
          </Link>
          <Link className="admin-nav-link" href="/admin/permissions">
            <span className="admin-nav-icon">◈</span> Role access
          </Link>
          <Link className="admin-nav-link" href="/admin/security">
            <span className="admin-nav-icon">⌑</span> Security
          </Link>
          <Link className="admin-nav-link" href="/news">
            <span className="admin-nav-icon">↗</span> View website
          </Link>
        </nav>
        <div className="admin-sidebar-bottom">
          <span className="admin-db-dot" />
          <span>
            <strong>News database</strong>
            <small>Configured storage</small>
          </span>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>Workspace</span>
            <span>/</span>
            <strong>Content studio</strong>
          </div>
          <div className="admin-top-actions">
            <span className="admin-local-badge">
              <span className="admin-db-dot" />
              Newsroom workspace
            </span>
            <AdminNotifications />
            <Link className="admin-current-user" href="/admin/security">
              <span className="admin-current-user-avatar">
                {user.displayName.slice(0, 1).toLocaleUpperCase()}
              </span>
              <span>
                <strong>{user.displayName}</strong>
                <small>{user.email}</small>
              </span>
            </Link>
            <form action="/api/admin/session" method="post">
              <input type="hidden" name="intent" value="logout" />
              <button className="admin-avatar-button" type="submit" title="Sign out">
                NS <span>Sign out</span>
              </button>
            </form>
          </div>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
