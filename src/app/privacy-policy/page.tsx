import { LegalPage, type LegalSection } from "../components/LegalPage";
import { createPageMetadata } from "../lib/seo";

export const metadata = createPageMetadata({
  title: "Privacy Policy",
  description: "How News Square handles information when you use this website.",
  path: "/privacy-policy",
});

export const instant = false;

const sections: LegalSection[] = [
  {
    heading: "Information on this website",
    paragraphs: [
      "News Square publishes news stories, categories, tags, and related publication details. You can browse these pages without creating a reader account or submitting personal information.",
      "When you use search, your search terms are sent to this website so it can return matching stories.",
    ],
  },
  {
    heading: "Technical information",
    paragraphs: [
      "The web server and hosting infrastructure may process basic request information, such as your IP address, browser details, and requested page, to deliver and protect the website. Retention and handling of infrastructure logs may also depend on the hosting provider.",
    ],
  },
  {
    heading: "Cookies and dashboard accounts",
    paragraphs: [
      "Public news pages do not require a sign-in. The private dashboard uses an HTTP-only session cookie for authorized administrators. Dashboard accounts and credentials are separate from reader activity and are not used to create public reader profiles.",
    ],
  },
  {
    heading: "External websites and content",
    paragraphs: [
      "News pages may link to third-party websites. Their privacy practices are controlled by those sites, so review their policies before sharing information with them.",
    ],
  },
  {
    heading: "Policy updates and questions",
    paragraphs: [
      "This policy may be updated when website features or data practices change. For privacy questions, use the contact details published through News Square’s official channels.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      introduction="This policy explains what information may be handled when you browse News Square."
      sections={sections}
    />
  );
}
