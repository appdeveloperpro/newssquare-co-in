import assert from "node:assert/strict";
import test from "node:test";
import {
  mapWordPressStatus,
  normalizeWordPressSlug,
  parseLegacyUtcDate,
  parseNullableLegacyUtcDate,
  parseWordPressPublishedAt,
} from "./import-wordpress-utils.mjs";

test("keeps a valid GMT post date", () => {
  assert.equal(
    parseWordPressPublishedAt(
      "2026-12-30 12:34:56",
      "2026-12-30 18:04:56",
      "wp",
      42,
    ).toISOString(),
    "2026-12-30T12:34:56.000Z",
  );
});

test("converts the local WordPress date to UTC when GMT is zero", () => {
  assert.equal(
    parseWordPressPublishedAt(
      "0000-00-00 00:00:00",
      "2026-12-30 18:04:56",
      "wpos",
      42,
    ).toISOString(),
    "2026-12-30T12:34:56.000Z",
  );
});

test("does not silently invent a date when both source dates are invalid", () => {
  assert.throws(
    () => parseWordPressPublishedAt(null, "0000-00-00 00:00:00", "wp", 42),
    /Article wp:42 has no valid WordPress publication date/,
  );
});

test("converts scheduled posts to drafts and preserves supported statuses", () => {
  assert.equal(mapWordPressStatus("future", "wp", 42), "draft");
  assert.equal(mapWordPressStatus("publish", "wp", 42), "publish");
  assert.throws(() => mapWordPressStatus("inherit", "wp", 42), /unsupported/);
});

test("decodes percent-encoded Hindi WordPress slugs before saving", () => {
  assert.equal(
    normalizeWordPressSlug(
      "%e0%a4%9c%e0%a4%a8-%e0%a4%86%e0%a4%b6%e0%a5%80%e0%a4%b0%e0%a5%8d%e0%a4%b5%e0%a4%be%e0%a4%a6",
      "article-42",
    ),
    "जन-आशीर्वाद",
  );
});

test("truncates the decoded slug instead of cutting through encoded characters", () => {
  const slug = normalizeWordPressSlug(encodeURIComponent("क".repeat(200)), "fallback");
  assert.equal(slug, "क".repeat(191));
});

test("parses and validates dashboard timestamps", () => {
  assert.equal(
    parseLegacyUtcDate("2026-12-30 12:34:56", "createdAt").toISOString(),
    "2026-12-30T12:34:56.000Z",
  );
  assert.equal(parseNullableLegacyUtcDate(null, "lastLoginAt"), null);
  assert.throws(
    () => parseLegacyUtcDate("0000-00-00 00:00:00", "createdAt"),
    /createdAt has an invalid timestamp/,
  );
});
