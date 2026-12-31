"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getCurrentDashboardUser,
} from "../lib/admin-auth";
import {
  moveAdminPostToTrash,
  restoreAdminPostFromTrash,
  updateAdminPost,
} from "../lib/admin-data";
import type { NewsSource } from "../lib/news";

export type PostActionState = {
  error?: string;
};

function formString(
  data: FormData,
  key: string,
  limit: number,
  trim = true,
): string {
  const value = data.get(key);
  if (typeof value !== "string") {
    return "";
  }
  return (trim ? value.trim() : value).slice(0, limit);
}

function safeSource(value: string): NewsSource {
  if (value !== "wp" && value !== "wpos") {
    throw new Error("Unsupported content source.");
  }
  return value;
}

function createSlug(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("hi")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export async function saveAdminPost(
  _previousState: PostActionState,
  data: FormData,
): Promise<PostActionState> {
  const user = await getCurrentDashboardUser();
  if (!user) {
    redirect("/admin/login");
  }

  const source = safeSource(formString(data, "source", 8));
  const rawId = formString(data, "id", 20);
  const id = rawId ? Number(rawId) : 0;
  const title = formString(data, "title", 500);
  const content = formString(data, "content", 300_000, false);
  const excerpt = formString(data, "excerpt", 2_000);
  const statusValue = formString(data, "status", 20);
  const status =
    statusValue === "publish" ||
    statusValue === "pending" ||
    statusValue === "private"
      ? statusValue
      : "draft";
  const slugInput = formString(data, "slug", 200);
  const slug = createSlug(slugInput || title);
  const categoryIds = data
    .getAll("categories")
    .filter((value): value is string => typeof value === "string")
    .map(Number)
    .filter((value) => Number.isSafeInteger(value) && value > 0);
  const categoryNames = formString(data, "new-categories", 2_000)
    .split(",")
    .map((category) => category.trim())
    .filter(Boolean);
  const tags = formString(data, "tags", 5_000)
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  if (!title) {
    return { error: "शीर्षक आवश्यक है। कृपया एक शीर्षक लिखें।" };
  }
  if (!slug) {
    return { error: "इस शीर्षक से URL नहीं बन सका। कृपया शीर्षक या URL बदलें।" };
  }
  if (content.length > 250_000) {
    return { error: "लेख बहुत लंबा है। कृपया सामग्री को 250,000 अक्षरों से कम रखें।" };
  }

  const savedId = await updateAdminPost(user.id, source, id, {
    title,
    slug,
    content,
    excerpt,
    status,
    categoryIds,
    categoryNames,
    tags,
  });
  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath(`/news/${source}/${savedId}`);
  revalidatePath("/[slug]", "page");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  redirect("/admin/posts?saved=1");
}

export async function trashAdminPost(data: FormData): Promise<void> {
  const user = await getCurrentDashboardUser();
  if (!user) {
    redirect("/admin/login");
  }
  const source = safeSource(formString(data, "source", 8));
  const id = Number(formString(data, "id", 20));
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error("Invalid post ID.");
  }
  await moveAdminPostToTrash(user.id, source, id);
  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  redirect("/admin/posts?trashed=1");
}

export async function restoreAdminPost(data: FormData): Promise<void> {
  const user = await getCurrentDashboardUser();
  if (!user) {
    redirect("/admin/login");
  }
  const source = safeSource(formString(data, "source", 8));
  const id = Number(formString(data, "id", 20));
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error("Invalid post ID.");
  }
  await restoreAdminPostFromTrash(user.id, source, id);
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  redirect("/admin/posts?restored=1");
}
