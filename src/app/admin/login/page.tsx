import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createPageMetadata } from "../../lib/seo";
import {
  bootstrapIsConfigured,
  dashboardIsConfigured,
  getCurrentDashboardUser,
} from "../../lib/admin-auth";
import { getDashboardAccountCount } from "../../lib/admin-users-data";

export const instant = false;

export const metadata = createPageMetadata({
  title: "Admin Login",
  description: "Private News Square dashboard sign-in.",
  path: "/admin/login",
  noindex: true,
});

type LoginSearchParams = Promise<{ error?: string }>;

export default async function AdminLogin({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  await connection();
  if (await getCurrentDashboardUser()) {
    redirect("/admin");
  }
  const [accountCount, params] = await Promise.all([
    getDashboardAccountCount(),
    searchParams,
  ]);
  const isSetup = accountCount === 0;
  const configured = isSetup
    ? bootstrapIsConfigured()
    : dashboardIsConfigured();

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <Link className="admin-brand admin-login-brand" href="/">
          <span className="admin-brand-mark">N</span>
          <span>
            <strong>NEWS SQUARE</strong>
            <small>CONTENT STUDIO</small>
          </span>
        </Link>
        <div className="admin-login-intro">
          <span className="admin-login-icon">✦</span>
          <p className="admin-eyebrow">
            {isSetup ? "SECURE WORKSPACE SETUP" : "YOUR EDITORIAL WORKSPACE"}
          </p>
          <h1>{isSetup ? "Create your admin account." : "Welcome back."}</h1>
          <p>
            {isSetup
              ? "Use the private setup key from your local environment to establish the first Super Admin."
              : "Sign in to manage stories, publishing and your newsroom."}
          </p>
        </div>
        {!configured ? (
          <div className="admin-setup-notice" role="alert">
            <strong>Dashboard setup required</strong>
            <p>
              Configure the session secret and, for initial setup, the
              one-time bootstrap key in <code>.env.local</code>, then restart
              the development server.
            </p>
          </div>
        ) : (
          <form
            action="/api/admin/session"
            method="post"
            className="admin-login-form"
          >
            <input
              type="hidden"
              name="intent"
              value={isSetup ? "setup" : "login"}
            />
            {isSetup && (
              <>
                <label htmlFor="dashboard-display-name">Your name</label>
                <input
                  id="dashboard-display-name"
                  name="display-name"
                  type="text"
                  autoComplete="name"
                  minLength={2}
                  maxLength={120}
                  required
                />
              </>
            )}
            <label htmlFor="dashboard-email">Email address</label>
            <input
              id="dashboard-email"
              name="email"
              type="email"
              autoComplete="username"
              maxLength={190}
              required
            />
            {isSetup && (
              <>
                <label htmlFor="bootstrap-password">One-time setup key</label>
                <input
                  id="bootstrap-password"
                  name="bootstrap-password"
                  type="password"
                  autoComplete="off"
                  required
                />
              </>
            )}
            <label htmlFor="dashboard-password">
              {isSetup ? "Create password" : "Password"}
            </label>
            <input
              id="dashboard-password"
              name="password"
              type="password"
              autoComplete={isSetup ? "new-password" : "current-password"}
              minLength={12}
              maxLength={256}
              required
            />
            {isSetup && (
              <>
                <label htmlFor="dashboard-password-confirmation">
                  Confirm password
                </label>
                <input
                  id="dashboard-password-confirmation"
                  name="password-confirmation"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={256}
                  required
                />
              </>
            )}
            {params.error && (
              <p className="admin-form-error" role="alert">
                {isSetup
                  ? "Setup could not be completed. Check the setup key, email and password details."
                  : "Those sign-in details did not match an active account."}
              </p>
            )}
            <button
              type="submit"
              className="admin-primary-button admin-login-submit"
            >
              {isSetup ? "Create Super Admin account" : "Sign in to dashboard"}
              <span aria-hidden="true"> →</span>
            </button>
          </form>
        )}
        <p className="admin-login-footnote">
          <span className="admin-db-dot" />
          Private dashboard · Local XAMPP content
        </p>
      </section>
    </main>
  );
}
