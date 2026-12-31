import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsCard } from "../components/NewsCard";
import { SiteFooter, SiteHeader } from "../components/SiteChrome";
import {
  displayTermName,
  getFilterFromSearchParams,
  getNewsPage,
  getTaxonomyTerms,
  newsTermHref,
} from "../lib/news";
import { createPageMetadata } from "../lib/seo";

type NewsSearchParams = Promise<{
  type?: string;
  slug?: string;
  page?: string;
}>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: NewsSearchParams;
}): Promise<Metadata> {
  await connection();
  const params = await searchParams;
  const filter = getFilterFromSearchParams(params.type, params.slug);
  const terms = filter ? await getTaxonomyTerms() : [];
  const currentTerm = filter
    ? terms.find(
        (term) =>
          term.taxonomy === (filter.type === "tag" ? "post_tag" : "category") &&
          term.slug === filter.slug,
      )
    : undefined;
  const title = currentTerm
    ? `${displayTermName(currentTerm.name)} की खबरें`
    : "ताज़ा खबरें";
  const description = currentTerm
    ? `${displayTermName(currentTerm.name)} से जुड़ी ताज़ा खबरें और अपडेट News Square पर पढ़ें।`
    : "News Square पर एटा, उत्तर प्रदेश और देश-दुनिया की ताज़ा हिंदी खबरें पढ़ें।";
  const [pathname, queryString = ""] = (
    currentTerm ? newsTermHref(currentTerm) : "/news"
  ).split("?", 2);
  const search = new URLSearchParams(queryString);
  const pageNumber = Number.parseInt(params.page ?? "1", 10);
  if (Number.isFinite(pageNumber) && pageNumber > 1) {
    search.set("page", String(Math.min(1000, pageNumber)));
  }
  const searchString = search.toString();

  return createPageMetadata({
    title,
    description,
    path: searchString ? `${pathname}?${searchString}` : pathname,
    noindex:
      (filter !== undefined && currentTerm === undefined) ||
      (currentTerm?.taxonomy === "post_tag" && currentTerm.count < 3),
  });
}

async function NewsIndexContent({
  searchParams,
}: {
  searchParams: NewsSearchParams;
}) {
  await connection();
  const params = await searchParams;
  const filter = getFilterFromSearchParams(params.type, params.slug);
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.min(1000, requestedPage))
    : 1;
  const [result, terms] = await Promise.all([
    getNewsPage(page, filter),
    getTaxonomyTerms(),
  ]);
  const latestPosts = result.posts;
  const currentTerm = filter
    ? terms.find(
        (term) =>
          term.taxonomy === (filter.type === "tag" ? "post_tag" : "category") &&
          term.slug === filter.slug,
      )
    : undefined;
  const title = currentTerm
    ? displayTermName(currentTerm.name)
    : "सभी खबरें";
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const categoryTerms = terms.filter((term) => term.taxonomy === "category");
  const tagTerms = terms.filter((term) => term.taxonomy === "post_tag").slice(0, 30);

  function pageHref(nextPage: number) {
    const search = new URLSearchParams();
    if (filter) {
      search.set("type", filter.type);
      search.set("slug", filter.slug);
    }
    search.set("page", String(nextPage));
    return `/news?${search.toString()}`;
  }

  return (
    <div className="news-site">
      <SiteHeader posts={latestPosts} terms={terms} />
      <main className="page-width main-content">
        <div className="section-heading">
          <div>
            <p className="eyebrow">NEWS SQUARE • हिंदी</p>
            <h1>{title}</h1>
          </div>
          <span className="heading-note">{result.total} खबरें</span>
        </div>

        <section className="news-directory" aria-label="खबरों के विषय">
          <div className="term-filter-row">
            <Link
              className={!filter ? "term-filter is-active" : "term-filter"}
              href="/news"
            >
              सभी
            </Link>
            {categoryTerms.map((term) => (
              <Link
                className={
                  filter?.type === "category" && filter.slug === term.slug
                    ? "term-filter is-active"
                    : "term-filter"
                }
                href={newsTermHref(term)}
                key={`category-${term.slug}`}
              >
                {displayTermName(term.name)}
              </Link>
            ))}
          </div>
          {tagTerms.length > 0 && (
            <div className="term-filter-row term-filter-row-tags">
              <span className="term-filter-label">लोकप्रिय टैग</span>
              {tagTerms.map((term) => (
                <Link
                  className={
                    filter?.type === "tag" && filter.slug === term.slug
                      ? "term-filter is-active"
                      : "term-filter"
                  }
                  href={newsTermHref(term)}
                  key={`tag-${term.slug}`}
                >
                  {displayTermName(term.name)}
                </Link>
              ))}
            </div>
          )}
        </section>

        {result.posts.length > 0 ? (
          <div className="news-grid">
            {result.posts.map((post) => (
              <NewsCard key={`${post.source}-${post.id}`} post={post} />
            ))}
          </div>
        ) : (
          <p className="news-empty">इस विषय में अभी कोई प्रकाशित खबर नहीं है।</p>
        )}

        {totalPages > 1 && (
          <nav className="pagination" aria-label="खबरों के पेज">
            {page > 1 && (
              <Link href={pageHref(page - 1)}>← पिछला पेज</Link>
            )}
            <span>
              पेज {page} / {totalPages}
            </span>
            {page < totalPages && (
              <Link href={pageHref(page + 1)}>अगला पेज →</Link>
            )}
          </nav>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

export default function NewsIndex({
  searchParams,
}: {
  searchParams: NewsSearchParams;
}) {
  return (
    <Suspense fallback={<div className="page-width page-loading">खबरें लोड हो रही हैं…</div>}>
      <NewsIndexContent searchParams={searchParams} />
    </Suspense>
  );
}
