import "server-only";

import type { RowDataPacket } from "mysql2/promise";
import sanitizeHtml from "sanitize-html";
import { pool } from "./db";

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
  imageUrl: string | null;
  categories: NewsTerm[];
  tags: NewsTerm[];
};

export type BannerImage = {
  id: number;
  title: string;
  imageUrl: string;
};

type PostRow = RowDataPacket & {
  id: number;
  source: NewsSource;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  imageUrl: string | null;
};

type TermRow = RowDataPacket & {
  taxonomy: NewsTaxonomy;
  name: string;
  slug: string;
  count: number;
};

type PostTermRow = RowDataPacket & {
  source: NewsSource;
  postId: number;
  taxonomy: NewsTaxonomy;
  name: string;
  slug: string;
};

type PostFilter = {
  type: NewsFilterType;
  slug: string;
};

const sources: NewsSource[] = ["wp", "wpos"];

function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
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

function filterClause(source: NewsSource, filter?: PostFilter): string {
  if (!filter) {
    return "";
  }

  const prefix = source;
  return `AND EXISTS (
    SELECT 1
    FROM ${prefix}_term_relationships relationship
    JOIN ${prefix}_term_taxonomy taxonomy
      ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
    JOIN ${prefix}_terms term ON term.term_id = taxonomy.term_id
    WHERE relationship.object_id = post.ID
      AND taxonomy.taxonomy = ?
      AND term.slug = ?
  )`;
}

function postSelect(source: NewsSource, filter?: PostFilter): string {
  return `
    SELECT
      post.ID AS id,
      '${source}' AS source,
      post.post_name AS slug,
      post.post_title AS title,
      COALESCE(NULLIF(post.post_excerpt, ''), LEFT(post.post_content, 2400)) AS excerpt,
      DATE_FORMAT(post.post_date_gmt, '%Y-%m-%dT%H:%i:%sZ') AS publishedAt,
      image.guid AS imageUrl
    FROM ${source}_posts post
    LEFT JOIN ${source}_postmeta thumbnail
      ON thumbnail.post_id = post.ID AND thumbnail.meta_key = '_thumbnail_id'
    LEFT JOIN ${source}_posts image
      ON image.ID = CAST(thumbnail.meta_value AS UNSIGNED)
      AND image.post_type = 'attachment'
    WHERE post.post_type = 'post'
      AND post.post_status = 'publish'
      ${filterClause(source, filter)}
  `;
}

async function attachTerms(posts: NewsPost[]): Promise<NewsPost[]> {
  const termsByPost = new Map<string, { categories: NewsTerm[]; tags: NewsTerm[] }>();

  await Promise.all(
    sources.map(async (source) => {
      const ids = posts
        .filter((post) => post.source === source)
        .map((post) => post.id);

      if (ids.length === 0) {
        return;
      }

      const placeholders = ids.map(() => "?").join(", ");
      const [rows] = await pool.query<PostTermRow[]>(
        `SELECT
          relationship.object_id AS postId,
          taxonomy.taxonomy AS taxonomy,
          term.name AS name,
          term.slug AS slug
        FROM ${source}_term_relationships relationship
        JOIN ${source}_term_taxonomy taxonomy
          ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
        JOIN ${source}_terms term ON term.term_id = taxonomy.term_id
        WHERE relationship.object_id IN (${placeholders})
          AND taxonomy.taxonomy IN ('category', 'post_tag')
        ORDER BY taxonomy.taxonomy, term.name`,
        ids,
      );

      for (const row of rows) {
        const key = `${source}:${row.postId}`;
        const entry = termsByPost.get(key) ?? { categories: [], tags: [] };
        const value: NewsTerm = {
          taxonomy: row.taxonomy,
          name: row.name,
          slug: row.slug,
          count: 0,
        };
        if (row.taxonomy === "category") {
          entry.categories.push(value);
        } else {
          entry.tags.push(value);
        }
        termsByPost.set(key, entry);
      }
    }),
  );

  return posts.map((post) => ({
    ...post,
    ...(termsByPost.get(`${post.source}:${post.id}`) ?? {
      categories: [],
      tags: [],
    }),
  }));
}

export async function getTaxonomyTerms(): Promise<NewsTerm[]> {
  const [rows] = await pool.query<TermRow[]>(`
    SELECT taxonomy.taxonomy AS taxonomy, term.name AS name, term.slug AS slug,
      taxonomy.count AS count
    FROM wp_terms term
    JOIN wp_term_taxonomy taxonomy ON taxonomy.term_id = term.term_id
    WHERE taxonomy.taxonomy IN ('category', 'post_tag')
    UNION ALL
    SELECT taxonomy.taxonomy AS taxonomy, term.name AS name, term.slug AS slug,
      taxonomy.count AS count
    FROM wpos_terms term
    JOIN wpos_term_taxonomy taxonomy ON taxonomy.term_id = term.term_id
    WHERE taxonomy.taxonomy IN ('category', 'post_tag')
    ORDER BY count DESC, name
  `);

  const terms = new Map<string, NewsTerm>();
  for (const row of rows) {
    const key = `${row.taxonomy}:${row.slug}`;
    const current = terms.get(key);
    if (current) {
      current.count += Number(row.count);
    } else {
      terms.set(key, {
        taxonomy: row.taxonomy,
        name: row.name,
        slug: row.slug,
        count: Number(row.count),
      });
    }
  }
  return [...terms.values()].sort(
    (first, second) => second.count - first.count || first.name.localeCompare(second.name, "hi"),
  );
}

