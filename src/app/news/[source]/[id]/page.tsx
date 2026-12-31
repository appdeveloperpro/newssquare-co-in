import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "../../../components/SiteChrome";
import {
  displayTermName,
  formatPublishedDate,
  getLatestPosts,
  getNewsPost,
  getTaxonomyTerms,
  newsTermHref,
  type NewsSource,
} from "../../../lib/news";

type ArticleParams = Promise<{ source: string; id: string }>;

async function ArticleContent({ params }: { params: ArticleParams }) {
  await connection();
  const { source: sourceParam, id: idParam } = await params;
  if (sourceParam !== "wp" && sourceParam !== "wpos") {
    notFound();
  }
  const id = Number.parseInt(idParam, 10);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== idParam) {
    notFound();
  }

  const source: NewsSource = sourceParam;
  const [post, latestPosts, terms] = await Promise.all([
    getNewsPost(source, id),
    getLatestPosts(12),
    getTaxonomyTerms(),
  ]);
  if (!post) {
    notFound();
  }

  return (
    <div className="news-site">
      <SiteHeader posts={latestPosts} terms={terms} />
      <main className="page-width article-page">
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
