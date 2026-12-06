"use client";

// The conversation between the host and the player, below the welcome box. Started as a web port of Host.java's
// rounds (the same questions, answers, narration, warnings and result boxes); only this web version is maintained
// now, and it differs in a few places (boxes at most 50 characters wide, the game ends after the summary).

import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { isBorderLine } from "@/lib/borderLine";
import { MontyHallGame } from "@/lib/MontyHallGame";
import { isWide, padEndColumns, padStartColumns, textWidth } from "@/lib/textWidth";
import { wideSlots } from "./wideSlots";

// ---- Lines of output ----

// How a whole line looks; the same styles as the constants in Host.java.
type Style = "narration" | "win" | "lose" | "warning";
// Part of a line: plain text, or text in bold (Host.bold()) and/or its own colour (Host.highlight()).
type Part = string | { text: string; bold?: boolean; style?: Style };
// A line of output. Box and table lines are "fixed": they never wrap, so they keep their shape.
type Line = { style?: Style; parts: Part[]; fixed?: boolean };

const YOU = "You:  "; // starts every line the player types on

function line(style: Style | undefined, ...parts: Part[]): Line {
  return { style, parts };
}

function fixedLine(style: Style | undefined, ...parts: Part[]): Line {
  return { style, parts, fixed: true };
}

function bold(text: string): Part {
  return { text, bold: true };
}

function highlight(text: string, style: Style): Part {
  return { text, style };
}

function partText(part: Part): string {
  return typeof part === "string" ? part : part.text;
}

// The door as the player sees it (1-based, from the game's 0-based number), in bold.
function boldDoor(door: number): Part {
  return bold(String(door + 1));
}

// The widest message a box holds on one line, in columns (a wide character such as Chinese takes two):
// "|  " + 44 + "  |" is as wide as the welcome box (50), so boxes fit on a phone screen. Longer messages wrap
// onto more lines inside the box.
const BOX_TEXT_WIDTH = 44;

// The message inside a box, with the message and the border in the given style.
function box(style: Style | undefined, ...parts: Part[]): Line[] {
  const rows = wrapParts(parts, BOX_TEXT_WIDTH);
  const lengths = rows.map((row) => textWidth(row.map(partText).join("")));
  const width = Math.max(...lengths);
  const border = "+" + "-".repeat(width + 4) + "+";
  return [
    fixedLine(style, border),
    ...rows.map((row, i) => fixedLine(style, "|  ", ...row, " ".repeat(width - lengths[i]) + "  |")),
    fixedLine(style, border),
  ];
}

// One character of a message, with its look, so a message can be wrapped without losing its bold and colour.
type Char = { ch: string; bold?: boolean; style?: Style };

// Punctuation that never starts a line (it stays after the character before it), and punctuation that never
// ends one (it stays with the character after it), as in Chinese typesetting.
const NO_LINE_START = new Set([..."，。！？；：、）」』》”’.,!?;:)"]);
const NO_LINE_END = new Set([..."（「『《“‘("]);

// A piece of a message that is never split across lines: a word. Text such as Chinese has no spaces between words;
// the browser's word segmenter (Intl.Segmenter) finds them, so a word like 汽车 is not split across two lines.
// spaceBefore: a space separates the piece from the one before.
type Piece = { chars: Char[]; spaceBefore: boolean };

// For each character, the number of the word it belongs to, as the browser's word segmenter sees the text.
function wordNumbers(chars: Char[]): number[] {
  const numbers: number[] = [];
  const segments = new Intl.Segmenter("zh", { granularity: "word" }).segment(chars.map((c) => c.ch).join(""));
  let word = 0;
  for (const { segment } of segments) {
    numbers.push(...Array<number>([...segment].length).fill(word)); // one number per character of the word
    word++;
  }
  return numbers;
}