export async function getNewsPage(
  page: number,
  filter?: PostFilter,
): Promise<{ posts: NewsPost[]; total: number; page: number; pageSize: number }> {
  const pageSize = 24;
  const safePage = Math.max(1, Math.floor(page));
  const filterValues = filter
    ? sources.flatMap(() => [
        filter.type === "tag" ? "post_tag" : "category",
        filter.slug,
      ])
    : [];
  const union = sources.map((source) => postSelect(source, filter)).join(" UNION ALL ");
  const [postRows, countRows] = await Promise.all([
    pool.query<PostRow[]>(
      `${union} ORDER BY publishedAt DESC LIMIT ? OFFSET ?`,
      [...filterValues, pageSize, (safePage - 1) * pageSize],
    ),
    pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM (
        ${sources
          .map(
            (source) => `SELECT post.ID
              FROM ${source}_posts post
              WHERE post.post_type = 'post' AND post.post_status = 'publish'
              ${filterClause(source, filter)}`,
          )
          .join(" UNION ALL ")}
      ) published`,
      filterValues,
    ),
  ]);
  const posts = postRows[0].map((row) => ({
    id: Number(row.id),
    source: row.source,
    slug: decodeSlug(row.slug),
    title: row.title,
    excerpt: plainText(row.excerpt),
    publishedAt: row.publishedAt,
    imageUrl: safeImageUrl(row.imageUrl),
    categories: [],
    tags: [],
  }));

  return {
    posts: await attachTerms(posts),
    total: Number(countRows[0][0].total),
    page: safePage,
    pageSize,
  };
}

export async function getLatestPosts(limit = 8): Promise<NewsPost[]> {
  const safeLimit = Math.min(24, Math.max(1, Math.floor(limit)));
  const union = sources.map((source) => postSelect(source)).join(" UNION ALL ");
  const [rows] = await pool.query<PostRow[]>(
    `${union} ORDER BY publishedAt DESC LIMIT ?`,
    [safeLimit],
  );
  const posts = rows.map((row) => ({
    id: Number(row.id),
    source: row.source,
    slug: decodeSlug(row.slug),
    title: row.title,
    excerpt: plainText(row.excerpt),
    publishedAt: row.publishedAt,
    imageUrl: safeImageUrl(row.imageUrl),
    categories: [],
    tags: [],
  }));
  return attachTerms(posts);
}

export async function getHotelBannerSlides(): Promise<BannerImage[]> {
  const [rows] = await pool.query<
    (RowDataPacket & { id: number; title: string; imageUrl: string })[]
  >(
    `SELECT ID AS id, post_title AS title, guid AS imageUrl
     FROM wp_posts
     WHERE post_type = 'attachment'
       AND post_mime_type LIKE 'image/%'
       AND post_title LIKE 'hotel ashoka%long'
     ORDER BY ID ASC
     LIMIT 8`,
  );
  return rows.flatMap((row) => {
    const imageUrl = safeImageUrl(row.imageUrl);
    return imageUrl
      ? [{ id: Number(row.id), title: row.title, imageUrl }]
      : [];
  });
}

export async function getNewsPost(
  source: NewsSource,
  id: number,
): Promise<(NewsPost & { content: string }) | null> {
  const [rows] = await pool.query<(PostRow & { content: string })[]>(
    `SELECT
      post.ID AS id,
      '${source}' AS source,
      post.post_name AS slug,
      post.post_title AS title,
      post.post_excerpt AS excerpt,
      post.post_content AS content,
      DATE_FORMAT(post.post_date_gmt, '%Y-%m-%dT%H:%i:%sZ') AS publishedAt,
      image.guid AS imageUrl
    FROM ${source}_posts post
    LEFT JOIN ${source}_postmeta thumbnail
      ON thumbnail.post_id = post.ID AND thumbnail.meta_key = '_thumbnail_id'
    LEFT JOIN ${source}_posts image
      ON image.ID = CAST(thumbnail.meta_value AS UNSIGNED)
      AND image.post_type = 'attachment'
    WHERE post.ID = ? AND post.post_type = 'post' AND post.post_status = 'publish'
    LIMIT 1`,
    [id],
  );
  const row = rows[0];
  if (!row) {
    return null;
  }

  const [post] = await attachTerms([
    {
      id: Number(row.id),
      source: row.source,
      slug: decodeSlug(row.slug),
      title: row.title,
      excerpt: plainText(row.excerpt),
      publishedAt: row.publishedAt,
      imageUrl: safeImageUrl(row.imageUrl),
      categories: [],
      tags: [],
    },
  ]);
  return {
    ...post,
    content: sanitizeHtml(row.content, {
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
}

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
