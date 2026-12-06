import type { Locale } from "@/lib/i18n";
import { en } from "./dictionaries/en";
import { zh } from "./dictionaries/zh";

// The texts of the page in one language. Every language must have all of them (checked by TypeScript).
export type Dictionary = typeof en;

const DICTIONARIES: Record<Locale, Dictionary> = { en, zh };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
