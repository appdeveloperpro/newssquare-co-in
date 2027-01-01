import "server-only";

import type { Prisma } from "@prisma/client";
import type { NewsSource, NewsTaxonomy } from "./news";
import { decodePermalinkSlug, plainText } from "./news";
import { prisma } from "./db";
import { recordAdminEventOnConnection } from "./admin-events";

export type AdminPost = {
  id: number;
  source: NewsSource;
  title: string;
  excerpt: string;
  status: string;
  publishedAt: string;
  categories: string;
};

export type AdminTerm = {
  id: number;
  name: string;
  slug: string;
  taxonomy: NewsTaxonomy;
};

export type AdminPostEditorData = {
  id: number | null;
  source: NewsSource;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  imageUrl: string | null;
  status: "publish" | "draft" | "pending" | "private";
  terms: AdminTerm[];
  assignedCategoryIds: number[];
  assignedTags: string[];
};

function assertSource(source: string): asserts source is NewsSource {
  if (source !== "wp" && source !== "wpos") {
    throw new Error("Unsupported content source.");
  }
}

function newsSource(value: string): NewsSource {
  assertSource(value);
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

async function findPost(
  client: Pick<Prisma.TransactionClient, "post">,
  source: NewsSource,
  id: number,
) {
  return (
    (await client.post.findFirst({ where: { id, source } })) ??
    (await client.post.findFirst({ where: { legacyId: id, source } }))
  );
}

export async function getDashboardStats() {
  const [published, drafts, categories, tags] = await Promise.all([
    prisma.post.count({ where: { status: "publish" } }),
    prisma.post.count({ where: { status: "draft" } }),
    prisma.category.count(),
    prisma.tag.count(),
  ]);
  return { published, drafts, categories, tags };
}

export async function getAdminPosts(options: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{ posts: AdminPost[]; total: number }> {
  const search = options.search?.trim().slice(0, 100) ?? "";
  const status = options.status ?? "all";
  const pageSize = Math.min(50, Math.max(10, options.pageSize ?? 20));
  const page = Math.max(1, options.page ?? 1);
  const where: Prisma.PostWhereInput = {
    status: status === "all" ? { not: "auto-draft" } : status,
    ...(search
      ? {
          OR: [
            { title: { contains: search } },
            { slug: { contains: search } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        source: true,
        title: true,
        excerpt: true,
        status: true,
        publishedAt: true,
        categories: { select: { name: true } },
      },
    }),
    prisma.post.count({ where }),
  ]);
  return {
    posts: rows.map((post) => ({
      id: post.id,
      source: newsSource(post.source),
      title: post.title,
      excerpt: plainText(post.excerpt),
      status: post.status,
      publishedAt: post.publishedAt.toISOString(),
      categories: post.categories.map((category) => category.name).join(", "),
    })),
    total,
  };
}

export async function getAdminPostEditor(
  source: NewsSource,
  id?: number,
): Promise<AdminPostEditorData> {
  assertSource(source);
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({
      where: { source },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.tag.findMany({
      where: { source },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);
  const terms: AdminTerm[] = [
    ...categories.map((term) => ({ ...term, taxonomy: "category" as const })),
    ...tags.map((term) => ({ ...term, taxonomy: "post_tag" as const })),
  ];
  const empty: AdminPostEditorData = {
    id: null,
    source,
    title: "",
    slug: "",
    content: "",
    excerpt: "",
    imageUrl: null,
    status: "draft",
    terms,
    assignedCategoryIds: [],
    assignedTags: [],
  };
  if (!id) {
    return empty;
  }

  const post = await findPost(prisma, source, id);
  if (!post || post.status === "trash") {
    throw new Error("This post could not be found or has been moved to trash.");
  }
  const [assignedCategories, assignedTags] = await Promise.all([
    prisma.post.findUnique({
      where: { id: post.id },
      select: { categories: { select: { id: true } } },
    }),
    prisma.post.findUnique({
      where: { id: post.id },
      select: { tags: { select: { name: true } } },
    }),
  ]);
  return {
    ...empty,
    id: post.id,
    title: post.title,
    slug: decodePermalinkSlug(post.slug),
    content: post.content,
    excerpt: post.excerpt,
    imageUrl: post.imageUrl,
    status:
      post.status === "publish" ||
      post.status === "pending" ||
      post.status === "private"
        ? post.status
        : "draft",
    assignedCategoryIds:
      assignedCategories?.categories.map((category) => category.id) ?? [],
    assignedTags: assignedTags?.tags.map((tag) => tag.name) ?? [],
  };
}

async function findOrCreateCategory(
  client: Pick<Prisma.TransactionClient, "category">,
  source: NewsSource,
  name: string,
) {
  const slug = createSlug(name);
  if (!slug) {
    return null;
  }
  return client.category.upsert({
    where: { source_slug: { source, slug } },
    create: { source, name: name.slice(0, 200), slug },
    update: { name: name.slice(0, 200) },
  });
}

async function findOrCreateTag(
  client: Pick<Prisma.TransactionClient, "tag">,
  source: NewsSource,
  name: string,
) {
  const slug = createSlug(name);
  if (!slug) {
    return null;
  }
  return client.tag.upsert({
    where: { source_slug: { source, slug } },
    create: { source, name: name.slice(0, 200), slug },
    update: { name: name.slice(0, 200) },
  });
}

export async function updateAdminPost(
  actorId: number,
  source: NewsSource,
  id: number,
  input: {
    title: string;
    slug: string;
    content: string;
    excerpt: string;
    imageUrl: string | null;
    status: "publish" | "draft" | "pending" | "private";
    categoryIds: number[];
    categoryNames: string[];
    tags: string[];
  },
): Promise<number> {
  assertSource(source);
  return prisma.$transaction(async (tx) => {
    const existing = id ? await findPost(tx, source, id) : null;
    if (id && (!existing || existing.status === "trash")) {
      throw new Error("The post was not found or is in trash.");
    }

    const selectedCategoryIds = [...new Set(input.categoryIds)];
    const selectedCategories = selectedCategoryIds.length
      ? await tx.category.findMany({
          where: { id: { in: selectedCategoryIds }, source },
          select: { id: true },
        })
      : [];
    const newCategoryNames = [
      ...new Set(input.categoryNames.map((name) => name.trim()).filter(Boolean)),
    ].slice(0, 25);
    for (const name of newCategoryNames) {
      const category = await findOrCreateCategory(tx, source, name);
      if (category) {
        selectedCategories.push({ id: category.id });
      }
    }
    const selectedTagNames = [
      ...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean)),
    ].slice(0, 25);
    const selectedTags: { id: number }[] = [];
    for (const name of selectedTagNames) {
      const tag = await findOrCreateTag(tx, source, name);
      if (tag) {
        selectedTags.push({ id: tag.id });
      }
    }
    const categories = [...new Map(selectedCategories.map((term) => [term.id, term])).values()];
    const tags = [...new Map(selectedTags.map((term) => [term.id, term])).values()];
    const postData = {
      title: input.title,
      slug: input.slug,
      content: input.content,
      excerpt: input.excerpt || input.content.slice(0, 2400),
      imageUrl: input.imageUrl,
      status: input.status,
    };
    const post = existing
      ? await tx.post.update({
          where: { id: existing.id },
          data: {
            ...postData,
            ...(input.status === "publish" && existing.status !== "publish"
              ? { publishedAt: new Date() }
              : {}),
            categories: { set: categories },
            tags: { set: tags },
          },
        })
      : await tx.post.create({
          data: {
            ...postData,
            source,
            publishedAt: new Date(),
            categories: { connect: categories },
            tags: { connect: tags },
          },
        });

    await recordAdminEventOnConnection(tx, {
      actorId,
      action: id ? "content.updated" : "content.created",
      entityType: "content",
      entityId: post.id,
      summary: `${id ? "Updated" : "Created"} “${input.title}”.`,
      details: { source, status: input.status },
      href: `/admin/posts/${source}/${post.id}`,
    });
    return post.id;
  });
}

export async function moveAdminPostToTrash(
  actorId: number,
  source: NewsSource,
  id: number,
): Promise<void> {
  assertSource(source);
  await prisma.$transaction(async (tx) => {
    const post = await findPost(tx, source, id);
    if (!post || post.status === "trash") {
      throw new Error("The post could not be moved to trash.");
    }
    await tx.post.update({ where: { id: post.id }, data: { status: "trash" } });
    await recordAdminEventOnConnection(tx, {
      actorId,
      action: "content.trashed",
      entityType: "content",
      entityId: post.id,
      summary: "Moved an article to trash.",
      details: { source },
      href: "/admin/posts?status=trash",
    });
  });
}

export async function restoreAdminPostFromTrash(
  actorId: number,
  source: NewsSource,
  id: number,
): Promise<void> {
  assertSource(source);
  await prisma.$transaction(async (tx) => {
    const post = await findPost(tx, source, id);
    if (!post || post.status !== "trash") {
      throw new Error("The trashed post could not be restored.");
    }
    await tx.post.update({
      where: { id: post.id },
      data: { status: "draft" },
    });
    await recordAdminEventOnConnection(tx, {
      actorId,
      action: "content.restored",
      entityType: "content",
      entityId: post.id,
      summary: "Restored an article as a draft.",
      details: { source },
      href: `/admin/posts/${source}/${post.id}`,
    });
  });
}

export async function permanentlyDeleteAdminPost(
  actorId: number,
  source: NewsSource,
  id: number,
): Promise<void> {
  assertSource(source);
  await prisma.$transaction(async (tx) => {
    const post = await findPost(tx, source, id);
    if (!post || post.status !== "trash") {
      throw new Error("Only trashed posts can be permanently deleted.");
    }
    await tx.post.delete({ where: { id: post.id } });
    await recordAdminEventOnConnection(tx, {
      actorId,
      action: "content.deleted",
      entityType: "content",
      entityId: post.id,
      summary: `Permanently deleted “${post.title}”.`,
      details: { source },
      href: "/admin/posts?status=trash",
    });
  });
}
