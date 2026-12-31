"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getCurrentDashboardUser,
  hashDashboardPassword,
  verifyDashboardPassword,
  createDashboardSession,
} from "../lib/admin-auth";
import {
  changeDashboardPassword,
  createDashboardUser,
  getActiveDashboardAccount,
  updateDashboardUser,
  type DashboardAccountStatus,
  type DashboardRole,
} from "../lib/admin-users-data";

export type AccountActionState = {
  error?: string;
  success?: string;
};

function value(
  formData: FormData,
  key: string,
  limit: number,
  trim = true,
): string {
  const field = formData.get(key);
  return typeof field === "string"
    ? (trim ? field.trim() : field).slice(0, limit)
    : "";
}

function roleValue(input: string): DashboardRole | null {
  return input === "admin" || input === "super_admin" ? input : null;
}

function statusValue(input: string): DashboardAccountStatus | null {
  return input === "active" || input === "disabled" ? input : null;
}

export async function createDashboardUserAction(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const actor = await getCurrentDashboardUser();
  if (!actor) redirect("/admin/login");

  const displayName = value(formData, "display-name", 120);
  const email = value(formData, "email", 190).toLocaleLowerCase("en-US");
  const password = value(formData, "password", 256, false);
  const confirmation = value(formData, "password-confirmation", 256, false);
  const role = roleValue(value(formData, "role", 20));
  if (displayName.length < 2) return { error: "Enter a name with at least 2 characters." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (!role) return { error: "Choose a valid dashboard role." };
  if (password.length < 12 || password !== confirmation) {
    return { error: "Use a matching password of at least 12 characters." };
  }

  try {
    await createDashboardUser(actor.id, {
      displayName,
      email,
      passwordHash: await hashDashboardPassword(password),
      role,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      return { error: "An account with that email address already exists." };
    }
    throw error;
  }
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return { success: "Dashboard account created." };
}

export async function updateDashboardUserAction(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const actor = await getCurrentDashboardUser();
  if (!actor) redirect("/admin/login");

  const id = Number(value(formData, "id", 20));
  const role = roleValue(value(formData, "role", 20));
  const status = statusValue(value(formData, "status", 20));
  if (!Number.isSafeInteger(id) || id < 1 || !role || !status) {
    return { error: "Choose a valid role and account status." };
  }
  if (id === actor.id && status === "disabled") {
    return { error: "You cannot disable your own signed-in account." };
  }

  try {
    await updateDashboardUser(actor.id, id, { role, status });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "At least one active Super Admin must remain."
    ) {
      return { error: error.message };
    }
    throw error;
  }
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${id}`);
  revalidatePath("/admin");
  return { success: "Account access updated." };
}

export async function changeOwnDashboardPasswordAction(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const actor = await getCurrentDashboardUser();
  if (!actor) redirect("/admin/login");

  const currentPassword = value(formData, "current-password", 256, false);
  const newPassword = value(formData, "new-password", 256, false);
  const confirmation = value(formData, "password-confirmation", 256, false);
  const account = await getActiveDashboardAccount(actor.id);
  if (!account) redirect("/admin/login");
  if (!(await verifyDashboardPassword(currentPassword, account.passwordHash))) {
    return { error: "Your current password is incorrect." };
  }
  if (newPassword.length < 12 || newPassword !== confirmation) {
    return { error: "Use a matching new password of at least 12 characters." };
  }
  if (await verifyDashboardPassword(newPassword, account.passwordHash)) {
    return { error: "Choose a password you have not used before." };
  }
  const version = await changeDashboardPassword(
    actor.id,
    account.sessionVersion,
    await hashDashboardPassword(newPassword),
  );
  await createDashboardSession(account, version);
  revalidatePath("/admin");
  return { success: "Password changed. Your other sessions have been signed out." };
}
