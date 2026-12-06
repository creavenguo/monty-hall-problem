/*
Plays the web game in headless Chrome like a person would, and checks every round against the rules.
The web version of test/play_manual_mode.py (which tests the Java version).

Usage (from the web folder, with the app running, e.g. `npm run dev` in another terminal):
    npm test                                  # runs the standard sessions below on http://localhost:3000
    node test/play-game.mjs <doors> <rounds>  # runs one session
    node test/play-game.mjs --url <url> ...   # tests another address

Needs Google Chrome. Set CHROME to its path if it is not in the usual place on macOS.
When CI is set (as on GitHub Actions), Chrome runs without its sandbox, which CI machines often block.
The page is shown at the size of an iPhone 14 (390 x 844), the narrowest screen the layout targets.
In every session the player stays and switches in turn, round by round, and in round 1 types
one invalid answer at each question, which must be rejected. Every session starts on a freshly loaded page.

Checked in every round:
  - the host never opens the player's door or the car door;
  - the result says "stayed with" or "switched to" as typed, with the right final door;
  - a loss never says the car is behind the player's final door.
Checked at the end of every session:
  - each invalid answer got the warning;
  - the summary shows the number of doors, and its numbers match the rounds played;
  - every line of the summary box has the same width;
  - no box line is wider than 50 characters, and nothing scrolls sideways on the phone screen;
  - after the summary, the game has ended: it says to refresh the page, and the "You:" line is gone.
Checked once, at the end:
  - the browser console showed no errors or warnings (such as React's hydration warnings).

The script finds questions and results by their exact wording, so it must be updated when that changes.
*/
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STANDARD_SESSIONS = [[3, 10], [4, 5], [5, 3], [10, 1], [1000, 1]]; // [doors, rounds]
const WARNING = "(Invalid input. Please try again.)";
const MAX_BOX_WIDTH = 50; // the widest box that fits on an iPhone 14 at 12.5px
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true };
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1)); // min to max, inclusive

// ---- The browser ----

