import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import catalog from "@winkfold/avatars/catalog";
import { PACKS } from "@/lib/avatar-packs";
import ThemeProvider from "@/components/theme-provider";
import SiteNav from "@/components/site-nav";
import TracwellAnalytics from "@/components/tracwell-analytics";
import { getGitHubStars } from "@/lib/github-stars";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import { AUTHOR_NAME, AUTHOR_URL, SITE_NAME, SITE_URL, X_HANDLE } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
  display: "optional",
});

// Subset of Caveat 2.000 for the fixed GitHub hint. Regenerate if its copy changes.
const caveat = localFont({
  src: "./fonts/caveat-hint.woff2",
  weight: "600",
  variable: "--font-hand",
  display: "swap",
});

const quicksand = localFont({
  src: "../node_modules/@fontsource-variable/quicksand/files/quicksand-latin-wght-normal.woff2",
  weight: "300 700",
  variable: "--font-quicksand",
  display: "optional",
});

const SITE_TITLE = "Winkfold - Animated SVG Avatars for React, RSC & the Web";
const SITE_DESCRIPTION = `${catalog.length} handcrafted animated SVG avatars across ${PACKS.length} packs. A zero-dependency boring-avatars replacement for React, Server Components, Web Components, and the free URL API.`;

const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  authors: [{ name: AUTHOR_NAME, url: AUTHOR_URL }],
  creator: AUTHOR_NAME,
  publisher: SITE_NAME,
  category: "developer tools",
  title: {
    default: SITE_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "animated svg avatars",
    "react avatar library",
    "boring-avatars alternative",
    "deterministic svg avatars",
    "nextjs server components avatars",
    "free avatar url api",
    "web component avatars",
    "zero dependency avatars",
  ],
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
  ...(googleSiteVerification ? { verification: { google: googleSiteVerification } } : {}),
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    url: SITE_URL,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    creator: X_HANDLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const githubStars = await getGitHubStars();

  return (
    <html lang="en" className={`${inter.variable} ${quicksand.variable} ${caveat.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
        >
          <SiteNav initialStars={githubStars} />
          {children}
        </ThemeProvider>
        <TracwellAnalytics />
        <script defer src="https://analytics.mighthelp.org/script.js" data-site="3uh4bso3xx" />
      </body>
    </html>
  );
}
