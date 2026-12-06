"use client";

// Links to the page in each language (EN 中文), to the right of the theme switcher. Each language's name is
// written in that language, so it can be found whatever the page's language. The current one is bold.
// Choosing one saves it in a cookie, so the bare address (/) opens that language next time (see proxy.ts).
// Opening the other language's page starts the game over.

import { LANGUAGE_COOKIE, type Locale } from "@/lib/i18n";

// For each language: its path segment, its name as shown, and its <html lang> code (so screen readers
// pronounce the name in its own language).
type Language = { locale: Locale; name: string; htmlLang: string };

function remember(locale: Locale) {
  document.cookie = `${LANGUAGE_COOKIE}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

export default function LanguageSwitcher({ languages, current, label }:
  { languages: Language[]; current: Locale; label: string }) {
  return (
    <nav className="language-switcher" aria-label={label}>
      {languages.map(({ locale, name, htmlLang }) => (
        // A plain link: the other language's page is loaded in full, with its own <html lang> and texts.
        <a key={locale} href={`/${locale}`} lang={htmlLang} hrefLang={htmlLang} onClick={() => remember(locale)}
          className={locale === current ? "current" : undefined} aria-current={locale === current ? "page" : undefined}>
          {name}
        </a>
      ))}
    </nav>
  );
}
