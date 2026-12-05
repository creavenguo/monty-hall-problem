import type { Metadata } from "next";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geistMono.variable}>
      <body>{children}</body>
    </html>
  );
}
