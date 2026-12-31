import "server-only";

import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type { NewsSource, NewsTaxonomy } from "./news";
import { pool } from "./db";
import { recordAdminEventOnConnection } from "./admin-events";

export { pool };

export type AdminPost = {
  id: number;
  source: NewsSource;
  title: string;
  slug: string;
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
  status: "publish" | "draft" | "pending" | "private";
  terms: AdminTerm[];
  assignedCategoryIds: number[];
  assignedTags: string[];
};

type EditableTaxonomy = Extract<NewsTaxonomy, "category" | "post_tag">;

type PostRow = RowDataPacket & AdminPost;
type EditorRow = RowDataPacket & {
  id: number;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  status: string;
};
type TermRow = RowDataPacket & AdminTerm;
type AssignedTagRow = RowDataPacket & { name: string };
type CountRow = RowDataPacket & { total: number };

const sources: NewsSource[] = ["wp", "wpos"];

function formatMysqlDate(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  const year = part("year");
  const month = part("month");
  const day = part("day");
  const hour = part("hour");
  const minute = part("minute");
  const second = part("second");
  if (!year || !month || !day || !hour || !minute || !second) {
    throw new Error("The post date could not be formatted for the database.");
  }
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

function assertSource(source: string): asserts source is NewsSource {
  if (source !== "wp" && source !== "wpos") {
    throw new Error("Unsupported WordPress content source.");
  }
}

async function findOrCreateTerm(
  connection: PoolConnection,
  source: NewsSource,
  name: string,
  taxonomy: EditableTaxonomy,
): Promise<number | null> {
  const slug = name
    .normalize("NFKC")
    .toLocaleLowerCase("hi")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
  if (!slug) {
    return null;
  }
  const [termRows] = await connection.execute<RowDataPacket[]>(
    `SELECT taxonomy.term_taxonomy_id
     FROM ${source}_terms term
     JOIN ${source}_term_taxonomy taxonomy ON taxonomy.term_id = term.term_id
     WHERE term.slug = ? AND taxonomy.taxonomy = ?
     LIMIT 1`,
    [slug, taxonomy],
  );
  if (termRows[0]) {
    return Number(termRows[0].term_taxonomy_id);
  }

  const [insertedTerm] = await connection.execute(
    `INSERT INTO ${source}_terms (name, slug, term_group) VALUES (?, ?, 0)`,
    [name.slice(0, 200), slug],
  );
  if (!("insertId" in insertedTerm)) {
    throw new Error(`The ${taxonomy === "category" ? "category" : "tag"} could not be created.`);
  }
  const [insertedTaxonomy] = await connection.execute(
    `INSERT INTO ${source}_term_taxonomy
     (term_id, taxonomy, description, parent, count) VALUES (?, ?, '', 0, 0)`,
    [Number(insertedTerm.insertId), taxonomy],
  );
  if (!("insertId" in insertedTaxonomy)) {
    throw new Error(`The ${taxonomy === "category" ? "category" : "tag"} taxonomy could not be created.`);
  }
  return Number(insertedTaxonomy.insertId);
}

export async function getDashboardStats() {
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT 'published' AS metric, SUM(total) AS total FROM (
      SELECT COUNT(*) AS total FROM wp_posts WHERE post_type = 'post' AND post_status = 'publish'
      UNION ALL
      SELECT COUNT(*) AS total FROM wpos_posts WHERE post_type = 'post' AND post_status = 'publish'
    ) published_posts
    UNION ALL
    SELECT 'drafts' AS metric, SUM(total) AS total FROM (
      SELECT COUNT(*) AS total FROM wp_posts WHERE post_type = 'post' AND post_status = 'draft'
      UNION ALL
      SELECT COUNT(*) AS total FROM wpos_posts WHERE post_type = 'post' AND post_status = 'draft'
    ) draft_posts
    UNION ALL
    SELECT 'categories' AS metric, COUNT(*) AS total FROM (
      SELECT term_id FROM wp_term_taxonomy WHERE taxonomy = 'category'
      UNION ALL
      SELECT term_id FROM wpos_term_taxonomy WHERE taxonomy = 'category'
    ) categories
    UNION ALL
    SELECT 'tags' AS metric, COUNT(*) AS total FROM (
      SELECT term_id FROM wp_term_taxonomy WHERE taxonomy = 'post_tag'
      UNION ALL
      SELECT term_id FROM wpos_term_taxonomy WHERE taxonomy = 'post_tag'
    ) tags
  `);
  return Object.fromEntries(
    rows.map((row) => [String(row.metric), Number(row.total)]),
  ) as Record<"published" | "drafts" | "categories" | "tags", number>;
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
  const statusClause =
    status === "all" ? "" : "AND post.post_status = ?";
  const searchClause = search
    ? "AND (post.post_title LIKE ? OR post.post_name LIKE ?)"
    : "";
  const values = sources.flatMap(() => [
    ...(status === "all" ? [] : [status]),
    ...(search ? [`%${search}%`, `%${search}%`] : []),
  ]);
  const union = sources
    .map(
      (source) => `
        SELECT post.ID AS id, '${source}' AS source, post.post_title AS title,
          post.post_name AS slug, post.post_status AS status,
          DATE_FORMAT(
            CASE
              WHEN post.post_date_gmt = '0000-00-00 00:00:00'
                THEN DATE_SUB(post.post_date, INTERVAL 330 MINUTE)
              ELSE post.post_date_gmt
            END,
            '%Y-%m-%dT%H:%i:%sZ'
          ) AS publishedAt,
          COALESCE((
            SELECT GROUP_CONCAT(term.name ORDER BY term.name SEPARATOR ', ')
            FROM ${source}_term_relationships relationship
            JOIN ${source}_term_taxonomy taxonomy
              ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
            JOIN ${source}_terms term ON term.term_id = taxonomy.term_id
            WHERE relationship.object_id = post.ID AND taxonomy.taxonomy = 'category'
          ), '') AS categories
        FROM ${source}_posts post
        WHERE post.post_type = 'post'
          AND post.post_status <> 'auto-draft'
          ${statusClause}
          ${searchClause}
      `,
    )
    .join(" UNION ALL ");
  const [postRows, countRows] = await Promise.all([
    pool.query<PostRow[]>(
      `SELECT * FROM (${union}) combined
       ORDER BY publishedAt DESC LIMIT ? OFFSET ?`,
      [...values, pageSize, (page - 1) * pageSize],
    ),
    pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total FROM (${union}) combined`,
      values,
    ),
  ]);
  return {
    posts: postRows[0].map((post) => ({
      ...post,
      id: Number(post.id),
      publishedAt: String(post.publishedAt),
    })),
    total: Number(countRows[0][0].total),
  };
}

