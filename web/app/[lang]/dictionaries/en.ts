// The English texts of the page. Every language's file has the same shape (see Dictionary in ../dictionaries.ts).
export const en = {
  htmlLang: "en", // for <html lang>: tells browsers, screen readers and search engines the page's language
  title: "The Monty Hall Game",
  description: "Play the Monty Hall game in a terminal-style page: stay or switch?",
  homeScreenTitle: "Monty Hall", // the name under the icon on an iPhone home screen
  shareImage: "/share/en.png", // the picture in link previews (1200 x 630), in public/
  shareImageAlt: 'The Monty Hall Game: three doors, and the host asking "Stay or switch?"',
  themes: { label: "Appearance", light: "Light", dark: "Dark", system: "System" },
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
};
