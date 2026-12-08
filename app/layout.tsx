import type { Metadata } from "next";
import { Caveat, Inter } from "next/font/google";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import ThemeProvider from "@/components/theme-provider";
import SiteNav from "@/components/site-nav";
import { getGitHubStars } from "@/lib/github";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
  display: "optional",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-hand",
  display: "swap",
});

const quicksand = localFont({
  src: "../node_modules/@fontsource-variable/quicksand/files/quicksand-latin-wght-normal.woff2",
  weight: "300 700",
  variable: "--font-quicksand",
  display: "optional",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://winkfold.akoder.xyz"),
  title: "Winkfold — Animated avatars",
  description: "Meet 80 expressive SVG avatars across Doodles, Blocks, Profiles, and Bloom. Pick one up and play.",
  openGraph: {
    type: "website",
    siteName: "Winkfold",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const githubStars = await getGitHubStars();

  return (
    <html lang="en" className={`${inter.variable} ${quicksand.variable} ${caveat.variable}`} suppressHydrationWarning>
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
