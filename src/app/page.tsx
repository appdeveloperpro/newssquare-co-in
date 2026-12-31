import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HeroSlider } from "./components/HeroSlider";
import { BannerSlider } from "./components/BannerSlider";
import { NewsCard } from "./components/NewsCard";
import { SiteFooter, SiteHeader } from "./components/SiteChrome";
import { createPageMetadata, siteDescription } from "./lib/seo";
import {
  displayTermName,
  formatPublishedDate,
  getCategoryPosts,
  getHotelBannerSlides,
  getLatestPosts,
  getTaxonomyTerms,
  newsPostHref,
  newsTermHref,
  truncateText,
  type NewsPost,
} from "./lib/news";

export const metadata = createPageMetadata({
  title: "हिंदी समाचार",
  description: siteDescription,
  path: "/",
});

const homepageTopics = [
  { slug: "political-news", eyebrow: "नीति और नेतृत्व", title: "राजनीति" },
  { slug: "crime-news", eyebrow: "कानून-व्यवस्था", title: "अपराध" },
  { slug: "education-news", eyebrow: "स्कूल और शिक्षा", title: "शिक्षा" },
  { slug: "health-news", eyebrow: "सेहत से जुड़ी खबरें", title: "स्वास्थ्य" },
  { slug: "sports-news", eyebrow: "खेल जगत", title: "खेल" },
] as const;

function heroSlides(posts: NewsPost[]) {
  return posts.map((post) => ({
    id: `${post.source}-${post.id}`,
    category: post.categories[0]?.name ?? "ताज़ा खबर",
    title: truncateText(post.title, 52),
    description: post.excerpt,
    href: newsPostHref(post),
    image: post.imageUrl,
    imageDescription: post.title,
  }));
}

