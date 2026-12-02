import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Barlow_Condensed, Instrument_Serif, Inter, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Display face for page titles and big numbers only.
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
});

// Editorial voice: short pull quotes and section heads, always italic. Not for
// multi-sentence prose; it is a display face and hard to read at length.
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["italic"],
});

// Upright text serif for longer prose (the read, brand replies): keeps the
// editorial voice where the display italic would be hard to read.
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal"],
});

// viewport-fit=cover lets the mobile tab bar sit above the home indicator
// via env(safe-area-inset-bottom).
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1418" },
  ],
};

export const metadata: Metadata = {
  title: "NIL Copilot",
  description:
    "NIL deals that fit who you are — drafted by a copilot, always sent by you.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page renders per request so Next can stamp the CSP nonce on its
  // scripts (src/proxy.ts). A prerendered page would ship un-nonced scripts.
  await connection();
  return (
    <html
      lang="en"
      className={`${inter.variable} ${barlowCondensed.variable} ${instrumentSerif.variable} ${newsreader.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
