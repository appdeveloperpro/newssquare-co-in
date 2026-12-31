import Link from "next/link";
import { connection } from "next/server";
import { ContactForm } from "../components/ContactForm";
import { SiteFooter, SiteHeader } from "../components/SiteChrome";
import { getLatestPosts, getTaxonomyTerms } from "../lib/news";
import { createPageMetadata } from "../lib/seo";
import { siteContact, siteSocialLinks } from "../lib/site-info";

export const metadata = createPageMetadata({
  title: "संपर्क करें",
  description:
    "News Square से खबर, विज्ञापन या संपादकीय सुझाव के लिए संपर्क करें।",
  path: "/contact",
});

export const instant = false;

const contactDetails = [
  {
    icon: "☎",
    label: "Phone",
    value: siteContact.phone,
    href: siteContact.phoneHref,
  },
  {
    icon: "✉",
    label: "Email",
    value: siteContact.email,
    href: `mailto:${siteContact.email}`,
  },
  {
    icon: "⌖",
    label: "Office",
    value: siteContact.office,
  },
  {
    icon: "◷",
    label: "Working hours",
    value: siteContact.workingHours,
  },
];

export default async function ContactPage() {
  await connection();
  const [posts, terms] = await Promise.all([
    getLatestPosts(12),
    getTaxonomyTerms(),
  ]);

  return (
    <div className="news-site contact-page">
      <SiteHeader posts={posts} terms={terms} />
      <main className="page-width contact-main">
        <nav className="contact-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">Contact</span>
        </nav>
        <div className="contact-layout">
          <section className="contact-info-card">
            <p className="eyebrow">CONTACT US</p>
            <h1>Talk to News Square</h1>
            <p className="contact-intro">
              Have a news tip, advertising inquiry, or editorial request? Send
              us a message and our team will get back to you.
            </p>
            <h2>Contact details</h2>
            <div className="contact-details-list">
              {contactDetails.map((detail) => (
                <div className="contact-detail" key={detail.label}>
                  <span className="contact-detail-icon" aria-hidden="true">
                    {detail.icon}
                  </span>
                  <div>
                    <strong>{detail.label}</strong>
                    {detail.href ? (
                      <a href={detail.href}>{detail.value}</a>
                    ) : (
                      <span>{detail.value}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <h2 className="contact-social-heading">Follow us</h2>
            <nav className="contact-social-links" aria-label="Social links">
              {siteSocialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow News Square on ${social.name}`}
                >
                  <span aria-hidden="true">{social.icon}</span>
                  {social.name}
                </a>
              ))}
            </nav>
          </section>
          <section className="contact-form-card">
            <div className="contact-form-heading">
              <p className="eyebrow">WE’RE LISTENING</p>
              <h2>Send us a message</h2>
              <p>
                Submitting opens your email app. Your message is sent when you
                press Send there.
              </p>
            </div>
            <ContactForm />
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
