import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import catalog from "@winkfold/avatars/catalog";
import ThemeProvider from "@/components/theme-provider";
import SiteNav from "@/components/site-nav";
import { getGitHubStars } from "@/lib/github";
import { SITE_URL } from "@/lib/site";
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

const SITE_TITLE = "Winkfold — Animated SVG Avatars for React, RSC & the Web";
const SITE_DESCRIPTION = `${catalog.length} handcrafted animated SVG avatars across Doodles, Blocks, Profiles, Bloom, Stamps, and Pixels. A zero-dependency boring-avatars replacement for React, Server Components, Web Components, and the free URL API.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s · Winkfold",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Winkfold",
    url: SITE_URL,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const githubStars = await getGitHubStars();

  return (
    <html lang="en" className={`${inter.variable} ${quicksand.variable} ${caveat.variable}`} suppressHydrationWarning>
      <head>
        <script
          defer
          src="https://talvess.app/script.js"
          data-website-id="258505f0-8128-4b3f-b26c-6bb30aeeace0"
        />
      </head>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SiteNav initialStars={githubStars} />
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
