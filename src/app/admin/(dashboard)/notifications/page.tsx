import Link from "next/link";
import { connection } from "next/server";
import { getCurrentDashboardUser } from "../../../lib/admin-auth";
import { getAdminNotifications } from "../../../lib/admin-events";
import { MarkNotificationsRead } from "../../components/MarkNotificationsRead";

export const instant = false;

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function AdminNotificationsPage() {
  await connection();
  const user = await getCurrentDashboardUser();
  if (!user) return null;
  const { items, unread } = await getAdminNotifications(user.id, 50);
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">LIVE WORKSPACE UPDATES</p>
          <h1>Notifications</h1>
          <p>{unread} unread · Notifications are kept for 90 days.</p>
        </div>
        {unread > 0 && <MarkNotificationsRead />}
      </div>
      <section className="admin-panel">
        <div className="admin-activity-list">
          {items.map((item) => (
            <article className={`admin-activity-item${item.readAt ? "" : " is-unread"}`} key={item.id}>
              <span className="admin-activity-dot" />
              <div>
                <strong>{item.title}</strong>
                <p>{item.message}</p>
                <span>{dateLabel(item.createdAt)}</span>
              </div>
              <Link className="admin-text-link" href={item.href}>Open <span aria-hidden="true">→</span></Link>
            </article>
          ))}
          {items.length === 0 && <p className="admin-empty-state">You’re all caught up. New workspace events will appear here.</p>}
        </div>
      </section>
    </>
  );
}
