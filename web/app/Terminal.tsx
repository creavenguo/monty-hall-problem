"use client";

// The conversation between the host and the player, below the welcome box. A web port of Host.java's rounds:
// the same questions, answers, narration, warnings and result boxes. Keep the two in step.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { MontyHallGame } from "@/lib/MontyHallGame";

// ---- Lines of output ----

// How a whole line looks; the same styles as the constants in Host.java.
type Style = "narration" | "win" | "lose" | "warning";
// Part of a line: plain text, or bold text (Host.bold()).
type Part = string | { bold: string };
type Line = { style?: Style; parts: Part[] };

const YOU = "You:  "; // starts every line the player types on

function line(style: Style | undefined, ...parts: Part[]): Line {
  return { style, parts };
}

function bold(text: string): Part {
  return { bold: text };
}

// The door as the player sees it (1-based, from the game's 0-based number), in bold.
function boldDoor(door: number): Part {
  return bold(String(door + 1));
}

// The message inside a box, with the message and the border in the given style.
function box(style: Style | undefined, ...parts: Part[]): Line[] {
  const width = parts.map((part) => (typeof part === "string" ? part : part.bold)).join("").length;
  const border = "+" + "-".repeat(width + 4) + "+";
  return [line(style, border), line(style, "|  ", ...parts, "  |"), line(style, border)];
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

// ---- The conversation ----

// The question the player is answering. "over" once they type exit.
type Question = "doors" | "door" | "switch" | "again" | "over";

const FIRST_QUESTION = line(undefined, "Host: ", bold("How many doors"),
  ` would you like to play with (at least ${MontyHallGame.MIN_DOORS})?`);

export default function Terminal() {
  const [lines, setLines] = useState<Line[]>([line(undefined, ""), FIRST_QUESTION]);
  const [question, setQuestion] = useState<Question>("doors");
  const [input, setInput] = useState("");
  const numDoors = useRef(0); // chosen once by the player, used for every round
  const round = useRef(0);
  const game = useRef<MontyHallGame | null>(null); // the game being played in the current round
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the input line in view as the conversation grows.
  useEffect(() => {
    inputRef.current?.scrollIntoView({ block: "nearest" });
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
      return [[noted(g.hasSwitched() ? "(SWITCH)" : "(STAY)"), ...announceResult(g)], "again"];
    }

    if (question === "again") {
      if (text === "") {
        return [[noted("(play again)"), ...startRound()], "door"];
      }
      if (text.trim().toLowerCase() === "exit") {
        return [[typed], "over"]; // the summary comes in the next step
      }
      return [[typed, INVALID_INPUT], question];
    }

    return [[], question];
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") {
      return;
    }
    const [newLines, nextQuestion] = answer(input);
    setLines([...lines, ...newLines]);
    setQuestion(nextQuestion);
    setInput("");
  }

  return (
    // Clicking anywhere in the conversation puts the cursor back on the input line.
    <div onClick={() => inputRef.current?.focus()}>
      {lines.map((l, i) => (
        <div key={i} className={l.style ? `line ${l.style}` : "line"}>
          {l.parts.map((part, j) => (typeof part === "string" ? part : <b key={j}>{part.bold}</b>))}
        </div>
      ))}
      {question !== "over" && (
        <div className="input-line">
          {YOU}
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
            autoFocus
            spellCheck={false}
            autoComplete="off"
            aria-label="Your answer"
          />
        </div>
      )}
    </div>
  );
}
