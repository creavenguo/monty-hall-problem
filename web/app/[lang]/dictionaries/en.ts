// The English texts of the page. Every language's file has the same shape (see Dictionary in ../dictionaries.ts).
export const en = {
  htmlLang: "en", // for <html lang>: tells browsers, screen readers and search engines the page's language
  ogLocale: "en_US", // the language of link previews (Open Graph's language_TERRITORY form)
  title: "The Monty Hall Game",
  description: "Play the Monty Hall game in a terminal-style page: stay or switch?",
  homeScreenTitle: "Monty Hall", // the name under the icon on an iPhone home screen
  shareImage: "/share/en.png", // the picture in link previews (1200 x 630), in public/
  shareImageAlt: 'The Monty Hall Game: three doors, and the host asking "Stay or Switch?"',
  themes: { label: "Appearance", light: "Light", dark: "Dark", system: "System" },
  languageName: "EN", // in the language switcher, written in this language
  languagesLabel: "Language", // the language switcher's name for screen readers
  welcomeTitle: "THE  MONTY  HALL  GAME", // shown in bold where it appears in welcomeBox
  welcomeBox: `+================================================+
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
+================================================+`,
  // The conversation with the host (see Terminal.tsx). In these texts, **...** is shown in bold and {name} is
  // replaced by a value, such as a door number.
  game: {
    you: "You:  ", // starts every line the player types on; as wide as "Host: ", so answers line up with the host's words
    answerLabel: "Your answer", // the input's name for screen readers
    invalidInput: "(Invalid input. Please try again.)",
    askDoors: "Host: **How many doors** would you like to play with (at least {min})?",
    round: "Playing (Round {round})",
    askDoor: "Host: **Which door** do you choose (1-{doors})?",
    reveal: "(The host opens door **{door}** to reveal a **GOAT**!)",
    // With 3 doors, there is only one other closed door to switch to.
    askSwitchThreeDoors: "Host: Would you like to stay with door {chosen}, or switch to door {other}?",
    askSwitch: "Host: Would you like to stay with door {chosen}, or switch to another door "
      + "(1-{doors}, excluding {chosen} and {revealed})?",
    howToSwitchThreeDoors: "(Press **Enter** to STAY, or type **y** to SWITCH.)",
    howToSwitch: "(Press **Enter** to STAY, or type a **door number** to SWITCH.)",
    switchNote: "(SWITCH)", // after the player's answer, e.g. "You:  y (SWITCH)"
    stayNote: "(STAY)",
    stayedWith: "stayed with", // {action} in won and lost
    switchedTo: "switched to",
    won: "Congratulations! You {action} door **{door}** and won the **CAR**!",
    lost: "Oops, you {action} door **{door}** and got a **GOAT**. The car was behind door **{car}**.",
    playAgain: "(Press **Enter** to play again, or type **exit** to stop playing.)",
    playAgainNote: "(play again)",
    refresh: "(**Refresh** the page to start a new game.)",
    // The summary table at the end.
    thanks: "Thanks for playing!",
    doors: "Doors: {doors}",
    played: "Played",
    wins: "Won",
    winRate: "Win Rate",
    total: "Total",
    whenStayed: "When you STAYED",
    whenSwitched: "When you SWITCHED",
  },
};
