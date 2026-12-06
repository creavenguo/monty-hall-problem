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

The web version is now the main way to play. The Java manual mode is kept as it is, and no longer changes.
Java also has an auto mode, which plays many games by itself and saves the results for the statistics page.

Requires Java 22 or newer. No build tool or libraries are needed.

```sh
javac -d out src/com/creaven/montyhallproblem/*.java
java -cp out com.creaven.montyhallproblem.Main
```

This starts **manual mode**: you choose the number of doors and play rounds in the terminal.
Type `exit` (or press Ctrl+D) to stop, and a summary shows your winning rate when you stayed and when you switched.

**Auto mode** plays the games by itself. For every door count from 3 up to `--max-doors`, it plays `--rounds` games
staying, then the same number switching:

```sh
java -cp out com.creaven.montyhallproblem.Main auto --max-doors=10 --rounds=1000
```

Both options are at most, and by default, 100 doors and 1,000 rounds. `--help` shows the options. The results are
written to `monty-hall-results-yyyyMMdd-HHmmss.csv` in the current folder, one line per game, with the columns
`number_of_doors,strategy,round,won,wins_so_far`. These files are not committed.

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

### Statistics page

`/statistics` shows how the wins add up over the rounds, staying against switching, with one chart for each door
count from 3 to 10. A slider above the charts sets how many rounds they show. The page is in English only, made for
desktop screens, and not linked from the game yet.

It reads `web/data/monty-hall-results.csv` when the site is built. To show new results, run auto mode, copy its CSV
file over that one, and rebuild. The charts take the number of rounds from the file.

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
| `src/.../Simulator.java` | Auto mode: plays every door count and strategy, and writes the CSV file |
| `test/play_manual_mode.py` | Plays manual mode and checks the results |
| `web/lib/MontyHallGame.ts` | The rules, ported to TypeScript for the web version |
| `web/app/` | The web page: the welcome box, the conversation and the summary |
| `web/app/statistics/` | The statistics page: the round slider and the charts |
| `web/data/monty-hall-results.csv` | The auto mode results the statistics page shows |
| `web/test/play-game.mjs` | Plays the web version in a browser and checks the results |

## License

[GNU General Public License v3.0](LICENSE)
