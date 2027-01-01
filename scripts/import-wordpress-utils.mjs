const supportedStatuses = new Set([
  "publish",
  "draft",
  "pending",
  "private",
  "trash",
]);

function decodePercentRuns(value) {
  return value.replace(/(?:%[0-9a-f]{2})+/gi, (encoded) => {
    for (let end = encoded.length; end > 0; end -= 3) {
      try {
        return decodeURIComponent(encoded.slice(0, end));
      } catch {
        continue;
      }
    }
    return "";
  });
}

export function normalizeWordPressSlug(value, fallback) {
  let slug = String(value ?? "").trim();
  for (let depth = 0; depth < 3; depth += 1) {
    const decoded = decodePercentRuns(slug);
    if (
      decoded === slug ||
      decoded.includes("/") ||
      decoded.includes("\\")
    ) {
      break;
    }
    slug = decoded;
  }
  slug = slug.replace(/%(?:[0-9a-f])?$/i, "").normalize("NFC").slice(0, 191);
  return slug || fallback;
}

function parseMysqlDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value) ||
    value.startsWith("0000-")
  ) {
    return null;
  }
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 19) !== value.replace(" ", "T")
    ? null
    : date;
}

export function parseWordPressPublishedAt(gmtValue, localValue, source, id) {
  const gmtDate = parseMysqlDate(gmtValue);
  if (gmtDate) {
    return gmtDate;
  }
  const localDate = parseMysqlDate(localValue);
  if (localDate) {
    return new Date(localDate.getTime() - 330 * 60 * 1000);
  }
  throw new Error(
    `Article ${source}:${id} has no valid WordPress publication date.`,
  );
}

export function parseLegacyUtcDate(value, label) {
  const date = parseMysqlDate(value);
  if (!date) {
    throw new Error(`${label} has an invalid timestamp.`);
  }
  return date;
}

export function parseNullableLegacyUtcDate(value, label) {
  return value === null ? null : parseLegacyUtcDate(value, label);
}

export function mapWordPressStatus(value, source, id) {
  if (value === "future") {
    return "draft";
  }
  if (!supportedStatuses.has(value)) {
    throw new Error(
      `Article ${source}:${id} has unsupported WordPress status "${value}".`,
    );
  }
  return value;
}
