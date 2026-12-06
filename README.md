# monty-hall-problem

A small simulation of the [Monty Hall problem](https://en.wikipedia.org/wiki/Monty_Hall_problem), in Java for the
terminal and in Next.js for the browser. Instead of working out the maths, you play the game and see which strategy
wins more often: staying or switching.

**Play it online: [montyhall.creavenguo.com](https://montyhall.creavenguo.com)**

## The game

Behind one door is a car; behind every other door is a goat. You pick a door, then the host, who knows
where the car is, opens another door to reveal a goat. You then stay with your door or switch to another
closed door. Any number of doors (3 or more) is supported.

## Run in the terminal (Java)

The web version is now the main way to play. The Java manual mode is kept as it is, and no longer changes;
auto mode is still planned for Java.

Requires Java 22 or newer. No build tool or libraries are needed.

```sh
javac -d out src/com/creaven/montyhallproblem/*.java
java -cp out com.creaven.montyhallproblem.Main
```

This starts **manual mode**: you choose the number of doors and play rounds in the terminal.
Type `exit` (or press Ctrl+D) to stop, and a summary shows your winning rate when you stayed and when you switched.

**Auto mode**, which plays many rounds automatically, is planned (`java -cp out com.creaven.montyhallproblem.Main auto`).

Colours are shown only in a real terminal, and can be turned off by setting `NO_COLOR`.

## Run in the browser (Next.js)

The web version in `web/` plays like manual mode, on a terminal-style page. It requires Node.js 20.9 or newer.

```sh
cd web
npm install
npm run dev
```

Then open http://localhost:3000. The `main` branch is deployed to the live site on Vercel.

The page is in English (`/en`) and Simplified Chinese (`/zh`). The bare address (`/`) opens the language the
browser asks for, or the one last chosen with the EN · 中文 switch at the top.

## Test

```sh
python3 test/play_manual_mode.py
```

Plays manual mode with several door counts and checks every round against the rules.

For the web version, start the app (`npm run dev`), then in another terminal:

```sh
cd web
npm test
```

Plays the same sessions in headless Google Chrome at phone size, and also checks that the boxes fit on the screen,
that the game ends after the summary, the 80-character panel on desktop, the phone keyboard and screen reader
settings, the icons and share image, and that the browser console shows no errors. The Chinese page gets a shorter
smoke test with the same checks, and the language redirect and switch are checked too.

## Project layout

| File | Purpose |
|---|---|
| `src/.../MontyHallGame.java` | The rules and state of one game |
| `src/.../Host.java` | Manual mode: plays the game with a person in the terminal |
| `src/.../Main.java` | Entry point: manual mode, or auto mode with the `auto` argument |
| `test/play_manual_mode.py` | Plays manual mode and checks the results |
| `web/lib/MontyHallGame.ts` | The rules, ported to TypeScript for the web version |
| `web/app/` | The web page: the welcome box, the conversation and the summary |
| `web/test/play-game.mjs` | Plays the web version in a browser and checks the results |

## License

[GNU General Public License v3.0](LICENSE)
