import { LegalPage, type LegalSection } from "../components/LegalPage";
import { createPageMetadata } from "../lib/seo";

export const metadata = createPageMetadata({
  title: "Terms & Conditions",
  description: "Terms for accessing and using the News Square website.",
  path: "/terms-and-conditions",
});

export const instant = false;

const sections: LegalSection[] = [
  {
    heading: "Using this website",
    paragraphs: [
      "By accessing News Square, you agree to use the website lawfully and in a way that does not disrupt the website or prevent others from using it.",
    ],
    items: [
      "Do not attempt to gain unauthorized access to the website, its dashboard, or its systems.",
      "Do not misuse, alter, or misrepresent the website’s content or identity.",
      "Do not use automated methods in a way that overloads or interferes with the website.",
    ],
  },
  {
    heading: "News and other content",
    paragraphs: [
      "News Square provides articles and related material for general information. Content may be corrected, updated, moved, or removed as editorial needs require.",
      "Unless otherwise identified, rights in original News Square material belong to its respective rights holders. Third-party content, marks, and materials remain subject to their owners’ rights. Do not reproduce or redistribute material without permission where permission is required.",
    ],
  },
  {
    heading: "Availability and external links",
    paragraphs: [
      "We aim to keep the website available, but uninterrupted access is not guaranteed. Links to external websites are provided for convenience; News Square does not control those websites or their content.",
    ],
  },
  {
    heading: "Changes to these terms",
    paragraphs: [
      "These terms may be revised as the website changes. Continued use of the website after an update means you are using it under the revised terms. For questions, use the contact details published through News Square’s official channels.",
    ],
  },
];

export default function TermsAndConditionsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      introduction="These terms apply when you access or use the News Square website."
      sections={sections}
    />
  );
}
