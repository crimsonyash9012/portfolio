import type { Metadata, Viewport } from "next";
import { Geist, IBM_Plex_Mono } from "next/font/google";
import localFont from "next/font/local";
import { SITE_URL, education, profile, profileLinks } from "@/data/profile";
import { prefsBootScript } from "@/motion/journey-store";
import "@/styles/globals.scss";

// Satoshi (display) + Geist (text) + IBM Plex Mono (labels).
const display = localFont({ src: "./fonts/Satoshi-Variable.woff2", variable: "--font-display", display: "swap", weight: "300 900" });
const body = Geist({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: profile.seo.title, template: `%s | ${profile.name}` },
  description: profile.seo.description,
  applicationName: profile.name,
  authors: [{ name: profile.name, url: SITE_URL }],
  creator: profile.name,
  keywords: [
    "Yash Kumar Gola",
    "Software Engineer",
    "Backend Developer",
    "FastAPI",
    "PostgreSQL",
    "Applied AI",
    "RAG",
    "Delhi Technological University",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: profile.name,
    title: profile.seo.title,
    description: profile.seo.description,
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title: profile.seo.title, description: profile.seo.description },
  robots: { index: true, follow: true },
  icons: { apple: "/favicon2/apple-touch-icon.png" },
  manifest: "/favicon2/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#101619",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  url: SITE_URL,
  jobTitle: profile.role,
  email: `mailto:${profile.email}`,
  address: { "@type": "PostalAddress", addressLocality: "Delhi", addressCountry: "IN" },
  alumniOf: { "@type": "CollegeOrUniversity", name: education.institution },
  knowsAbout: ["Backend systems", "FastAPI", "PostgreSQL", "Distributed processing", "Retrieval-augmented generation", "LLM integration"],
  sameAs: profileLinks.map((l) => l.href),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-motion="on"
      data-view="journey"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: prefsBootScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
