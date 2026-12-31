import { connection } from "next/server";
import { CreateDashboardUserForm, DashboardUserAccessForm } from "../../components/AccountForms";
import { getCurrentDashboardUser } from "../../../lib/admin-auth";
import { getDashboardUsers } from "../../../lib/admin-users-data";

export const instant = false;

function dateLabel(value: string | null) {
  if (!value) return "Never signed in";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function DashboardUsersPage() {
  await connection();
  const [users, actor] = await Promise.all([
    getDashboardUsers(),
    getCurrentDashboardUser(),
  ]);
  if (!actor) return null;

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">WORKSPACE ACCESS</p>
          <h1>Team & access</h1>
          <p>Create accounts, assign either role and disable access when needed.</p>
        </div>
      </div>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="admin-eyebrow">ACCOUNTS</p>
            <h2>Dashboard users <span className="admin-heading-count">{users.length}</span></h2>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table admin-users-table">
            <thead>
              <tr><th>Account</th><th>Last sign in</th><th>Role & status</th></tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong className="admin-table-title">{user.displayName}</strong>
                    <span className="admin-table-subtitle">{user.email}</span>
                  </td>
                  <td>{dateLabel(user.lastLoginAt)}</td>
                  <td>
                    <DashboardUserAccessForm
                      id={user.id}
                      role={user.role}
                      status={user.status}
                      isSelf={user.id === actor.id}
                    />
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td className="admin-table-empty" colSpan={3}>No dashboard accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-panel admin-account-create-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="admin-eyebrow">ADD A TEAMMATE</p>
            <h2>Create dashboard account</h2>
          </div>
        </div>
        <p className="admin-account-note">
          Both roles have full access. New users should change their temporary password after signing in.
        </p>
        <CreateDashboardUserForm />
      </section>
    </>
  );
}
