// The languages the site is available in (each at its own path, e.g. /en), and how a visitor's language is chosen.

export const LOCALES = ["en", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

// The cookie that keeps the language the visitor chose with the language switcher (see LanguageSwitcher.tsx).
export const LANGUAGE_COOKIE = "lang";

export function hasLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

// The visitor's most preferred language that the site has, from the browser's Accept-Language header
// (e.g. "zh-CN,zh;q=0.9,en;q=0.8" asks for Chinese first, then English). Falls back to English.
export function pickLocale(acceptLanguage: string | null): Locale {
  const wanted = (acceptLanguage ?? "").split(",").map((entry, order) => {
    const [tag, ...params] = entry.trim().split(";");
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    return { language: tag.trim().toLowerCase().split("-")[0], weight: q ? Number(q.slice(2)) : 1, order };
  });
  return wanted
    .filter((w) => w.language && w.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.order - b.order)
    .map((w) => w.language)
    .find(hasLocale) ?? DEFAULT_LOCALE;
}
