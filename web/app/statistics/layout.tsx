import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/theme";
import "../globals.css";

// The statistics page has its own root layout: it is in English only, so it sits outside app/[lang]/.
// Not linked from the game's page.

// The same monospace font as the game's page.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Monty Hall statistics",
};

export default function StatisticsLayout({ children }: LayoutProps<"/statistics">) {
  return (
    // The theme picked on the game's page applies here too (see lib/theme.ts).
    <html lang="en" className={geistMono.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
