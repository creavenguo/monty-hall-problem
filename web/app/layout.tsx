import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

// Monospace font, so the boxes and the summary table line up like in a terminal.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Monty Hall Game",
  description: "Play the Monty Hall game in a terminal-style page: stay or switch?",
};

// Stops iPhone Safari zooming in when the answer input is tapped (it does so for text under 16px, as on phones).
// People can still pinch to zoom: iOS ignores this setting for pinching.
export const viewport: Viewport = {
  maximumScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geistMono.variable}>
      <body>{children}</body>
    </html>
  );
}