function splitPieces(chars: Char[]): Piece[] {
  const words = wordNumbers(chars);
  const pieces: Piece[] = [];
  let space = false;
  chars.forEach((c, i) => {
    if (c.ch === " ") {
      space = true;
      return;
    }
    const last = pieces[pieces.length - 1];
    const lastChar = last?.chars[last.chars.length - 1].ch;
    const joins = last !== undefined && !space && (
      (!isWide(c.ch) && !isWide(lastChar)) // letters and digits of the same word
      || (isWide(c.ch) && isWide(lastChar) && words[i] === words[i - 1]) // characters of the same Chinese word
      || NO_LINE_START.has(c.ch)
      || NO_LINE_END.has(lastChar));
    if (joins) {
      last.chars.push(c);
    } else {
      pieces.push({ chars: [c], spaceBefore: space && pieces.length > 0 });
    }
    space = false;
  });
  return pieces;
}

// Splits a message into lines of at most maxWidth columns, breaking between words (and between wide characters).
// The lines are kept about the same length (not one long line and one short one). A message that fits stays on
// one line.
function wrapParts(parts: Part[], maxWidth: number): Part[][] {
  const chars: Char[] = parts.flatMap((part) => typeof part === "string"
    ? [...part].map((ch) => ({ ch }))
    : [...part.text].map((ch) => ({ ch, bold: part.bold, style: part.style })));
  const total = textWidth(chars.map((c) => c.ch).join(""));
  if (total <= maxWidth) {
    return [parts];
  }
  const pieces = splitPieces(chars).map((piece) => ({ ...piece, width: textWidth(piece.chars.map((c) => c.ch).join("")) }));
  // Try the narrowest even split first, then wider ones, until the message fits in that many lines.
  const lineCount = Math.ceil(total / maxWidth);
  for (let width = Math.ceil(total / lineCount); ; width++) {
    const lines: { chars: Char[]; width: number }[] = [];
    for (const piece of pieces) {
      const last = lines[lines.length - 1];
      const gap = piece.spaceBefore ? 1 : 0;
      if (last && last.width + gap + piece.width <= width) {
        last.chars.push(...(gap ? [{ ch: " " }] : []), ...piece.chars);
        last.width += gap + piece.width;
      } else {
        lines.push({ chars: [...piece.chars], width: piece.width });
      }
    }
    if (lines.length <= lineCount || width >= maxWidth) {
      return lines.map((l) => toParts(l.chars));
    }
  }
}

// Joins characters back into parts: runs of plain characters become text, runs with the same look one part.
function toParts(chars: Char[]): Part[] {
  const parts: Part[] = [];
  let run: Char[] = [];
  const flush = () => {
    if (run.length > 0) {
      const text = run.map((c) => c.ch).join("");
      parts.push(run[0].bold || run[0].style ? { text, bold: run[0].bold, style: run[0].style } : text);
      run = [];
    }
  };
  for (const c of chars) {
    if (run.length > 0 && (run[0].bold !== c.bold || run[0].style !== c.style)) {
      flush();
    }
    run.push(c);
  }
  flush();
  return parts;
}

const INVALID_INPUT = line("warning", "(Invalid input. Please try again.)");

// Reads a whole number the way Java's Integer.parseInt does after trim(): digits only, with an optional sign,
// within int range. Returns null for anything else.
function parseNumber(input: string): number | null {
  const text = input.trim();
  if (!/^[+-]?\d+$/.test(text)) {
    return null;
  }
  const number = Number(text);
  return number >= -2147483648 && number <= 2147483647 ? number : null;
}

// ---- The summary ----

// The summary box: a goodbye title, then how many games were played and won, and the winning rate,
// in total and for each strategy (stay or switch). The same as Host.printSummary().
function summary(games: MontyHallGame[], numDoors: number): Line[] {
  const border = "+" + "-".repeat(19) + "+" + "-".repeat(8) + "+" + "-".repeat(8) + "+" + "-".repeat(10) + "+";
  const innerWidth = border.length - 2;
  const title = "Thanks for playing!";
  const leftPadding = Math.floor((innerWidth - textWidth(title)) / 2);
  const rightPadding = innerWidth - textWidth(title) - leftPadding;
  return [
    fixedLine(undefined, ""),
    fixedLine(undefined, "+" + "-".repeat(innerWidth) + "+"),
    fixedLine(undefined, "|" + " ".repeat(leftPadding), bold(title), " ".repeat(rightPadding) + "|"),
    fixedLine(undefined, border),
    fixedLine(undefined, `| ${padEndColumns("Doors: " + numDoors, 17)} | ${padStartColumns("Played", 6)} | `
      + `${padStartColumns("Won", 6)} | ${padStartColumns("Win Rate", 8)} |`),
    fixedLine(undefined, border),
    summaryRow("Total", games),
    summaryRow("When you STAYED", games.filter((g) => !g.hasSwitched())),
    summaryRow("When you SWITCHED", games.filter((g) => g.hasSwitched())),
    fixedLine(undefined, border),
    fixedLine(undefined, ""),
  ];
}

