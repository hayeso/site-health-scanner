import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Site Health & Replatforming-Readiness Scanner",
  description:
    "Score any public marketing site on Performance, Technical SEO, Security, and Accessibility — a prioritized replatforming-readiness report.",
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