// Starts headless Chrome and connects to its page. Collects console errors and warnings in browser.consoleProblems.
async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), "monty-hall-test-"));
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"],
  { stdio: "ignore" });

  // Chrome writes the port it chose into the profile folder.
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve);
    socket.addEventListener("error", reject);
  });

  let nextId = 0;
  const pending = new Map();
  const consoleProblems = [];
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message.result);
      pending.delete(message.id);
    } else if (message.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(message.params.type)) {
      consoleProblems.push(message.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
    } else if (message.method === "Runtime.exceptionThrown") {
      consoleProblems.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
  });
  const send = (method, params = {}) => new Promise((resolve) => {
    pending.set(++nextId, resolve);
    socket.send(JSON.stringify({ id: nextId, method, params }));
  });
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;

  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", PHONE);
  return {
    send,
    evaluate,
    consoleProblems,
    // Stops Chrome, waits for it to exit, then deletes its temporary profile.
    async close() {
      socket.close();
      const exited = new Promise((resolve) => chrome.once("exit", resolve));
      chrome.kill();
      await exited;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

// ---- The game page ----

// The conversation on the page: reads its lines, and types answers on the input line.
class Game {
  constructor(browser) {
    this.browser = browser;
  }

  // The conversation's lines as plain text (the welcome box is not part of it).
  async lines() {
    return this.browser.evaluate(`[...document.querySelectorAll(".terminal .line")].map((l) => l.textContent)`);
  }

  async refresh() {
    this.transcript = (await this.lines()).join("\n");
  }

  // Types an answer and presses Enter, then waits until the conversation changes.
  async send(answer) {
    const before = this.transcript;
    await this.browser.evaluate(`document.querySelector(".input-line input").focus()`);
    if (answer) await this.browser.send("Input.insertText", { text: answer });
    for (const type of ["keyDown", "keyUp"]) {
      await this.browser.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    }
    for (let i = 0; i < 100; i++) {
      await this.refresh();
      if (this.transcript !== before) return;
      await sleep(20);
    }
    throw new Error(`the page did not respond to the answer "${answer}"`);
  }

  // True if the game is asking again after an invalid answer, rather than asking a new question.
  afterWarning() {
    return this.transcript.endsWith(WARNING);
  }

  // The latest question asked. After a warning, the question stays the same.
  currentQuestion() {
    const positions = {
      doors: this.transcript.lastIndexOf("How many doors"),
      door: this.transcript.lastIndexOf("Which door"),
      switch: this.transcript.lastIndexOf("stay with door"),
      again: this.transcript.lastIndexOf("play again"),
      ended: this.transcript.lastIndexOf("start a new game"),
    };
    return Object.keys(positions).reduce((a, b) => (positions[b] > positions[a] ? b : a));
  }

  // The transcript from the latest occurrence of text.
  since(text) {
    return this.transcript.slice(this.transcript.lastIndexOf(text));
  }
}

// ---- One session ----

// Plays one session, from the doors question to the summary. Returns [problems found, the summary box as shown].
async function playSession(game, doors, rounds) {
  const problems = [];
  const invalidSent = new Set(); // questions that already got their one invalid answer
  let roundNo = 0, wins = 0, stays = 0, switches = 0;
  let chosen = null, revealed = null, final = null;

  await game.refresh();
  for (let question = game.currentQuestion(); question !== "ended"; question = game.currentQuestion()) {
    let giveInvalid = !invalidSent.has(question) && roundNo <= 1;

    if (question === "doors") {
      if (giveInvalid) {
        invalidSent.add(question);
        await game.send("2"); // too few doors
      } else {
        await game.send(String(doors));
      }
    } else if (question === "door") {
      if (!game.afterWarning()) { // the question itself, not a repeat after a warning: a new round
        roundNo++;
        giveInvalid = !invalidSent.has(question) && roundNo === 1;
      }
      if (giveInvalid) {
        invalidSent.add(question);
        await game.send(String(doors + 1)); // a door that does not exist
      } else {
        chosen = randomInt(1, doors);
        await game.send(String(chosen));
      }
    } else if (question === "switch") {
      const match = game.since("Which door").match(/\(The host opens door (\d+) to reveal a GOAT!\)/);
      revealed = Number(match[1]);
      if (revealed === chosen) problems.push(`round ${roundNo}: the host opened the player's door ${chosen}`);
      if (giveInvalid) {
        invalidSent.add(question);
        await game.send(doors === 3 ? "n" : String(revealed)); // wrong letter, or the opened door
      } else if (roundNo % 2 === 1) {
        stays++;
        final = chosen;
        await game.send("");
      } else {
        switches++;
        if (doors === 3) {
          final = 6 - chosen - revealed; // the only other closed door (1 + 2 + 3 = 6)
          await game.send("y");
        } else {
          do final = randomInt(1, doors); while (final === chosen || final === revealed);
          await game.send(String(final));
        }
      }
    } else if (question === "again") {
      if (!game.afterWarning()) { // check and count each round's result once, not again after a warning
        const result = game.since("stay with door");
        checkResult(result, roundNo, final, revealed, problems);
        if (result.includes("Congratulations!")) wins++;
      }
      if (giveInvalid) {
        invalidSent.add(question);
        await game.send("maybe");
      } else {
        await game.send(roundNo < rounds ? "" : "exit");
      }
    }
  }

  checkSummary(game.transcript, doors, rounds, wins, stays, switches, problems);
  await checkFit(game, problems);
  const shown = summaryBox(game.transcript).join("\n");

  // After the summary, the game has ended: the last line says to refresh, and there is nothing to type on.
  if (!game.transcript.endsWith("(Refresh the page to start a new game.)")) {
    problems.push("the game does not end with '(Refresh the page to start a new game.)'");
  }
  if (await game.browser.evaluate(`document.querySelector(".input-line") !== null`)) {
    problems.push("the \"You:\" line is still shown after the game ended");
  }
  return [problems, shown];
}

// The lines of the summary box: from its top border (just above the title) to its bottom border.
function summaryBox(transcript) {
  const lines = transcript.split("\n");
  const title = lines.findLastIndex((l) => l.includes("Thanks for playing!"));
  return lines.slice(title - 1).filter((l) => l.startsWith("+") || l.startsWith("|"));
}

// The text inside the box lines of a message, joined back into one line (the web version wraps long messages).
function boxText(text) {
  return text.split("\n").filter((l) => l.startsWith("|")).map((l) => l.slice(1, -1).trim()).join(" ");
}

// Checks one round's result message against what the player typed.
function checkResult(text, roundNo, final, revealed, problems) {
  const message = boxText(text);
  const win = message.match(/Congratulations! You (stayed with|switched to) door (\d+) and won the CAR!/);
  const lose = message.match(/Oops, you (stayed with|switched to) door (\d+) and got a GOAT\. The car was behind door (\d+)\./);
  if (!win && !lose) {
    problems.push(`round ${roundNo}: no result message`);
    return;
  }
  const action = (win ?? lose)[1];
  const saidFinal = Number((win ?? lose)[2]);
  const car = win ? saidFinal : Number(lose[3]);
  const expectedAction = roundNo % 2 === 1 ? "stayed with" : "switched to";
  if (action !== expectedAction) problems.push(`round ${roundNo}: the result says '${action}', expected '${expectedAction}'`);
  if (saidFinal !== final) problems.push(`round ${roundNo}: the result says final door ${saidFinal}, expected ${final}`);
  if (lose && car === saidFinal) problems.push(`round ${roundNo}: a loss, but the car is behind the final door`);
  if (car === revealed) problems.push(`round ${roundNo}: the host opened the car door ${car}`);
}

// Checks the warnings and the summary box at the end of a session.
function checkSummary(transcript, doors, rounds, wins, stays, switches, problems) {
  const warnings = transcript.split(WARNING).length - 1;
  if (warnings !== 4) problems.push(`saw ${warnings} invalid-input warnings, expected 4`);

  const doorsMatch = transcript.match(/\| Doors: (\d+) +\|/);
  if (!doorsMatch || Number(doorsMatch[1]) !== doors) problems.push(`the summary does not show 'Doors: ${doors}'`);

  const row = (label) => {
    const found = transcript.match(new RegExp(`\\| ${label} +\\| +(\\d+) \\| +(\\d+) \\| +\\S+ \\|`));
    return found ? [Number(found[1]), Number(found[2])] : null;
  };
  const total = row("Total"), stayed = row("When you STAYED"), switched = row("When you SWITCHED");
  if (String(total) !== String([rounds, wins])) {
    problems.push(`Total row (played, won) is ${total}, expected ${[rounds, wins]}`);
  }
  if (!stayed || !switched || stayed[0] !== stays || switched[0] !== switches) {
    problems.push(`STAYED/SWITCHED rows are ${stayed}/${switched}, expected played ${stays}/${switches}`);
  } else if (stayed[1] + switched[1] !== wins) {
    problems.push("the STAYED and SWITCHED wins do not add up to the Total");
  }

  const widths = new Set(summaryBox(transcript).map((l) => l.length));
  if (widths.size > 1) problems.push(`the summary box lines have different widths: ${[...widths].sort()}`);
}

// Checks that the boxes fit on the phone screen: none wider than 50 characters, and no sideways scrolling.
async function checkFit(game, problems) {
  const widest = await game.browser.evaluate(
    `Math.max(...[...document.querySelectorAll(".terminal .line.fixed")].map((l) => l.textContent.length))`);
  if (widest > MAX_BOX_WIDTH) problems.push(`a box line is ${widest} characters wide, more than ${MAX_BOX_WIDTH}`);
  const overflow = await game.browser.evaluate(
    `(() => { const t = document.querySelector(".terminal"); return t.scrollWidth - t.clientWidth; })()`);
  if (overflow > 0) problems.push(`the terminal scrolls sideways by ${overflow}px on a ${PHONE.width}px screen`);
}

// ---- Main ----

// Opens the page and waits until the player can type: until React has started and handles the input
// (React keeps its event handlers on the element, under a key starting with "__reactProps").
async function loadPage(browser, url) {
  await browser.send("Page.navigate", { url });
  await browser.send("Runtime.evaluate", {
    expression: `new Promise((resolve) => { const check = () => {
      const input = document.querySelector(".input-line input");
      input && Object.keys(input).some((key) => key.startsWith("__reactProps")) ? resolve() : setTimeout(check, 20);
    }; check(); })`,
    awaitPromise: true,
  });
}

async function main() {
  const args = process.argv.slice(2);
  let url = "http://localhost:3000/";
  const urlAt = args.indexOf("--url");
  if (urlAt !== -1) [url] = args.splice(urlAt, 2).slice(1);

  let sessions;
  if (args.length === 2) {
    sessions = [[Number(args[0]), Number(args[1])]];
  } else if (args.length === 0) {
    sessions = STANDARD_SESSIONS;
  } else {
    console.log("Usage: node test/play-game.mjs [--url <url>] [<doors> <rounds>]");
    process.exit(2);
  }

  try {
    await fetch(url);
  } catch {
    console.log(`Cannot open ${url}. Start the app first, e.g. \`npm run dev\` in the web folder.`);
    process.exit(2);
  }

  const browser = await openBrowser();
  let failed = false;
  try {
    const game = new Game(browser);
    for (const [doors, rounds] of sessions) {
      await loadPage(browser, url); // a new game, as when the player refreshes the page
      const [problems, summary] = await playSession(game, doors, rounds);
      console.log(`doors=${doors} rounds=${rounds}: ${problems.length ? "PROBLEMS" : "OK"}`);
      for (const problem of problems) console.log("  - " + problem);
      console.log(summary + "\n");
      failed ||= problems.length > 0;
    }

    if (browser.consoleProblems.length) {
      console.log("Browser console errors or warnings: PROBLEMS");
      for (const problem of browser.consoleProblems) console.log("  - " + problem);
      failed = true;
    } else {
      console.log("Browser console: no errors or warnings");
    }
  } finally {
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
}

await main();
