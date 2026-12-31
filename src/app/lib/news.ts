import "server-only";

import { cache } from "react";
import sanitizeHtml from "sanitize-html";
import { prisma } from "./db";

export type NewsSource = "wp" | "wpos";
export type NewsTaxonomy = "category" | "post_tag";
export type NewsFilterType = "category" | "tag";

export type NewsTerm = {
  taxonomy: NewsTaxonomy;
  name: string;
  slug: string;
  count: number;
};

export type NewsPost = {
  id: number;
  source: NewsSource;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  updatedAt: string;
  imageUrl: string | null;
  categories: NewsTerm[];
  tags: NewsTerm[];
};

export type BannerImage = {
  id: number;
  title: string;
  imageUrl: string;
};

type PostFilter = {
  type: NewsFilterType;
  slug: string;
};

const postListSelection = {
  id: true,
  source: true,
  slug: true,
  title: true,
  excerpt: true,
  publishedAt: true,
  updatedAt: true,
  imageUrl: true,
  categories: { select: { name: true, slug: true } },
  tags: { select: { name: true, slug: true } },
} as const;

function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

function safeSource(value: string): NewsSource {
  if (value !== "wp" && value !== "wpos") {
    throw new Error("Unsupported news source in the database.");
  }
  return value;
}

function safeImageUrl(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function truncateText(value: string, limit: number): string {
  const excerpt = Array.from(
    new Intl.Segmenter("hi", { granularity: "grapheme" }).segment(value),
    (part) => part.segment,
  );
  return excerpt.length > limit
    ? `${excerpt.slice(0, limit - 1).join("").trimEnd()}…`
    : value;
}

function plainText(value: string): string {
  const text = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
  return truncateText(text, 100);
}

function toNewsPost(post: {
  id: number;
  source: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: Date;
  updatedAt: Date;
  imageUrl: string | null;
  categories: { name: string; slug: string }[];
  tags: { name: string; slug: string }[];
}): NewsPost {
  return {
    id: post.id,
    source: safeSource(post.source),
    slug: decodeSlug(post.slug),
    title: post.title,
    excerpt: plainText(post.excerpt || post.title),
    publishedAt: post.publishedAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    imageUrl: safeImageUrl(post.imageUrl),
    categories: post.categories.map((term) => ({
      taxonomy: "category",
      name: term.name,
      slug: term.slug,
      count: 0,
    })),
    tags: post.tags.map((term) => ({
      taxonomy: "post_tag",
      name: term.name,
      slug: term.slug,
      count: 0,
    })),
  };
}

function postFilterWhere(filter?: PostFilter) {
  if (!filter) {
    return {};
  }
  return filter.type === "category"
    ? { categories: { some: { slug: filter.slug } } }
    : { tags: { some: { slug: filter.slug } } };
}

export async function getTaxonomyTerms(): Promise<NewsTerm[]> {
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({
      include: {
        _count: { select: { posts: { where: { status: "publish" } } } },
      },
    }),
    prisma.tag.findMany({
      include: {
        _count: { select: { posts: { where: { status: "publish" } } } },
      },
    }),
  ]);
  const terms = new Map<string, NewsTerm>();
  for (const [taxonomy, rows] of [
    ["category", categories],
    ["post_tag", tags],
  ] as const) {
    for (const row of rows) {
      const key = `${taxonomy}:${row.slug}`;
      const existing = terms.get(key);
      if (existing) {
        existing.count += row._count.posts;
      } else {
        terms.set(key, {
          taxonomy,
          name: row.name,
          slug: row.slug,
          count: row._count.posts,
        });
      }
    }
  }
  return [...terms.values()].sort(
    (first, second) =>
      second.count - first.count ||
      first.name.localeCompare(second.name, "hi"),
  );
}

export async function getNewsPage(
  page: number,
  filter?: PostFilter,
): Promise<{ posts: NewsPost[]; total: number; page: number; pageSize: number }> {
  const pageSize = 24;
  const safePage = Math.max(1, Math.floor(page));
  const where = { status: "publish", ...postFilterWhere(filter) };
  const [rows, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      select: postListSelection,
    }),
    prisma.post.count({ where }),
  ]);
  return {
    posts: rows.map(toNewsPost),
    total,
    page: safePage,
    pageSize,
  };
}

export async function getLatestPosts(limit = 8): Promise<NewsPost[]> {
  const safeLimit = Math.min(24, Math.max(1, Math.floor(limit)));
  const rows = await prisma.post.findMany({
    where: { status: "publish" },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: safeLimit,
    select: postListSelection,
  });
  return rows.map(toNewsPost);
}

export async function getCategoryPosts(
  slug: string,
  limit = 8,
  excludedIds: number[] = [],
): Promise<NewsPost[]> {
  const safeLimit = Math.min(24, Math.max(1, Math.floor(limit)));
  const rows = await prisma.post.findMany({
    where: {
      status: "publish",
      categories: { some: { slug } },
      ...(excludedIds.length > 0 ? { id: { notIn: excludedIds } } : {}),
    },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: safeLimit,
    select: postListSelection,
  });
  return rows.map(toNewsPost);
}

export async function getHotelBannerSlides(): Promise<BannerImage[]> {
  const slides = await prisma.bannerSlide.findMany({
    orderBy: { position: "asc" },
    select: { id: true, title: true, imageUrl: true },
  });
  return slides.flatMap((slide) => {
    const imageUrl = safeImageUrl(slide.imageUrl);
    return imageUrl ? [{ ...slide, imageUrl }] : [];
  });
}

export const getNewsPost = cache(async function getNewsPost(
  source: NewsSource,
  id: number,
): Promise<(NewsPost & { content: string }) | null> {
  const post =
    (await prisma.post.findFirst({
      where: { source, id, status: "publish" },
      include: {
        categories: { select: { name: true, slug: true } },
        tags: { select: { name: true, slug: true } },
      },
    })) ??
    (await prisma.post.findFirst({
      where: { source, legacyId: id, status: "publish" },
      include: {
        categories: { select: { name: true, slug: true } },
        tags: { select: { name: true, slug: true } },
      },
    }));
  if (!post) {
    return null;
  }
  return {
    ...toNewsPost(post),
    content: sanitizeHtml(post.content, {
      allowedTags: [
        ...sanitizeHtml.defaults.allowedTags,
        "figure",
        "figcaption",
        "img",
        "h1",
        "h2",
        "h3",
        "table",
        "thead",
        "tbody",
        "tr",
        "th",
        "td",
      ],
      allowedAttributes: {
        a: ["href", "name", "target", "rel"],
        img: ["src", "alt", "width", "height", "loading"],
        "*": ["class"],
      },
      allowedSchemes: ["http", "https", "mailto"],
    }),
  };
});

export function newsPostHref(post: Pick<NewsPost, "source" | "id">): string {
  return `/news/${post.source}/${post.id}`;
}

export function newsTermHref(term: Pick<NewsTerm, "taxonomy" | "slug">): string {
  const parameters = new URLSearchParams({
    type: term.taxonomy === "post_tag" ? "tag" : "category",
    slug: term.slug,
  });
  return `/news?${parameters.toString()}`;
}

export function formatPublishedDate(value: string): string {
  const date = new Date(value);
  return new Intl.DateTimeFormat("hi-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function displayTermName(value: string): string {
  return decodeSlug(value);
}

export function getFilterFromSearchParams(
  type: string | undefined,
  slug: string | undefined,
): PostFilter | undefined {
  if (!slug || slug.length > 191) {
    return undefined;
  }
  if (type === "category" || type === "tag") {
    return { type, slug };
  }
  return undefined;
}
