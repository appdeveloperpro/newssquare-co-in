"use client";

import { useActionState } from "react";
import {
  changeOwnDashboardPasswordAction,
  createDashboardUserAction,
  updateDashboardUserAction,
} from "../account-actions";
import type {
  DashboardAccountStatus,
  DashboardRole,
} from "../../lib/admin-users-data";

export function CreateDashboardUserForm() {
  const [state, action, pending] = useActionState(createDashboardUserAction, {});
  return (
    <form action={action} className="admin-account-form">
      <div className="admin-field">
        <label htmlFor="account-name">Display name</label>
        <input id="account-name" name="display-name" minLength={2} maxLength={120} required />
      </div>
      <div className="admin-field">
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" name="email" type="email" maxLength={190} required />
      </div>
      <div className="admin-field">
        <label htmlFor="account-role">Role</label>
        <select id="account-role" name="role" defaultValue="admin">
          <option value="admin">Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
      </div>
      <div className="admin-field">
        <label htmlFor="account-password">Temporary password</label>
        <input id="account-password" name="password" type="password" minLength={12} maxLength={256} autoComplete="new-password" required />
      </div>
      <div className="admin-field">
        <label htmlFor="account-confirm-password">Confirm password</label>
        <input id="account-confirm-password" name="password-confirmation" type="password" minLength={12} maxLength={256} autoComplete="new-password" required />
      </div>
      {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
      {state.success && <p className="admin-form-success" role="status">{state.success}</p>}
      <button className="admin-primary-button" type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}

export function DashboardUserAccessForm({
  id,
  role,
  status,
  isSelf,
}: {
  id: number;
  role: DashboardRole;
  status: DashboardAccountStatus;
  isSelf: boolean;
}) {
  const [state, action, pending] = useActionState(updateDashboardUserAction, {});
  return (
    <form action={action} className="admin-inline-access-form">
      <input type="hidden" name="id" value={id} />
      <label className="admin-visually-hidden" htmlFor={`role-${id}`}>Role</label>
      <select id={`role-${id}`} name="role" defaultValue={role}>
        <option value="super_admin">Super Admin</option>
        <option value="admin">Admin</option>
      </select>
      <label className="admin-visually-hidden" htmlFor={`status-${id}`}>Status</label>
      <select id={`status-${id}`} name="status" defaultValue={status}>
        <option value="active">Active</option>
        <option value="disabled" disabled={isSelf}>Disabled</option>
      </select>
      <button className="admin-secondary-button" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      {state.error && <span className="admin-form-error" role="alert">{state.error}</span>}
      {state.success && <span className="admin-form-success" role="status">{state.success}</span>}
    </form>
  );
}

export function ChangeDashboardPasswordForm() {
  const [state, action, pending] = useActionState(changeOwnDashboardPasswordAction, {});
  return (
    <form action={action} className="admin-account-form admin-password-form">
      <div className="admin-field">
        <label htmlFor="current-password">Current password</label>
        <input id="current-password" name="current-password" type="password" autoComplete="current-password" maxLength={256} required />
      </div>
      <div className="admin-field">
        <label htmlFor="new-password">New password</label>
        <input id="new-password" name="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required />
        <span className="admin-field-hint">Use at least 12 characters. Changing it signs out your other sessions.</span>
      </div>
      <div className="admin-field">
        <label htmlFor="password-confirmation">Confirm new password</label>
        <input id="password-confirmation" name="password-confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={256} required />
      </div>
      {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
      {state.success && <p className="admin-form-success" role="status">{state.success}</p>}
      <button className="admin-primary-button" type="submit" disabled={pending}>
        {pending ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}
