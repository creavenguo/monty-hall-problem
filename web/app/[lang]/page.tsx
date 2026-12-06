import { Fragment } from "react";
import { notFound } from "next/navigation";
import { hasLocale, LOCALES } from "@/lib/i18n";
import { isBorderLine } from "@/lib/borderLine";
import LanguageSwitcher from "../LanguageSwitcher";
import Terminal from "../Terminal";
import ThemeSwitcher from "../ThemeSwitcher";
import { wideSlots } from "../wideSlots";
import { getDictionary, type Dictionary } from "./dictionaries";

// The game's page in one language: the theme and language switchers, then a terminal-style panel with the welcome box (like
// Host.printWelcome(), narrowed to 50 characters for phones), followed by the conversation between the host and
// the player.
export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) {
    notFound();
  }
  const dict = getDictionary(lang);
  return (
    <div className="page">
      {/* The page's settings, above the panel at the right: Light Dark System | EN 中文 */}
      <div className="settings">
        <ThemeSwitcher labels={dict.themes} />
        <span className="separator" aria-hidden="true">|</span>
        <LanguageSwitcher current={lang} label={dict.languagesLabel} languages={LOCALES.map((locale) => ({
          locale, name: getDictionary(locale).languageName, htmlLang: getDictionary(locale).htmlLang }))} />
      </div>
      <main className="terminal">
        <Welcome dict={dict} />
        <Terminal texts={dict.game} />
      </main>
    </div>
  );
}

// The welcome box, with the title in bold. Border lines are hidden from screen readers (see isBorderLine), and
// wide characters (e.g. Chinese) are drawn two columns wide (see wideSlots).
function Welcome({ dict }: { dict: Dictionary }) {
  return dict.welcomeBox.split("\n").map((text, i) => {
    if (isBorderLine(text)) {
      return <span key={i} aria-hidden="true">{text + "\n"}</span>;
    }
    const [before, after] = text.split(dict.welcomeTitle);
    return after === undefined ? <Fragment key={i}>{wideSlots(text)}{"\n"}</Fragment> : (
      <Fragment key={i}>{wideSlots(before)}<b>{wideSlots(dict.welcomeTitle)}</b>{wideSlots(after)}{"\n"}</Fragment>
    );
  });
}
