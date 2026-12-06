import { Fragment } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "@/lib/i18n";
import { isBorderLine } from "@/lib/borderLine";
import Terminal from "../Terminal";
import ThemeSwitcher from "../ThemeSwitcher";
import { getDictionary, type Dictionary } from "./dictionaries";

// The game's page in one language: the theme switcher, then a terminal-style panel with the welcome box (like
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
      <ThemeSwitcher labels={dict.themes} />
      <main className="terminal">
        <Welcome dict={dict} />
        <Terminal />
      </main>
    </div>
  );
}

// The welcome box, with the title in bold. Border lines are hidden from screen readers (see isBorderLine).
function Welcome({ dict }: { dict: Dictionary }) {
  return dict.welcomeBox.split("\n").map((text, i) => {
    if (isBorderLine(text)) {
      return <span key={i} aria-hidden="true">{text + "\n"}</span>;
    }
    const [before, after] = text.split(dict.welcomeTitle);
    return after === undefined ? <Fragment key={i}>{text + "\n"}</Fragment> : (
      <Fragment key={i}>{before}<b>{dict.welcomeTitle}</b>{after + "\n"}</Fragment>
    );
  });
}
