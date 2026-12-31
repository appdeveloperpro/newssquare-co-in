import { connection } from "next/server";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { getLatestPosts, getTaxonomyTerms } from "../lib/news";

export type LegalSection = {
  heading: string;
  paragraphs: string[];
  items?: string[];
};

export async function LegalPage({
  title,
  introduction,
  sections,
}: {
  title: string;
  introduction: string;
  sections: LegalSection[];
}) {
  await connection();
  const [posts, terms] = await Promise.all([
    getLatestPosts(12),
    getTaxonomyTerms(),
  ]);
  const updated = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  return (
    <div className="news-site">
      <SiteHeader posts={posts} terms={terms} />
      <main className="page-width legal-main">
        <article className="legal-document">
          <p className="eyebrow">NEWS SQUARE · WEBSITE INFORMATION</p>
          <h1>{title}</h1>
          <p className="legal-introduction">{introduction}</p>
          <p className="legal-updated">Last updated: {updated}</p>
          {sections.map((section) => (
            <section className="legal-section" key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.items && (
                <ul>
                  {section.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
            </section>
          ))}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
