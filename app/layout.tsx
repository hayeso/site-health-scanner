import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Answer-Ready — AI SEO & AEO Audit",
  description:
    "Audit any public site for AI-search readiness: technical foundation, content relevance, AEO citability, and AI-drafted fixes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
