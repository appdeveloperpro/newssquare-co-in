"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getCurrentDashboardUser,
} from "../lib/admin-auth";
import { decodePermalinkSlug } from "../lib/news";
import {
  moveAdminPostToTrash,
  permanentlyDeleteAdminPost,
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
  return decodePermalinkSlug(value)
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
  const isNewPost = rawId === "";
  const id = isNewPost ? 0 : Number(rawId);
  const title = formString(data, "title", 500);
  const content = formString(data, "content", 300_000, false);
  const excerpt = formString(data, "excerpt", 2_000);
  const statusValue = formString(data, "status", 20);
  const status = statusValue;
  const slugInput = formString(data, "slug", 200);
  const slug = createSlug(slugInput || title);
  const imageUrlInput = formString(data, "image-url", 2049);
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

  if (!isNewPost && (!Number.isSafeInteger(id) || id < 1)) {
    return { error: "लेख पहचान मान्य नहीं है। कृपया फिर से प्रयास करें।" };
  }
  if (!title) {
    return { error: "शीर्षक आवश्यक है। कृपया एक शीर्षक लिखें।" };
  }
  if (
    status !== "draft" &&
    status !== "pending" &&
    status !== "publish" &&
    status !== "private"
  ) {
    return { error: "कृपया लेख की मान्य स्थिति चुनें।" };
  }
  if (!slug) {
    return { error: "इस शीर्षक से URL नहीं बन सका। कृपया शीर्षक या URL बदलें।" };
  }
  if (content.length > 250_000) {
    return { error: "लेख बहुत लंबा है। कृपया सामग्री को 250,000 अक्षरों से कम रखें।" };
  }
  if (imageUrlInput.length > 2048) {
    return { error: "फ़ीचर्ड इमेज URL 2,048 अक्षरों से छोटा होना चाहिए।" };
  }
  let imageUrl: string | null = null;
  if (imageUrlInput) {
    try {
      const parsedImageUrl = new URL(imageUrlInput);
      if (parsedImageUrl.protocol !== "http:" && parsedImageUrl.protocol !== "https:") {
        return { error: "फ़ीचर्ड इमेज के लिए http या https URL दें।" };
      }
      imageUrl = parsedImageUrl.href;
    } catch {
      return { error: "फ़ीचर्ड इमेज के लिए मान्य URL दें।" };
    }
  }

  const savedId = await updateAdminPost(user.id, source, id, {
    title,
    slug,
    content,
    excerpt,
    imageUrl,
    status,
    categoryIds,
    categoryNames,
    tags,
  });
  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath(`/news/${source}/${savedId}`);
  revalidatePath("/[slug]", "page");
  revalidatePath("/sitemap.xml");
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
  revalidatePath("/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  redirect("/admin/posts?status=trash&trashed=1");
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
  redirect("/admin/posts?status=draft&restored=1");
}

export async function permanentlyDeleteAdminPostAction(
  data: FormData,
): Promise<void> {
  const user = await getCurrentDashboardUser();
  if (!user) {
    redirect("/admin/login");
  }
  const source = safeSource(formString(data, "source", 8));
  const id = Number(formString(data, "id", 20));
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error("Invalid post ID.");
  }
  await permanentlyDeleteAdminPost(user.id, source, id);
  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath("/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  redirect("/admin/posts?status=trash&deleted=1");
}
