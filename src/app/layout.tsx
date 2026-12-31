import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "News Square | हिंदी समाचार",
  description: "देश-दुनिया की खबरें, विश्लेषण और ताज़ा समाचार।",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hi" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
