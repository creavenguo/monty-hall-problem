"use client";

// The conversation between the host and the player, below the welcome box. Started as a web port of Host.java's
// rounds (the same questions, answers, narration, warnings and result boxes); only this web version is maintained
// now, and it differs in a few places (boxes at most 50 characters wide, the game ends after the summary).

import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { isBorderLine } from "@/lib/borderLine";
import { MontyHallGame } from "@/lib/MontyHallGame";
import { isWide, padEndColumns, padStartColumns, textWidth } from "@/lib/textWidth";
import type { Dictionary } from "./[lang]/dictionaries";
import { wideRuns, wideSlots } from "./wideSlots";

// The texts of the conversation, in the page's language (see game in dictionaries/en.ts).
type Texts = Dictionary["game"];

// ---- Lines of output ----

// How a whole line looks; the same styles as the constants in Host.java.
type Style = "narration" | "win" | "lose" | "warning";
// Part of a line: plain text, or text in bold (Host.bold()) and/or its own colour (Host.highlight()).
type Part = string | { text: string; bold?: boolean; style?: Style };
// A line of output. Box and table lines are "fixed": they never wrap, so they keep their shape.
type Line = { style?: Style; parts: Part[]; fixed?: boolean };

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

// The parts of a dictionary text: **...** in bold, and each {name} replaced by values[name].
// For example "Host: **Which door** do you choose (1-{doors})?" with { doors: 3 }.
function fill(template: string, values: Record<string, string | number> = {}): Part[] {
  return template.split("**")
    .map((text) => text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name])))
    .map((text, i) => (i % 2 === 1 ? bold(text) : text)) // the odd pieces are between ** and **
    .filter((part) => partText(part) !== "");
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
// ends one (it stays with the character after it), as in Chinese typesetting. 了 (a particle that ends a verb,
// as in 得到了) never starts a line either.
const NO_LINE_START = new Set([..."，。！？；：、）」』》”’.,!?;:)了"]);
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
function summary(texts: Texts, games: MontyHallGame[], numDoors: number): Line[] {
  const border = "+" + "-".repeat(19) + "+" + "-".repeat(8) + "+" + "-".repeat(8) + "+" + "-".repeat(10) + "+";
  const innerWidth = border.length - 2;
  const title = texts.thanks;
  const leftPadding = Math.floor((innerWidth - textWidth(title)) / 2);
  const rightPadding = innerWidth - textWidth(title) - leftPadding;
  return [
    fixedLine(undefined, ""),
    fixedLine(undefined, "+" + "-".repeat(innerWidth) + "+"),
    fixedLine(undefined, "|" + " ".repeat(leftPadding), bold(title), " ".repeat(rightPadding) + "|"),
    fixedLine(undefined, border),
    fixedLine(undefined, `| ${padEndColumns(fill(texts.doors, { doors: numDoors }).map(partText).join(""), 17)} | `
      + `${padStartColumns(texts.played, 6)} | ${padStartColumns(texts.wins, 6)} | `
      + `${padStartColumns(texts.winRate, 8)} |`),
    fixedLine(undefined, border),
    summaryRow(texts.total, games),
    summaryRow(texts.whenStayed, games.filter((g) => !g.hasSwitched())),
    summaryRow(texts.whenSwitched, games.filter((g) => g.hasSwitched())),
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

export default function Terminal({ texts }: { texts: Texts }) {
  const [lines, setLines] = useState<Line[]>(() => [
    line(undefined, ""),
    line(undefined, ...fill(texts.askDoors, { min: MontyHallGame.MIN_DOORS })),
  ]);
  const [question, setQuestion] = useState<Question>("doors");
  const [input, setInput] = useState("");
  const numDoors = useRef(0); // chosen once by the player, used for every round
  const round = useRef(0);
  const game = useRef<MontyHallGame | null>(null); // the game being played in the current round
  const games = useRef<MontyHallGame[]>([]); // every finished game, for the summary
  const inputRef = useRef<HTMLInputElement>(null);
  const answered = useRef(false); // true once the player has answered: from then on, the page follows the lines
  // For the drawn cursor (see caretClass): whether the player has tapped or clicked the conversation yet, whether
  // the input has the cursor, and whether a phone's keyboard is open.
  const [tapped, setTapped] = useState(false);
  const [focused, setFocused] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const invalidInput = line("warning", texts.invalidInput);

  // Ready to type on: the cursor on the input line, without scrolling, so the page still opens at its top (with the
  // welcome box). Phones show no cursor until the player taps (only a tap opens the keyboard); the drawn cursor
  // shows meanwhile (see caretClass).
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // Whether a phone's keyboard is open: it covers the bottom of the screen, so the visible part of the page (the
  // visual viewport) is much shorter than the page's window. Pinch-zooming also shrinks the visible part, so its
  // height is measured at normal size (times the zoom scale).
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) {
      return;
    }
    const check = () => setKeyboardOpen(window.innerHeight - viewport.height * viewport.scale > 100);
    viewport.addEventListener("resize", check);
    check();
    return () => viewport.removeEventListener("resize", check);
  }, []);

  // Keep the latest lines in view as the conversation grows: after each answer, scroll the page to its very
  // bottom, so the input line and the space below the panel are visible, like a terminal that always shows its
  // last line. Not when the page opens: it starts at the top.
  useEffect(() => {
    if (answered.current) {
      window.scrollTo({ top: document.documentElement.scrollHeight });
    }
  }, [lines]);

  // Lines that start a new round, ending with the first question of the round.
  function startRound(): Line[] {
    round.current++;
    game.current = new MontyHallGame(numDoors.current); // a new game for every round
    return [
      line(undefined, ""),
      ...box(undefined, ...fill(texts.round, { round: round.current })),
      line(undefined, ...fill(texts.askDoor, { doors: numDoors.current })),
    ];
  }

  // The host opens a goat door, then asks whether the player stays or switches.
  function revealAndAskStayOrSwitch(g: MontyHallGame): Line[] {
    const revealed = g.revealOneGoatDoor();
    const chosen = g.getChosenDoor();
    const threeDoors = g.numDoors === 3;
    const ask = threeDoors
      ? fill(texts.askSwitchThreeDoors, { chosen: chosen + 1, other: g.getOtherClosedDoor() + 1 })
      : fill(texts.askSwitch, { chosen: chosen + 1, doors: g.numDoors, revealed: revealed + 1 });
    return [
      line("narration", ...fill(texts.reveal, { door: revealed + 1 })),
      line(undefined, ...ask),
      line("narration", ...fill(threeDoors ? texts.howToSwitchThreeDoors : texts.howToSwitch)),
    ];
  }

  // The result box, then the play-again question.
  function announceResult(g: MontyHallGame): Line[] {
    const values = {
      action: g.hasSwitched() ? texts.switchedTo : texts.stayedWith,
      door: g.getFinalDoor() + 1,
      car: g.getCarDoor() + 1,
    };
    const result = g.isWinning() ? box("win", ...fill(texts.won, values)) : box("lose", ...fill(texts.lost, values));
    return [
      ...result,
      line("narration", ...fill(texts.playAgain)),
    ];
  }

  // Handles one answer to the current question. Returns the lines to add and the next question.
  function answer(text: string): [Line[], Question] {
    const typed = line(undefined, texts.you + text);
    // The player's line with a note after their answer, for example "You:  y (SWITCH)".
    const noted = (note: string) => line(undefined, texts.you + (text.trim() === "" ? note : text.trim() + " " + note));
    const g = game.current;

    if (question === "doors") {
      const doors = parseNumber(text);
      if (doors === null || doors < MontyHallGame.MIN_DOORS) {
        return [[typed, invalidInput], question];
      }
      numDoors.current = doors;
      return [[typed, ...startRound()], "door"];
    }

    if (question === "door" && g) {
      const door = parseNumber(text);
      if (door === null || !g.canChoose(door - 1)) {
        return [[typed, invalidInput], question];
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
        return [[typed, invalidInput], question];
      }
      g.chooseFinalDoor(finalDoor);
      games.current.push(g);
      return [[noted(g.hasSwitched() ? texts.switchNote : texts.stayNote), ...announceResult(g)], "again"];
    }

    if (question === "again") {
      if (text === "") {
        return [[noted(texts.playAgainNote), ...startRound()], "door"];
      }
      if (text.trim().toLowerCase() === "exit") {
        // Like the Java version, the game ends here: refreshing the page starts a new one.
        const startAgain = line("narration", ...fill(texts.refresh));
        return [[typed, ...summary(texts, games.current, numDoors.current), startAgain], "ended"];
      }
      return [[typed, invalidInput], question];
    }

    return [[], question];
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") {
      return;
    }
    setInput("");
    answered.current = true;
    const [newLines, nextQuestion] = answer(input);
    setLines([...lines, ...newLines]);
    setQuestion(nextQuestion);
  }

  // A blinking cursor drawn on the input line wherever the real one is not shown, as a terminal always shows its
  // cursor (see .fake-caret in globals.css): whenever the input does not have the cursor (e.g. the player tapped or
  // clicked outside it), and on touch screens ("touch-only") whenever their keyboard is not open, even though the
  // input has the cursor: phones show no real cursor without their keyboard (before the first tap, or after the
  // keyboard was closed with its own button), while computers do. Never once something is typed.
  const caretClass = input !== "" ? null
    : !focused ? "fake-caret"
    : !tapped || !keyboardOpen ? "fake-caret touch-only"
    : null;

  return (
    // Clicking anywhere in the conversation puts the cursor back on the input line.
    <div onClick={() => {
      setTapped(true);
      // If the input already has the cursor (e.g. the phone's keyboard was closed with its own button), take it away
      // first: focusing it again then opens the keyboard, which focusing a focused input would not.
      if (document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
      inputRef.current?.focus();
    }}>
      {/* aria-live: screen readers read out each new line (the host's questions, the results) as it appears.
          Box border lines are hidden from them (see isBorderLine). */}
      <div aria-live="polite">
        {lines.map((l, i) => {
          // Box and table lines draw wide characters (e.g. Chinese) in two-column slots, so they line up; other
          // lines show them like normal text, a little spaced out (they line up with nothing).
          const show = l.fixed ? wideSlots : wideRuns;
          return (
            <div key={i} className={["line", l.fixed && "fixed", l.style].filter(Boolean).join(" ")}
              aria-hidden={l.fixed && isBorderLine(l.parts.map(partText).join("")) ? true : undefined}>
              {l.parts.map((part, j) => (typeof part === "string" ? <Fragment key={j}>{show(part)}</Fragment> : (
                <span key={j} className={part.style}>{part.bold ? <b>{show(part.text)}</b> : show(part.text)}</span>
              )))}
            </div>
          );
        })}
      </div>
      {question !== "ended" && ( // once the game has ended, there is no "You:" line to type on
        <div className="input-line">
          {wideRuns(texts.you)}
          <span className="answer">
            {caretClass && <span className={caretClass} aria-hidden="true" />}
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              maxLength={50} // far more than any answer needs; stops pasted paragraphs
              spellCheck={false}
              autoComplete="off"
              // Phone keyboards: type answers exactly as entered, like in a terminal (no capital first letter,
              // no autocorrect), and label the Return key "send", as the answer goes to the host.
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="send"
              aria-label={texts.answerLabel}
              // Chrome on iOS adds its own attribute (__gcruniqueid) to text fields before React starts, which React
              // would report as a hydration mismatch. This ignores attribute differences on this element only.
              suppressHydrationWarning
            />
          </span>
        </div>
      )}
    </div>
  );
}
