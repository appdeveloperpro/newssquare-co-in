import { connection } from "next/server";
import { getAdminActivity } from "../../../lib/admin-events";

export const instant = false;

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function AdminActivityPage() {
  await connection();
  const { items, total } = await getAdminActivity();
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">SECURITY & HISTORY</p>
          <h1>Activity log</h1>
          <p>Dashboard and publishing events are retained for 90 days.</p>
        </div>
      </div>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="admin-eyebrow">LATEST EVENTS</p>
            <h2>{total.toLocaleString("en-IN")} recorded</h2>
          </div>
        </div>
        <div className="admin-activity-list">
          {items.map((item) => (
            <article className="admin-activity-item" key={item.id}>
              <span className="admin-activity-dot" />
              <div>
                <p>{item.summary}</p>
                <span>
                  {item.actorName ?? "System"}{item.actorEmail ? ` · ${item.actorEmail}` : ""}
                  {" · "}{dateLabel(item.createdAt)}
                </span>
              </div>
              <code>{item.action}</code>
            </article>
          ))}
          {items.length === 0 && <p className="admin-empty-state">No activity has been recorded yet.</p>}
        </div>
      </section>
    </>
  );
}
