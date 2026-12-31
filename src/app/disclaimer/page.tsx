import { LegalPage, type LegalSection } from "../components/LegalPage";
import { createPageMetadata } from "../lib/seo";

export const metadata = createPageMetadata({
  title: "Disclaimer",
  description: "Important information about News Square news and website content.",
  path: "/disclaimer",
});

export const instant = false;

const sections: LegalSection[] = [
  {
    heading: "General information",
    paragraphs: [
      "News Square publishes news and information for general reading. Website content is not professional, legal, financial, medical, or other specialist advice. Consider qualified advice before making decisions that depend on specialist information.",
    ],
  },
  {
    heading: "Accuracy and updates",
    paragraphs: [
      "We make reasonable efforts to present information accurately, but news can change and errors may occur. We do not guarantee that every article is complete, current, or free of error. Important details should be checked against authoritative sources.",
      "Articles may be corrected or updated when new information becomes available.",
    ],
  },
  {
    heading: "Views and third-party material",
    paragraphs: [
      "Statements and opinions in reports may reflect the people or sources quoted and are not necessarily the views of News Square. External links and third-party material are provided for context; News Square does not control or guarantee them.",
    ],
  },
  {
    heading: "Use of information",
    paragraphs: [
      "You are responsible for how you use information from this website. To raise a correction or other editorial concern, use the contact details published through News Square’s official channels.",
    ],
  },
];

export default function DisclaimerPage() {
  return (
    <LegalPage
      title="Disclaimer"
      introduction="Please read this information before relying on material published on News Square."
      sections={sections}
    />
  );
}