// One row of the summary table. Shows "-" as the winning rate when no games were played.
// Won and Win Rate are green when there is at least one win.
function summaryRow(label: string, games: MontyHallGame[]): Line {
  const wins = games.filter((g) => g.isWinning()).length;
  const rate = games.length === 0 ? "-" : (100 * wins / games.length).toFixed(2) + "%";
  const won = String(wins).padStart(6);
  const rateText = rate.padStart(8);
  return fixedLine(undefined, `| ${padEndColumns(label, 17)} | ${String(games.length).padStart(6)} | `,
    wins > 0 ? highlight(won, "win") : won, " | ", wins > 0 ? highlight(rateText, "win") : rateText, " |");
}

// ---- The conversation ----

// The question the player is answering. "ended": the game is over (after the summary), and nothing is asked.
type Question = "doors" | "door" | "switch" | "again" | "ended";

const FIRST_LINES = [
  line(undefined, ""),
  line(undefined, "Host: ", bold("How many doors"),
    ` would you like to play with (at least ${MontyHallGame.MIN_DOORS})?`),
];

export default function Terminal() {
  const [lines, setLines] = useState<Line[]>(FIRST_LINES);
  const [question, setQuestion] = useState<Question>("doors");
  const [input, setInput] = useState("");
  const numDoors = useRef(0); // chosen once by the player, used for every round
  const round = useRef(0);
  const game = useRef<MontyHallGame | null>(null); // the game being played in the current round
  const games = useRef<MontyHallGame[]>([]); // every finished game, for the summary
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the latest lines in view as the conversation grows: scroll the page to its very bottom, so the input
  // line and the space below the panel are visible, like a terminal that always shows its last line.
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [lines]);

  // Lines that start a new round, ending with the first question of the round.
  function startRound(): Line[] {
    round.current++;
    game.current = new MontyHallGame(numDoors.current); // a new game for every round
    return [
      line(undefined, ""),
      ...box(undefined, `Playing (Round ${round.current})`),
      line(undefined, "Host: ", bold("Which door"), ` do you choose (1-${numDoors.current})?`),
    ];
  }

  // The host opens a goat door, then asks whether the player stays or switches.
  function revealAndAskStayOrSwitch(g: MontyHallGame): Line[] {
    const revealed = g.revealOneGoatDoor();
    const chosen = g.getChosenDoor();
    const threeDoors = g.numDoors === 3;
    const ask = threeDoors
      ? `Host: Would you like to stay with door ${chosen + 1}, or switch to door ${g.getOtherClosedDoor() + 1}?`
      : `Host: Would you like to stay with door ${chosen + 1}, or switch to another door `
        + `(1-${g.numDoors}, excluding ${chosen + 1} and ${revealed + 1})?`;
    return [
      line("narration", "(The host opens door ", boldDoor(revealed), " to reveal a ", bold("GOAT"), "!)"),
      line(undefined, ask),
      line("narration", "(Type ", bold(threeDoors ? "y" : "the door number"), " to SWITCH, press ",
        bold("Enter"), " to STAY.)"),
    ];
  }

  // The result box, then the play-again question.
  function announceResult(g: MontyHallGame): Line[] {
    const action = g.hasSwitched() ? "switched to" : "stayed with";
    const result = g.isWinning()
      ? box("win", "Congratulations! You ", action, " door ", boldDoor(g.getFinalDoor()), " and won the ",
        bold("CAR"), "!")
      : box("lose", "Oops, you ", action, " door ", boldDoor(g.getFinalDoor()), " and got a ", bold("GOAT"),
        ". The car was behind door ", boldDoor(g.getCarDoor()), ".");
    return [
      ...result,
      line("narration", "(Press ", bold("Enter"), " to play again, or type ", bold("exit"), " to stop playing.)"),
    ];
  }

  // Handles one answer to the current question. Returns the lines to add and the next question.
  function answer(text: string): [Line[], Question] {
    const typed = line(undefined, YOU + text);
    // The player's line with a note after their answer, for example "You:  y (SWITCH)".
    const noted = (note: string) => line(undefined, YOU + (text.trim() === "" ? note : text.trim() + " " + note));
    const g = game.current;

    if (question === "doors") {
      const doors = parseNumber(text);
      if (doors === null || doors < MontyHallGame.MIN_DOORS) {
        return [[typed, INVALID_INPUT], question];
      }
      numDoors.current = doors;
      return [[typed, ...startRound()], "door"];
    }

    if (question === "door" && g) {
      const door = parseNumber(text);
      if (door === null || !g.canChoose(door - 1)) {
        return [[typed, INVALID_INPUT], question];
      }
      g.chooseDoor(door - 1);
      return [[typed, ...revealAndAskStayOrSwitch(g)], "switch"];
    }

    if (question === "switch" && g) {
      let finalDoor: number | null = null;
      if (text === "") {
        finalDoor = g.getChosenDoor(); // Enter: stay
      } else if (g.numDoors === 3) {
        finalDoor = text.trim().toLowerCase() === "y" ? g.getOtherClosedDoor() : null;
      } else {
        const door = parseNumber(text);
        finalDoor = door !== null && g.canSwitchTo(door - 1) ? door - 1 : null;
      }
      if (finalDoor === null) {
        return [[typed, INVALID_INPUT], question];
      }
      g.chooseFinalDoor(finalDoor);
      games.current.push(g);
      return [[noted(g.hasSwitched() ? "(SWITCH)" : "(STAY)"), ...announceResult(g)], "again"];
    }

    if (question === "again") {
      if (text === "") {
        return [[noted("(play again)"), ...startRound()], "door"];
      }
      if (text.trim().toLowerCase() === "exit") {
        // Like the Java version, the game ends here: refreshing the page starts a new one.
        const startAgain = line("narration", "(", bold("Refresh"), " the page to start a new game.)");
        return [[typed, ...summary(games.current, numDoors.current), startAgain], "ended"];
      }
      return [[typed, INVALID_INPUT], question];
    }

    return [[], question];
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") {
      return;
    }
    setInput("");
    const [newLines, nextQuestion] = answer(input);
    setLines([...lines, ...newLines]);
    setQuestion(nextQuestion);
  }

  return (
    // Clicking anywhere in the conversation puts the cursor back on the input line.
    <div onClick={() => inputRef.current?.focus()}>
      {/* aria-live: screen readers read out each new line (the host's questions, the results) as it appears.
          Box border lines are hidden from them (see isBorderLine). */}
      <div aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className={["line", l.fixed && "fixed", l.style].filter(Boolean).join(" ")}
            aria-hidden={l.fixed && isBorderLine(l.parts.map(partText).join("")) ? true : undefined}>
            {l.parts.map((part, j) => (typeof part === "string" ? <Fragment key={j}>{wideSlots(part)}</Fragment> : (
              <span key={j} className={part.style}>{part.bold ? <b>{wideSlots(part.text)}</b> : wideSlots(part.text)}</span>
            )))}
          </div>
        ))}
      </div>
      {question !== "ended" && ( // once the game has ended, there is no "You:" line to type on
        <div className="input-line">
          {YOU}
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
            autoFocus
            maxLength={50} // far more than any answer needs; stops pasted paragraphs
            spellCheck={false}
            autoComplete="off"
            // Phone keyboards: type answers exactly as entered, like in a terminal (no capital first letter,
            // no autocorrect), and label the Return key "send", as the answer goes to the host.
            autoCapitalize="none"
            autoCorrect="off"
            enterKeyHint="send"
            aria-label="Your answer"
            // Chrome on iOS adds its own attribute (__gcruniqueid) to text fields before React starts, which React
            // would report as a hydration mismatch. This ignores attribute differences on this element only.
            suppressHydrationWarning
          />
        </div>
      )}
    </div>
  );
}
