export const instant = false;

const access = [
  "Create, edit, publish, and restore articles",
  "Manage categories and tags",
  "Create dashboard accounts and assign roles",
  "Change account status and review activity",
  "Manage personal password and notifications",
];

export default function AdminPermissionsPage() {
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">ROLE REFERENCE</p>
          <h1>Role access</h1>
          <p>Both dashboard roles intentionally have the same full access.</p>
        </div>
      </div>
      <section className="admin-role-grid">
        {(["Super Admin", "Admin"] as const).map((role) => (
          <article className="admin-panel admin-role-card" key={role}>
            <span className="admin-role-icon">◈</span>
            <p className="admin-eyebrow">FULL WORKSPACE ACCESS</p>
            <h2>{role}</h2>
            <ul>
              {access.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
        ))}
      </section>
      <p className="admin-account-note">
        The Super Admin role is used to guarantee that at least one active administrator remains. It does not grant extra dashboard permissions.
      </p>
    </>
  );
}
