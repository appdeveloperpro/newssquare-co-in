import type { Metadata, Viewport } from "next";
import "./globals.css";
import { siteContact } from "./lib/site-info";
import {
  absoluteSiteUrl,
  defaultSocialImage,
  sameAs,
  serializeJsonLd,
  siteBase,
  siteDescription,
  siteName,
  siteOrigin,
  twitterSite,
} from "./lib/seo";

export const metadata: Metadata = {
  metadataBase: siteBase,
  applicationName: siteName,
  title: {
    default: "News Square | हिंदी समाचार",
    template: "%s | News Square",
  },
  description: siteDescription,
  authors: [{ name: "News Square Editorial Team", url: siteOrigin }],
  creator: siteName,
  publisher: siteName,
  category: "news",
  keywords: [
    "News Square",
    "हिंदी समाचार",
    "एटा समाचार",
    "उत्तर प्रदेश समाचार",
    "ताज़ा खबरें",
    "भारत समाचार",
  ],
  openGraph: {
    type: "website",
    locale: "hi_IN",
    siteName,
    title: "News Square | हिंदी समाचार",
    description: siteDescription,
    url: "/",
    images: [
      {
        url: defaultSocialImage,
        width: 1200,
        height: 630,
        alt: "News Square — हिंदी समाचार",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: twitterSite,
    creator: twitterSite,
    title: "News Square | हिंदी समाचार",
    description: siteDescription,
    images: [defaultSocialImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  manifest: "/manifest.webmanifest",
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  themeColor: "#a6262d",
};

const structuredData = serializeJsonLd({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NewsMediaOrganization",
      "@id": `${siteOrigin}/#organization`,
      name: siteName,
      url: siteOrigin,
      logo: {
        "@type": "ImageObject",
        url: absoluteSiteUrl("/icon.svg"),
      },
      sameAs,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Etah",
        addressRegion: "Uttar Pradesh",
        addressCountry: "IN",
      },
      contactPoint: {
        "@type": "ContactPoint",
        telephone: siteContact.phone,
        email: siteContact.email,
        contactType: "news tips and editorial inquiries",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteOrigin}/#website`,
      url: siteOrigin,
      name: siteName,
      inLanguage: "hi-IN",
      publisher: { "@id": `${siteOrigin}/#organization` },
    },
  ],
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hi" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredData }}
        />
        {children}
      </body>
    </html>
  );
}
