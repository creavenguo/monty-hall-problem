import { Fragment } from "react";
import { isBorderLine } from "@/lib/borderLine";
import Terminal from "./Terminal";
import ThemeSwitcher from "./ThemeSwitcher";

// The game's page: the theme switcher, then a terminal-style panel with the welcome box (like Host.printWelcome(),
// narrowed to 50 characters for phones), followed by the conversation between the host and the player.
export default function Home() {
  return (
    <div className="page">
      <ThemeSwitcher />
      <main className="terminal">
        <Welcome />
        <Terminal />
      </main>
    </div>
  );
}

const TITLE = "THE  MONTY  HALL  GAME";

const WELCOME_BOX = `+================================================+
|                                                |
|             THE  MONTY  HALL  GAME             |
|                                                |
+------------------------------------------------+
|                                                |
|  Behind one of the doors is a brand-new CAR.   |
|  Behind every other door is a GOAT.            |
|                                                |
|    1. Pick a door.                             |
|    2. The host, who knows where the car is,    |
|       opens another door to reveal a goat.     |
|    3. Decide: STAY with your door, or SWITCH   |
|       to another closed door.                  |
|                                                |
|  If the car is behind your final door,         |
|  you win it!                                   |
|                                                |
+================================================+`;

// The welcome box, with the title in cyan. Border lines are hidden from screen readers (see isBorderLine).
function Welcome() {
  return WELCOME_BOX.split("\n").map((text, i) => {
    if (isBorderLine(text)) {
      return <span key={i} aria-hidden="true">{text + "\n"}</span>;
    }
    const [before, after] = text.split(TITLE);
    return after === undefined ? <Fragment key={i}>{text + "\n"}</Fragment> : (
      <Fragment key={i}>{before}<span className="title">{TITLE}</span>{after + "\n"}</Fragment>
    );
  });
}
