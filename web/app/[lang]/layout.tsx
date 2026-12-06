import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import { notFound } from "next/navigation";
import { DEFAULT_LOCALE, hasLocale, LOCALES } from "@/lib/i18n";
import { getDictionary } from "./dictionaries";
import "../globals.css";

// Monospace font, so the boxes and the summary table line up like in a terminal.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// One page per language, built ahead of time: /en, ... (see LOCALES in lib/i18n.ts).
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const dict = getDictionary(hasLocale(lang) ? lang : DEFAULT_LOCALE);
  return {
    metadataBase: new URL("https://montyhall.creavenguo.com"), // makes the links below full addresses
    title: dict.title,
    description: dict.description,
    // This page's own address, and its translations: tells search engines that /en and /zh are the same page in
    // two languages (so each is shown to people of its language, not treated as a copy). "/" picks a language
    // for the visitor, so it is the default for everyone else.
    alternates: {
      canonical: `/${lang}`,
      languages: {
        ...Object.fromEntries(LOCALES.map((locale) => [getDictionary(locale).htmlLang, `/${locale}`])),
        "x-default": "/",
      },
    },
    // The title and description shown when the link is shared (iMessage, WhatsApp, Slack, X, ...).
    openGraph: {
      title: dict.title,
      description: dict.description,
      url: `/${lang}`,
      siteName: dict.title,
      type: "website",
      locale: dict.ogLocale,
      alternateLocale: LOCALES.filter((locale) => locale !== lang).map((locale) => getDictionary(locale).ogLocale),
      images: [{ url: dict.shareImage, width: 1200, height: 630, alt: dict.shareImageAlt }],
    },
    twitter: {
      card: "summary_large_image", // shows the share image full width
    },
    // The name under the icon when the page is added to an iPhone home screen.
    appleWebApp: {
      title: dict.homeScreenTitle,
    },
  };
}

// Stops iPhone Safari zooming in when the answer input is tapped (it does so for text under 16px, as on phones).
// People can still pinch to zoom: iOS ignores this setting for pinching.
export const viewport: Viewport = {
  maximumScale: 1,
};

// Applies the saved theme (Light or Dark) before the page is painted, so there is no flash of the other theme.
// System saves nothing and sets nothing: the page then follows the system setting. See ThemeSwitcher.tsx.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");`
  + `if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) {
    notFound(); // e.g. /fr: a language the site does not have
  }
  return (
    // suppressHydrationWarning: the theme script may add data-theme to <html> before React starts, as intended.
    // The text-size-adjust style stops iPhone browsers enlarging the text in landscape (the page sets its own sizes).
    // It is set here, not in globals.css, because the CSS build step turns -webkit-text-size-adjust into the
    // Firefox prefix, which iPhone browsers ignore.
    <html lang={getDictionary(lang).htmlLang} className={geistMono.variable} suppressHydrationWarning
      style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
