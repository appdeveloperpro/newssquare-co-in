import Link from "next/link";
import { NewsSearch } from "./NewsSearch";
import {
  displayTermName,
  newsPostHref,
  newsTermHref,
  type NewsPost,
  type NewsTerm,
} from "../lib/news";
import { siteContact, siteSocialLinks } from "../lib/site-info";

type SiteChromeProps = {
  posts: NewsPost[];
  terms: NewsTerm[];
  initialSearchQuery?: string;
};

export function SiteHeader({
  posts,
  terms,
  initialSearchQuery = "",
}: SiteChromeProps) {
  const categories = terms.filter((term) => term.taxonomy === "category");
  const searchItems = [
    ...posts.slice(0, 12).map((post) => ({
      title: post.title,
      category: post.categories[0]?.name ?? "ताज़ा खबर",
      href: newsPostHref(post),
    })),
    ...terms.slice(0, 40).map((term) => ({
      title: displayTermName(term.name),
      category: term.taxonomy === "post_tag" ? "टैग" : "श्रेणी",
      href: newsTermHref(term),
    })),
  ];

  return (
    <>
      <div className="utility-bar">
        <div className="page-width utility-content">
          <div className="utility-contact">
            <a href={siteContact.phoneHref}>
              <span aria-hidden="true">☎</span>
              {siteContact.phone}
            </a>
            <a href={`mailto:${siteContact.email}`}>
              <span aria-hidden="true">✉</span>
              {siteContact.email}
            </a>
            <span>
              <span aria-hidden="true">⌖</span>
              {siteContact.office}
            </span>
          </div>
          <nav className="utility-social" aria-label="Social links">
            {siteSocialLinks.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Follow News Square on ${social.name}`}
                title={social.name}
              >
                <span aria-hidden="true">{social.icon}</span>
                <span className="utility-social-name">{social.name}</span>
              </a>
            ))}
          </nav>
        </div>
      </div>
      <header className="site-header">
        <div className="page-width masthead">
          <Link className="brand" href="/" aria-label="News Square मुखपृष्ठ">
            <svg
              className="brand-mark"
              viewBox="0 0 44 44"
              aria-hidden="true"
            >
              <rect x="1" y="1" width="42" height="42" rx="11" />
              <path d="M10 32V12h5l14 13.1V12h5v20h-5L15 18.9V32z" />
              <circle cx="36" cy="8" r="4" />
            </svg>
            <span className="brand-copy">
              <span className="brand-name">
                NEWS<span>SQUARE</span>
              </span>
              <span className="brand-tagline">सच की खबर सबसे पहले</span>
            </span>
          </Link>
          <NewsSearch
            key={initialSearchQuery}
            items={searchItems}
            initialQuery={initialSearchQuery}
          />
        </div>
        <nav className="category-nav" aria-label="समाचार श्रेणियां">
          <div className="page-width category-list">
            <Link className="category-home" href="/">
              <span className="category-nav-roll">
                <span>मुखपृष्ठ</span>
                <span aria-hidden="true">मुखपृष्ठ</span>
              </span>
            </Link>
            {categories.map((category) => {
              const label = displayTermName(category.name);
              return (
                <Link key={category.slug} href={newsTermHref(category)}>
                  <span className="category-nav-roll">
                    <span>{label}</span>
                    <span aria-hidden="true">{label}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>
    </>
  );
}

export function SiteFooter() {
  const year = new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  return (
    <footer className="site-footer">
      <div className="page-width footer-content">
        <span>© {year} News Square. All rights reserved.</span>
        <nav className="footer-legal-links" aria-label="Legal information">
          <Link href="/privacy-policy">Privacy Policy</Link>
          <span aria-hidden="true">|</span>
          <Link href="/terms-and-conditions">Terms &amp; Conditions</Link>
          <span aria-hidden="true">|</span>
          <Link href="/disclaimer">Disclaimer</Link>
          <span aria-hidden="true">|</span>
          <Link href="/contact">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
