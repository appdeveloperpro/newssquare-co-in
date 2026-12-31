import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { prisma } from "./lib/db";
import {
  getPublicUrlSlugs,
  getTaxonomyTerms,
  newsPostHref,
  newsTermHref,
} from "./lib/news";
import { absoluteSiteUrl } from "./lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [posts, terms] = await Promise.all([
    prisma.post.findMany({
      where: { status: "publish" },
      select: { id: true, slug: true, updatedAt: true },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    }),
    getTaxonomyTerms(),
  ]);
  const urlSlugs = await getPublicUrlSlugs(posts);
  const staticPages: MetadataRoute.Sitemap = [
    { url: absoluteSiteUrl("/"), changeFrequency: "hourly", priority: 1 },
    { url: absoluteSiteUrl("/news"), changeFrequency: "hourly", priority: 0.9 },
    { url: absoluteSiteUrl("/contact"), changeFrequency: "monthly", priority: 0.3 },
    {
      url: absoluteSiteUrl("/privacy-policy"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: absoluteSiteUrl("/terms-and-conditions"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: absoluteSiteUrl("/disclaimer"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];
  const articlePages = posts.flatMap((post) => {
    const urlSlug = urlSlugs.get(post.id);
    return urlSlug
      ? [
          {
            url: absoluteSiteUrl(newsPostHref({ urlSlug })),
            lastModified: post.updatedAt,
            changeFrequency: "weekly" as const,
            priority: 0.8,
          },
        ]
      : [];
  });
  const taxonomyPages = terms
    .filter(
      (term) =>
        term.count > 0 &&
        (term.taxonomy === "category" || term.count >= 3),
    )
    .map((term) => ({
      url: absoluteSiteUrl(newsTermHref(term)).replace(/&/g, "&amp;"),
      changeFrequency: "daily" as const,
      priority: 0.6,
    }));

  return [...staticPages, ...articlePages, ...taxonomyPages];
}