async function HomeContent() {
  await connection();
  const [posts, terms, hotelBanners] = await Promise.all([
    getLatestPosts(12),
    getTaxonomyTerms(),
    getHotelBannerSlides(),
  ]);
  const featuredPosts = posts.slice(0, 4);
  const sidePosts = posts.slice(4, 7);
  const latestPosts = posts.slice(7);
  const categories = terms.filter((term) => term.taxonomy === "category");
  const tags = terms.filter((term) => term.taxonomy === "post_tag").slice(0, 12);
  const existingPostIds = posts.map((post) => post.id);
  const topicCandidates = await Promise.all(
    homepageTopics.map(async (topic) => {
      const term = categories.find((category) => category.slug === topic.slug);
      if (!term || term.count === 0) {
        return null;
      }
      return {
        ...topic,
        term,
        posts: await getCategoryPosts(topic.slug, 8, existingPostIds),
      };
    }),
  );
  const usedPostIds = new Set(existingPostIds);
  const topicSections = topicCandidates.flatMap((topic) => {
    if (!topic) {
      return [];
    }
    const sectionPosts = topic.posts
      .filter((post) => !usedPostIds.has(post.id))
      .slice(0, 3);
    sectionPosts.forEach((post) => usedPostIds.add(post.id));
    return sectionPosts.length > 0 ? [{ ...topic, posts: sectionPosts }] : [];
  });

  return (
    <div className="news-site">
      <SiteHeader posts={posts} terms={terms} />
      <main id="top" className="page-width main-content">
        <div className="section-heading">
          <div>
            <p className="eyebrow">बड़ी खबरें, साफ़ नज़र</p>
            <h1>आज की सुर्खियां</h1>
          </div>
          <Link className="heading-note" href="/news">
            सभी खबरें देखें ↗
          </Link>
        </div>

        <section className="lead-grid" aria-label="प्रमुख खबरें">
          {featuredPosts.length > 0 ? (
            <HeroSlider slides={heroSlides(featuredPosts)} />
          ) : (
            <div className="empty-hero">
              <p className="eyebrow">NEWS SQUARE</p>
              <h2>खबरें जल्द ही यहां दिखाई देंगी।</h2>
            </div>
          )}
          <div className="side-stories">
            <div className="side-heading">
              <h2>नज़र में</h2>
              <span>ताज़ा</span>
            </div>
            {sidePosts.map((post) => (
              <article className="side-story" key={`${post.source}-${post.id}`}>
                <Link
                  className={`story-image side-image${post.imageUrl ? " has-image" : ""}`}
                  href={newsPostHref(post)}
                  aria-label={post.title}
                  style={
                    post.imageUrl
                      ? { backgroundImage: `url("${post.imageUrl}")` }
                      : undefined
                  }
                />
                <div className="side-copy">
                  <span className="story-category">
                    {post.categories[0]?.name ?? "ताज़ा खबर"}
                  </span>
                  <h3>
                    <Link href={newsPostHref(post)}>{post.title}</Link>
                  </h3>
                  <p>{formatPublishedDate(post.publishedAt)}</p>
                </div>
                <Link
                  className="side-arrow"
                  href={newsPostHref(post)}
                  aria-label={`पढ़ें: ${post.title}`}
                >
                  ↗
                </Link>
              </article>
            ))}
            {posts.length === 0 && (
              <p className="news-empty">अभी कोई प्रकाशित खबर उपलब्ध नहीं है।</p>
            )}
          </div>
        </section>

        <section
          id="top-news-banners"
          className="topic-banner-layout"
          aria-label="Top news and featured banners"
        >
          <aside className="topic-sidebar">
            <div className="topic-sidebar-heading">
              <p className="eyebrow">EXPLORE BY CATEGORY</p>
              <h2>Top News</h2>
            </div>
            <nav className="topic-sidebar-list" aria-label="समाचार श्रेणियां">
              {categories.slice(0, 14).map((category) => (
                <Link
                  className="topic-sidebar-link"
                  href={newsTermHref(category)}
                  key={category.slug}
                >
                  <span>{displayTermName(category.name)}</span>
                  <span className="topic-sidebar-count">
                    {category.count.toLocaleString("hi-IN")}
                  </span>
                </Link>
              ))}
            </nav>
          </aside>
          <BannerSlider slides={hotelBanners} />
        </section>

        <section id="latest" className="latest-section">
          <div className="latest-title">
            <div>
              <p className="eyebrow">आपकी रुचि, आपकी खबर</p>
              <h2>ताज़ा खबरें</h2>
            </div>
            <Link className="latest-counter" href="/news">
              सभी खबरें <span>↗</span>
            </Link>
          </div>
          {latestPosts.length > 0 ? (
            <div className="news-grid latest-news-grid">
              {latestPosts.map((post) => (
                <NewsCard
                  key={`${post.source}-${post.id}`}
                  post={post}
                  horizontal
                />
              ))}
            </div>
          ) : (
            <p className="news-empty">और खबरें जल्द ही यहां दिखाई देंगी।</p>
          )}
        </section>

        {topicSections.map((section) => (
          <section
            className="latest-section"
            key={section.slug}
            aria-labelledby={`home-topic-${section.slug}`}
          >
            <div className="latest-title">
              <div>
                <p className="eyebrow">{section.eyebrow}</p>
                <h2 id={`home-topic-${section.slug}`}>
                  {section.title} की खबरें
                </h2>
              </div>
              <Link
                className="latest-counter"
                href={newsTermHref(section.term)}
              >
                सभी खबरें <span>↗</span>
              </Link>
            </div>
            <div className="news-grid">
              {section.posts.map((post) => (
                <NewsCard
                  key={`${post.source}-${post.id}`}
                  post={post}
                />
              ))}
            </div>
          </section>
        ))}

        <section className="latest-section">
          <div className="latest-title">
            <div>
              <p className="eyebrow">विषय के अनुसार</p>
              <h2>श्रेणियां और टैग</h2>
            </div>
            <span className="latest-counter">NEWS SQUARE • हिंदी</span>
          </div>
          <div className="topic-grid">
            {[...categories, ...tags].map((term, index) => (
              <Link
                className="topic-card"
                href={newsTermHref(term)}
                key={`${term.taxonomy}-${term.slug}`}
              >
                <span className="topic-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="topic-name">{displayTermName(term.name)}</span>
                <span className="topic-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            ))}
            {terms.length === 0 && (
              <p className="news-empty">श्रेणियां और टैग उपलब्ध नहीं हैं।</p>
            )}
          </div>
        </section>

        <section className="home-about-strip" aria-labelledby="home-about-title">
          <div className="home-about-copy">
            <p className="eyebrow">NEWS SQUARE • हिंदी</p>
            <h2 id="home-about-title">स्थानीय खबरों से राष्ट्रीय सुर्खियों तक</h2>
            <p>ताज़ा खबरें, स्थानीय अपडेट और विषयवार समाचार — सब एक जगह।</p>
          </div>
          <div className="home-about-actions">
            <Link href="/news">सभी खबरें देखें <span aria-hidden="true">↗</span></Link>
            <Link href="/contact">संपर्क करें</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="page-width page-loading">खबरें लोड हो रही हैं…</div>}>
      <HomeContent />
    </Suspense>
  );
}