export async function getAdminPostEditor(
  source: NewsSource,
  id?: number,
): Promise<AdminPostEditorData> {
  assertSource(source);
  const [termRows] = await pool.query<TermRow[]>(
    `SELECT term.term_id AS id, term.name, term.slug, taxonomy.taxonomy
     FROM ${source}_terms term
     JOIN ${source}_term_taxonomy taxonomy ON taxonomy.term_id = term.term_id
     WHERE taxonomy.taxonomy IN ('category', 'post_tag')
     ORDER BY taxonomy.taxonomy, term.name`,
  );
  const terms = termRows.map((term) => ({
    ...term,
    id: Number(term.id),
  }));
  const empty: AdminPostEditorData = {
    id: null,
    source,
    title: "",
    slug: "",
    content: "",
    excerpt: "",
    status: "draft",
    terms,
    assignedCategoryIds: [],
    assignedTags: [],
  };
  if (!id) {
    return empty;
  }

  const [postRows] = await pool.query<EditorRow[]>(
    `SELECT ID AS id, post_title AS title, post_name AS slug,
       post_content AS content, post_excerpt AS excerpt, post_status AS status
     FROM ${source}_posts
     WHERE ID = ? AND post_type = 'post' AND post_status <> 'trash'
     LIMIT 1`,
    [id],
  );
  const post = postRows[0];
  if (!post) {
    throw new Error("This post could not be found or has been moved to trash.");
  }
  const [assignedRows] = await pool.query<RowDataPacket[]>(
    `SELECT term.term_id AS id, taxonomy.taxonomy
     FROM ${source}_term_relationships relationship
     JOIN ${source}_term_taxonomy taxonomy
       ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
     JOIN ${source}_terms term ON term.term_id = taxonomy.term_id
     WHERE relationship.object_id = ?
       AND taxonomy.taxonomy IN ('category', 'post_tag')`,
    [id],
  );
  const [tagRows] = await pool.query<AssignedTagRow[]>(
    `SELECT term.name
     FROM ${source}_term_relationships relationship
     JOIN ${source}_term_taxonomy taxonomy
       ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
     JOIN ${source}_terms term ON term.term_id = taxonomy.term_id
     WHERE relationship.object_id = ? AND taxonomy.taxonomy = 'post_tag'
     ORDER BY term.name`,
    [id],
  );

  return {
    ...empty,
    id: Number(post.id),
    title: post.title,
    slug: post.slug,
    content: post.content,
    excerpt: post.excerpt,
    status:
      post.status === "publish" ||
      post.status === "pending" ||
      post.status === "private"
        ? post.status
        : "draft",
    assignedCategoryIds: assignedRows
      .filter((term) => term.taxonomy === "category")
      .map((term) => Number(term.id)),
    assignedTags: tagRows.map((term) => term.name),
  };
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
    status: "publish" | "draft" | "pending" | "private";
    categoryIds: number[];
    categoryNames: string[];
    tags: string[];
  },
): Promise<number> {
  assertSource(source);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    let postId = id;
    const now = new Date();
    const mysqlLocalDate = formatMysqlDate(now, "Asia/Kolkata");
    const mysqlGmtDate = formatMysqlDate(now, "UTC");
    if (postId) {
      const [existingPost] = await connection.execute<RowDataPacket[]>(
        `SELECT ID FROM ${source}_posts
         WHERE ID = ? AND post_type = 'post' AND post_status <> 'trash'
         LIMIT 1`,
        [postId],
      );
      if (!existingPost[0]) {
        throw new Error("The post was not found or is in trash.");
      }
      await connection.execute(
        `UPDATE ${source}_posts
         SET post_title = ?, post_name = ?, post_content = ?, post_excerpt = ?,
             post_status = ?, post_modified = ?, post_modified_gmt = ?
         WHERE ID = ? AND post_type = 'post' AND post_status <> 'trash'`,
        [
          input.title,
          input.slug,
          input.content,
          input.excerpt,
          input.status,
          mysqlLocalDate,
          mysqlGmtDate,
          postId,
        ],
      );
    } else {
      const [result] = await connection.execute(
        `INSERT INTO ${source}_posts
         (post_author, post_date, post_date_gmt, post_content, post_title,
          post_excerpt, post_status, comment_status, ping_status, post_name,
          post_modified, post_modified_gmt, post_type)
         VALUES (0, ?, ?, ?, ?, ?, ?, 'closed', 'closed', ?, ?, ?, 'post')`,
        [
          mysqlLocalDate,
          mysqlGmtDate,
          input.content,
          input.title,
          input.excerpt,
          input.status,
          input.slug,
          mysqlLocalDate,
          mysqlGmtDate,
        ],
      );
      if (!("insertId" in result)) {
        throw new Error("The new post could not be created.");
      }
      postId = Number(result.insertId);
    }

    const [existingTerms] = await connection.execute<RowDataPacket[]>(
      `SELECT taxonomy.term_taxonomy_id
       FROM ${source}_term_relationships relationship
       JOIN ${source}_term_taxonomy taxonomy
         ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
       WHERE relationship.object_id = ?
         AND taxonomy.taxonomy IN ('category', 'post_tag')`,
      [postId],
    );
    if (existingTerms.length > 0) {
      const placeholders = existingTerms.map(() => "?").join(", ");
      await connection.execute(
        `DELETE FROM ${source}_term_relationships
         WHERE object_id = ? AND term_taxonomy_id IN (${placeholders})`,
        [postId, ...existingTerms.map((term) => Number(term.term_taxonomy_id))],
      );
    }

    const selectedCategoryIds = [...new Set(input.categoryIds)];
    for (const termId of selectedCategoryIds) {
      const [categoryRows] = await connection.execute<RowDataPacket[]>(
        `SELECT term_taxonomy_id FROM ${source}_term_taxonomy
         WHERE term_id = ? AND taxonomy = 'category' LIMIT 1`,
        [termId],
      );
      if (categoryRows[0]) {
        await connection.execute(
          `INSERT INTO ${source}_term_relationships
           (object_id, term_taxonomy_id, term_order) VALUES (?, ?, 0)`,
          [postId, Number(categoryRows[0].term_taxonomy_id)],
        );
      }
    }

    const newCategories = [
      ...new Set(
        input.categoryNames.map((name) => name.trim()).filter(Boolean),
      ),
    ].slice(0, 25);
    for (const name of newCategories) {
      const termTaxonomyId = await findOrCreateTerm(
        connection,
        source,
        name,
        "category",
      );
      if (termTaxonomyId !== null) {
        await connection.execute(
          `INSERT INTO ${source}_term_relationships
           (object_id, term_taxonomy_id, term_order) VALUES (?, ?, 0)`,
          [postId, termTaxonomyId],
        );
      }
    }

    const selectedTags = [
      ...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean)),
    ].slice(0, 25);
    for (const name of selectedTags) {
      const termTaxonomyId = await findOrCreateTerm(
        connection,
        source,
        name,
        "post_tag",
      );
      if (termTaxonomyId !== null) {
        await connection.execute(
          `INSERT INTO ${source}_term_relationships
           (object_id, term_taxonomy_id, term_order) VALUES (?, ?, 0)`,
          [postId, termTaxonomyId],
        );
      }
    }

    const affectedTaxonomyIds = new Set(
      existingTerms.map((term) => Number(term.term_taxonomy_id)),
    );
    const [currentTerms] = await connection.execute<RowDataPacket[]>(
      `SELECT relationship.term_taxonomy_id
       FROM ${source}_term_relationships relationship
       WHERE relationship.object_id = ?`,
      [postId],
    );
    for (const term of currentTerms) {
      affectedTaxonomyIds.add(Number(term.term_taxonomy_id));
    }
    for (const termTaxonomyId of affectedTaxonomyIds) {
      await connection.execute(
        `UPDATE ${source}_term_taxonomy taxonomy
         SET taxonomy.count = (
           SELECT COUNT(*) FROM ${source}_term_relationships relationship
           JOIN ${source}_posts post ON post.ID = relationship.object_id
           WHERE relationship.term_taxonomy_id = taxonomy.term_taxonomy_id
             AND post.post_type = 'post' AND post.post_status = 'publish'
         )
         WHERE taxonomy.term_taxonomy_id = ?`,
        [termTaxonomyId],
      );
    }
    await recordAdminEventOnConnection(connection, {
      actorId,
      action: id ? "content.updated" : "content.created",
      entityType: "content",
      entityId: postId,
      summary: `${id ? "Updated" : "Created"} “${input.title}”.`,
      details: { source, status: input.status },
      href: `/admin/posts/${source}/${postId}`,
    });
    await connection.commit();
    return postId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function moveAdminPostToTrash(
  actorId: number,
  source: NewsSource,
  id: number,
): Promise<void> {
  assertSource(source);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [terms] = await connection.execute<RowDataPacket[]>(
      `SELECT taxonomy.term_taxonomy_id
       FROM ${source}_term_relationships relationship
       JOIN ${source}_term_taxonomy taxonomy
         ON taxonomy.term_taxonomy_id = relationship.term_taxonomy_id
       WHERE relationship.object_id = ?
         AND taxonomy.taxonomy IN ('category', 'post_tag')`,
      [id],
    );
    const [result] = await connection.execute(
      `UPDATE ${source}_posts SET post_status = 'trash'
       WHERE ID = ? AND post_type = 'post' AND post_status <> 'trash'`,
      [id],
    );
    if (!("affectedRows" in result) || result.affectedRows !== 1) {
      throw new Error("The post could not be moved to trash.");
    }
    for (const term of terms) {
      await connection.execute(
        `UPDATE ${source}_term_taxonomy taxonomy
         SET taxonomy.count = (
           SELECT COUNT(*) FROM ${source}_term_relationships relationship
           JOIN ${source}_posts post ON post.ID = relationship.object_id
           WHERE relationship.term_taxonomy_id = taxonomy.term_taxonomy_id
             AND post.post_type = 'post' AND post.post_status = 'publish'
         )
         WHERE taxonomy.term_taxonomy_id = ?`,
        [Number(term.term_taxonomy_id)],
      );
    }
    await recordAdminEventOnConnection(connection, {
      actorId,
      action: "content.trashed",
      entityType: "content",
      entityId: id,
      summary: "Moved an article to trash.",
      details: { source },
      href: "/admin/posts?status=trash",
    });
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function restoreAdminPostFromTrash(
  actorId: number,
  source: NewsSource,
  id: number,
): Promise<void> {
  assertSource(source);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `UPDATE ${source}_posts
       SET post_status = 'draft', post_modified = NOW(), post_modified_gmt = UTC_TIMESTAMP()
       WHERE ID = ? AND post_type = 'post' AND post_status = 'trash'`,
      [id],
    );
    if (!("affectedRows" in result) || result.affectedRows !== 1) {
      throw new Error("The trashed post could not be restored.");
    }
    await recordAdminEventOnConnection(connection, {
      actorId,
      action: "content.restored",
      entityType: "content",
      entityId: id,
      summary: "Restored an article as a draft.",
      details: { source },
      href: `/admin/posts/${source}/${id}`,
    });
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
