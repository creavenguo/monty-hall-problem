# monty-hall-problem

A small Java simulation of the [Monty Hall problem](https://en.wikipedia.org/wiki/Monty_Hall_problem).
Instead of working out the maths, you play the game and see which strategy wins more often: staying or switching.

## The game

Behind one door is a car; behind every other door is a goat. You pick a door, then the host, who knows
where the car is, opens another door to reveal a goat. You then stay with your door or switch to another
closed door. Any number of doors (3 or more) is supported.

## Requirements

Java 22 or newer. No build tool or libraries are needed.

## Run

```sh
javac -d out src/com/creaven/montyhallproblem/*.java
java -cp out com.creaven.montyhallproblem.Main
```

This starts **manual mode**: you choose the number of doors and play rounds in the terminal.
Type `exit` (or press Ctrl+D) to stop, and a summary shows your winning rate when you stayed and when you switched.

**Auto mode**, which plays many rounds automatically, is planned (`java -cp out com.creaven.montyhallproblem.Main auto`).

Colours are shown only in a real terminal, and can be turned off by setting `NO_COLOR`.

## Test

```sh
python3 test/play_manual_mode.py
```

Plays manual mode with several door counts and checks every round against the rules.

## Project layout

| File | Purpose |
|---|---|
| `src/.../MontyHallGame.java` | The rules and state of one game |
| `src/.../Host.java` | Manual mode: plays the game with a person in the terminal |
| `src/.../Main.java` | Entry point: manual mode, or auto mode with the `auto` argument |
| `test/play_manual_mode.py` | Plays manual mode and checks the results |

## License

[GNU General Public License v3.0](LICENSE)
