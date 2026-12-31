import "dotenv/config";
import mysql from "mysql2/promise";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const legacyUrl = process.env.LEGACY_DATABASE_URL;

if (!legacyUrl) {
  throw new Error("Set LEGACY_DATABASE_URL to the imported WordPress database.");
}

const supportedStatuses = new Set([
  "publish",
  "draft",
  "pending",
  "private",
  "trash",
]);

function safeSlug(value, fallback) {
  const slug = String(value ?? "").trim().slice(0, 191);
  return slug || fallback;
}

function dateValue(gmtValue, localValue) {
  for (const value of [gmtValue, localValue]) {
    if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value)) {
      continue;
    }
    if (value.startsWith("0000-")) {
      continue;
    }
    const date = new Date(`${value.replace(" ", "T")}Z`);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }
  return new Date();
}

async function loadSource(connection, source) {
  const prefix = source === "wp" ? "wp" : "wpos";
  const [posts] = await connection.query(`
    SELECT post.ID AS legacyId, post.post_name AS slug,
      post.post_title AS title, post.post_content AS content,
      post.post_excerpt AS excerpt, post.post_status AS status,
      post.post_date_gmt AS publishedAtGmt, post.post_date AS publishedAtLocal,
      image.guid AS imageUrl
    FROM ${prefix}_posts post
    LEFT JOIN ${prefix}_postmeta thumbnail
      ON thumbnail.post_id = post.ID AND thumbnail.meta_key = '_thumbnail_id'
    LEFT JOIN ${prefix}_posts image
      ON image.ID = CAST(thumbnail.meta_value AS UNSIGNED)
      AND image.post_type = 'attachment'
    WHERE post.post_type = 'post'
      AND post.post_status IN ('publish', 'draft', 'pending', 'private', 'future', 'trash')
    ORDER BY post.ID
  `);
  const [terms] = await connection.query(`
    SELECT term.term_id AS legacyTermId, term.name, term.slug,
      taxonomy.taxonomy, relationship.object_id AS legacyPostId
    FROM ${prefix}_terms term
    JOIN ${prefix}_term_taxonomy taxonomy ON taxonomy.term_id = term.term_id
    LEFT JOIN ${prefix}_term_relationships relationship
      ON relationship.term_taxonomy_id = taxonomy.term_taxonomy_id
    WHERE taxonomy.taxonomy IN ('category', 'post_tag')
    ORDER BY term.term_id
  `);

  return {
    source,
    posts,
    terms,
  };
}

async function main() {
  const targetCounts = await Promise.all([
    prisma.post.count(),
    prisma.category.count(),
    prisma.tag.count(),
    prisma.bannerSlide.count(),
  ]);
  if (targetCounts.some((count) => count !== 0)) {
    throw new Error(
      "The new database is not empty. Import only into a fresh Prisma database.",
    );
  }

  const legacy = await mysql.createConnection(legacyUrl);
  try {
    const sources = await Promise.all([
      loadSource(legacy, "wp"),
      loadSource(legacy, "wpos"),
    ]);
    let importedPostId =
      sources.reduce(
        (maximum, source) =>
          source.posts.reduce(
            (current, post) => Math.max(current, Number(post.legacyId)),
            maximum,
          ),
        0,
      ) + 1;

    await prisma.$transaction(
      async (tx) => {
        for (const data of sources) {
          const categoryIds = new Map();
          const tagIds = new Map();
          const postTerms = new Map();

          for (const term of data.terms) {
            const taxonomy = String(term.taxonomy);
            const legacyTermId = Number(term.legacyTermId);
            const model = taxonomy === "category" ? tx.category : tx.tag;
            const fallback = `term-${legacyTermId}`;
            const row = await model.upsert({
              where: {
                source_slug: {
                  source: data.source,
                  slug: safeSlug(term.slug, fallback),
                },
              },
              create: {
                source: data.source,
                name: String(term.name).slice(0, 200),
                slug: safeSlug(term.slug, fallback),
              },
              update: {},
            });
            const termMap = taxonomy === "category" ? categoryIds : tagIds;
            termMap.set(legacyTermId, row.id);

            if (term.legacyPostId !== null) {
              const postId = Number(term.legacyPostId);
              const assigned = postTerms.get(postId) ?? {
                categories: new Set(),
                tags: new Set(),
              };
              assigned[taxonomy === "category" ? "categories" : "tags"].add(
                row.id,
              );
              postTerms.set(postId, assigned);
            }
          }

          for (const post of data.posts) {
            const legacyId = Number(post.legacyId);
            const assigned = postTerms.get(legacyId);
            const status = supportedStatuses.has(String(post.status))
              ? String(post.status)
              : "draft";
            await tx.post.create({
              data: {
                id: importedPostId++,
                source: data.source,
                legacyId,
                slug: safeSlug(post.slug, `article-${legacyId}`),
                title: String(post.title ?? "").slice(0, 500) || "Untitled article",
                content: String(post.content ?? ""),
                excerpt:
                  String(post.excerpt ?? "") ||
                  String(post.content ?? "").slice(0, 2400),
                status,
                publishedAt: dateValue(
                  post.publishedAtGmt,
                  post.publishedAtLocal,
                ),
                imageUrl: post.imageUrl ? String(post.imageUrl) : null,
                categories: {
                  connect: [...(assigned?.categories ?? [])].map((id) => ({ id })),
                },
                tags: {
                  connect: [...(assigned?.tags ?? [])].map((id) => ({ id })),
                },
              },
            });
          }
        }

        const [slides] = await legacy.query(`
          SELECT ID AS legacyId, post_title AS title, guid AS imageUrl
          FROM wp_posts
          WHERE post_type = 'attachment'
            AND post_mime_type LIKE 'image/%'
            AND post_title LIKE 'hotel ashoka%long'
          ORDER BY ID ASC
          LIMIT 8
        `);
        for (const [position, slide] of slides.entries()) {
          await tx.bannerSlide.create({
            data: {
              title: String(slide.title).slice(0, 500),
              imageUrl: String(slide.imageUrl),
              position,
            },
          });
        }
      },
      { timeout: 120_000 },
    );
  } finally {
    await legacy.end();
  }

  console.log("Imported WordPress posts, categories, tags, and banner slides.");
}

main()
  .catch((error) => {
    console.error("WordPress import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
