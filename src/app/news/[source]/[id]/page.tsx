import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ShareNews } from "../../../components/ShareNews";
import { SiteFooter, SiteHeader } from "../../../components/SiteChrome";
import {
  displayTermName,
  formatPublishedDate,
  getLatestPosts,
  getNewsPost,
  getTaxonomyTerms,
  newsPostHref,
  newsTermHref,
  truncateText,
} from "../../../lib/news";
import {
  absoluteSiteUrl,
  defaultSocialImage,
  siteName,
  siteOrigin,
  twitterSite,
  serializeJsonLd,
} from "../../../lib/seo";

type ArticleParams = Promise<{ source: string; id: string }>;

async function getArticle(params: ArticleParams) {
  await connection();
  const { source: sourceParam, id: idParam } = await params;
  if (sourceParam !== "wp" && sourceParam !== "wpos") {
    notFound();
  }
  const id = Number.parseInt(idParam, 10);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== idParam) {
    notFound();
  }
  const post = await getNewsPost(sourceParam, id);
  if (!post) {
    notFound();
  }
  return post;
}

export async function generateMetadata({
  params,
}: {
  params: ArticleParams;
}): Promise<Metadata> {
  const post = await getArticle(params);
  const canonical = newsPostHref(post);
  const image = post.imageUrl ?? defaultSocialImage;
  const description = post.excerpt || truncateText(post.title, 100);
  const title = truncateText(post.title, 110);
  return {
    title: post.title,
    description,
    alternates: { canonical },
    authors: [{ name: "News Square Editorial Team", url: siteOrigin }],
    publisher: siteName,
    keywords: [
      ...post.categories.map((term) => displayTermName(term.name)),
      ...post.tags.map((term) => displayTermName(term.name)),
    ],
    openGraph: {
      type: "article",
      locale: "hi_IN",
      siteName,
      title: `${title} | ${siteName}`,
      description,
      url: canonical,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      section: post.categories[0]
        ? displayTermName(post.categories[0].name)
        : undefined,
      tags: post.tags.map((term) => displayTermName(term.name)),
      images: [{ url: image, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      site: twitterSite,
      creator: twitterSite,
      title: `${title} | ${siteName}`,
      description,
      images: [{ url: image, alt: post.title }],
    },
  };
}

async function ArticleContent({ params }: { params: ArticleParams }) {
  const post = await getArticle(params);
  const [latestPosts, terms] = await Promise.all([
    getLatestPosts(12),
    getTaxonomyTerms(),
  ]);
  const articleUrl = absoluteSiteUrl(newsPostHref(post));
  const image = post.imageUrl ?? defaultSocialImage;
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: truncateText(post.title, 110),
    description: post.excerpt || truncateText(post.title, 100),
    image: [image],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: "hi-IN",
    articleSection: post.categories.map((term) => displayTermName(term.name)),
    keywords: post.tags.map((term) => displayTermName(term.name)),
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    author: {
      "@type": "Organization",
      name: siteName,
      url: siteOrigin,
    },
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": `${siteOrigin}/#organization`,
      name: siteName,
      logo: {
        "@type": "ImageObject",
        url: absoluteSiteUrl("/icon.svg"),
      },
    },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "मुखपृष्ठ",
        item: absoluteSiteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "समाचार",
        item: absoluteSiteUrl("/news"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: post.title,
        item: articleUrl,
      },
    ],
  };

  return (
    <div className="news-site">
      <SiteHeader posts={latestPosts} terms={terms} />
      <main className="page-width article-page">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd([articleSchema, breadcrumbSchema]),
          }}
        />
        <Link className="article-back" href="/news">
          ← सभी खबरें
        </Link>
        <article className="news-article">
          <header className="article-header">
            <div className="article-terms">
              {post.categories.map((category) => (
                <Link href={newsTermHref(category)} key={category.slug}>
                  {displayTermName(category.name)}
                </Link>
              ))}
            </div>
            <h1>{post.title}</h1>
            <time dateTime={post.publishedAt}>
              {formatPublishedDate(post.publishedAt)}
            </time>
          </header>
          {post.imageUrl && (
            <div
              className="article-image"
              role="img"
              aria-label={post.title}
              style={{ backgroundImage: `url("${post.imageUrl}")` }}
            />
          )}
          <ShareNews title={post.title} url={articleUrl} />
          <div
            className="article-content"
            dangerouslySetInnerHTML={{ __html: post.content }}
          />
          {post.tags.length > 0 && (
            <div className="article-tags" aria-label="खबर के टैग">
              <span>टैग:</span>
              {post.tags.map((tag) => (
                <Link href={newsTermHref(tag)} key={tag.slug}>
                  {displayTermName(tag.name)}
                </Link>
              ))}
            </div>
          )}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function NewsArticle({ params }: { params: ArticleParams }) {
  return (
    <Suspense fallback={<div className="page-width page-loading">खबर लोड हो रही है…</div>}>
      <ArticleContent params={params} />
    </Suspense>
  );
}
