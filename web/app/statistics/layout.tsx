import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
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
    <html lang="en" className={geistMono.variable}>
      <body>{children}</body>
    </html>
  );
}
