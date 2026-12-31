import type { Metadata } from "next";
import { siteSocialLinks } from "./site-info";

export const siteName = "News Square";
export const siteDescription =
  "एटा, उत्तर प्रदेश और देश-दुनिया की ताज़ा खबरें, राजनीति, अपराध, शिक्षा, स्वास्थ्य और खेल समाचार पढ़ें।";
const defaultOrigin =
  process.env.NODE_ENV === "production"
    ? "https://newssquare.co.in"
    : "http://localhost:3000";
export const siteOrigin = new URL(
  process.env.APP_ORIGIN?.trim() || defaultOrigin,
).origin;
export const siteBase = new URL(`${siteOrigin}/`);
export const defaultSocialImage = `${siteOrigin}/opengraph-image`;
export const twitterSite = "@Newssquareanant";

export function absoluteSiteUrl(path: string): string {
  return new URL(path, siteBase).toString();
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export const sameAs = siteSocialLinks
  .filter((social) => social.name !== "Facebook")
  .map((social) => social.href);

export function createPageMetadata({
  title,
  description,
  path,
  noindex = false,
}: {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "hi_IN",
      siteName,
      title: `${title} | ${siteName}`,
      description,
      url: path,
      images: [
        {
          url: defaultSocialImage,
          width: 1200,
          height: 630,
          alt: `${siteName} — हिंदी समाचार`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: twitterSite,
      creator: twitterSite,
      title: `${title} | ${siteName}`,
      description,
      images: [defaultSocialImage],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
