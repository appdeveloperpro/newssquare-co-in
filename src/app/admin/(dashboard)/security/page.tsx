import { ChangeDashboardPasswordForm } from "../../components/AccountForms";

export const instant = false;

export default function AdminSecurityPage() {
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">ACCOUNT SECURITY</p>
          <h1>Security</h1>
          <p>Update your own dashboard password. Other admins cannot reset it for you.</p>
        </div>
      </div>
      <section className="admin-panel admin-security-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="admin-eyebrow">PASSWORD</p>
            <h2>Change your password</h2>
          </div>
        </div>
        <ChangeDashboardPasswordForm />
      </section>
    </>
  );
}
