import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

// Monospace font, so the boxes and the summary table line up like in a terminal.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const TITLE = "The Monty Hall Game";
const DESCRIPTION = "Play the Monty Hall game in a terminal-style page: stay or switch?";

export const metadata: Metadata = {
  metadataBase: new URL("https://montyhall.creavenguo.com"), // makes the links below full addresses
  title: TITLE,
  description: DESCRIPTION,
  // The title and description shown when the link is shared (iMessage, WhatsApp, Slack, X, ...).
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    siteName: TITLE,
    type: "website",
  },
  twitter: {
    card: "summary_large_image", // shows the share image (opengraph-image.png) full width
  },
  // The name under the icon when the page is added to an iPhone home screen.
  appleWebApp: {
    title: "Monty Hall",
  },
};

// Stops iPhone Safari zooming in when the answer input is tapped (it does so for text under 16px, as on phones).
// People can still pinch to zoom: iOS ignores this setting for pinching.
export const viewport: Viewport = {
  maximumScale: 1,
};

// Applies the saved theme (Light or Dark) before the page is painted, so there is no flash of the other theme.
// System saves nothing and sets nothing: the page then follows the system setting. See ThemeSwitcher.tsx.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");`
  + `if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script may add data-theme to <html> before React starts, as intended.
    // The text-size-adjust style stops iPhone browsers enlarging the text in landscape (the page sets its own sizes).
    // It is set here, not in globals.css, because the CSS build step turns -webkit-text-size-adjust into the
    // Firefox prefix, which iPhone browsers ignore.
    <html lang="en" className={geistMono.variable} suppressHydrationWarning
      style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
