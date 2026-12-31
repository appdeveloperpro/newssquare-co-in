import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { PrismaClient } from "@prisma/client";
import {
  mapWordPressStatus,
  parseLegacyUtcDate,
  parseNullableLegacyUtcDate,
  parseWordPressPublishedAt,
} from "./import-wordpress-utils.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config();

const prisma = new PrismaClient();
const legacyUrl = process.env.LEGACY_DATABASE_URL;

if (!legacyUrl) {
  throw new Error("Set LEGACY_DATABASE_URL to the imported source database.");
}

function safeSlug(value, fallback) {
  const slug = String(value ?? "").trim().slice(0, 191);
  return slug || fallback;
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

function prismaInt(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0 || number > 2_147_483_647) {
    throw new Error(`${label} is outside the Prisma MySQL Int range.`);
  }
  return number;
}

async function loadDashboardData(connection) {
  const expectedTables = [
    "ns_admin_accounts",
    "ns_admin_activity",
    "ns_admin_notifications",
  ];
  const [tableRows] = await connection.query(
    `SELECT TABLE_NAME AS tableName FROM information_schema.tables
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME IN (?, ?, ?)`,
    expectedTables,
  );
  const foundTables = new Set(tableRows.map((row) => row.tableName));
  if (foundTables.size === 0) {
    return null;
  }
  if (expectedTables.some((tableName) => !foundTables.has(tableName))) {
    throw new Error(
      "The source contains an incomplete dashboard schema. Restore all ns_admin tables before importing.",
    );
  }

  const [accountRows, activityRows, notificationRows] = await Promise.all([
    connection.query(`
      SELECT id, email, display_name AS displayName,
        password_hash AS passwordHash, role, status,
        session_version AS sessionVersion, created_at AS createdAt,
        updated_at AS updatedAt, last_login_at AS lastLoginAt,
        password_changed_at AS passwordChangedAt
      FROM ns_admin_accounts ORDER BY id
    `).then(([rows]) => rows),
    connection.query(`
      SELECT id, actor_user_id AS actorId, action,
        entity_type AS entityType, entity_id AS entityId,
        summary, details, created_at AS createdAt
      FROM ns_admin_activity ORDER BY id
    `).then(([rows]) => rows),
    connection.query(`
      SELECT id, recipient_user_id AS recipientUserId,
        actor_user_id AS actorUserId, event_type AS eventType,
        title, message, href, created_at AS createdAt, read_at AS readAt
      FROM ns_admin_notifications ORDER BY id
    `).then(([rows]) => rows),
  ]);
  const accounts = accountRows.map((row) => {
    if (
      (row.role !== "admin" && row.role !== "super_admin") ||
      (row.status !== "active" && row.status !== "disabled")
    ) {
      throw new Error(`Dashboard account ${row.id} has an unsupported role or status.`);
    }
    return {
      id: prismaInt(row.id, "Dashboard account ID"),
      email: String(row.email),
      displayName: String(row.displayName),
      passwordHash: String(row.passwordHash),
      role: row.role,
      status: row.status,
      sessionVersion: prismaInt(row.sessionVersion, "Session version"),
      createdAt: parseLegacyUtcDate(row.createdAt, "Dashboard account createdAt"),
      updatedAt: parseLegacyUtcDate(row.updatedAt, "Dashboard account updatedAt"),
      lastLoginAt: parseNullableLegacyUtcDate(
        row.lastLoginAt,
        "Dashboard account lastLoginAt",
      ),
      passwordChangedAt: parseLegacyUtcDate(
        row.passwordChangedAt,
        "Dashboard account passwordChangedAt",
      ),
    };
  });
  const activities = activityRows.map((row) => ({
    id: prismaInt(row.id, "Dashboard activity ID"),
    actorId:
      row.actorId === null
        ? null
        : prismaInt(row.actorId, "Dashboard activity actor ID"),
    action: String(row.action),
    entityType: String(row.entityType),
    entityId: row.entityId === null ? null : String(row.entityId),
    summary: String(row.summary),
    details: row.details === null ? null : String(row.details),
    createdAt: parseLegacyUtcDate(row.createdAt, "Dashboard activity createdAt"),
  }));
  const notifications = notificationRows.map((row) => ({
    id: prismaInt(row.id, "Dashboard notification ID"),
    recipientUserId: prismaInt(
      row.recipientUserId,
      "Dashboard notification recipient ID",
    ),
    actorUserId:
      row.actorUserId === null
        ? null
        : prismaInt(row.actorUserId, "Dashboard notification actor ID"),
    eventType: String(row.eventType),
    title: String(row.title),
    message: String(row.message),
    href: String(row.href),
    createdAt: parseLegacyUtcDate(
      row.createdAt,
      "Dashboard notification createdAt",
    ),
    readAt: parseNullableLegacyUtcDate(
      row.readAt,
      "Dashboard notification readAt",
    ),
  }));
  return { accounts, activities, notifications };
}

async function main() {
  const targetCounts = await Promise.all([
    prisma.post.count(),
    prisma.category.count(),
    prisma.tag.count(),
    prisma.bannerSlide.count(),
    prisma.dashboardAccount.count(),
    prisma.dashboardActivity.count(),
    prisma.dashboardNotification.count(),
  ]);
  if (targetCounts.some((count) => count !== 0)) {
    throw new Error(
      "The new database is not empty. Import only into a fresh Prisma database.",
    );
  }

  const legacy = await mysql.createConnection({
    uri: legacyUrl,
    dateStrings: true,
  });
  let dashboard = null;
  try {
    const sources = await Promise.all([
      loadSource(legacy, "wp"),
      loadSource(legacy, "wpos"),
    ]);
    dashboard = await loadDashboardData(legacy);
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
        if (dashboard?.accounts.length) {
          await tx.dashboardAccount.createMany({ data: dashboard.accounts });
        }
        if (dashboard?.activities.length) {
          await tx.dashboardActivity.createMany({ data: dashboard.activities });
        }
        if (dashboard?.notifications.length) {
          await tx.dashboardNotification.createMany({
            data: dashboard.notifications,
          });
        }

        for (const data of sources) {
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
            const status = mapWordPressStatus(
              String(post.status),
              data.source,
              legacyId,
            );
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
                publishedAt: parseWordPressPublishedAt(
                  post.publishedAtGmt,
                  post.publishedAtLocal,
                  data.source,
                  legacyId,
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
  if (dashboard) {
    console.log(
      `Also imported ${dashboard.accounts.length} dashboard accounts, ${dashboard.activities.length} activity items, and ${dashboard.notifications.length} notifications.`,
    );
  } else {
    console.log("No existing dashboard tables were found in the source database.");
  }
}

main()
  .catch((error) => {
    console.error("WordPress import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
