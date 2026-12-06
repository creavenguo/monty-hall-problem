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
The English page (/en, reached from "/") is tested thoroughly; the Chinese page (/zh) gets a smoke test: the same
checks in two short sessions, as the game itself is the same in both languages (see TEXTS).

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
Checked on the first load of each language's page:
  - the welcome box is at most 50 columns wide (a Chinese character takes 2), all its lines equally wide;
  - <html lang>, the link-preview language (og:locale), and the language's own share image;
  - the panel never scrolls sideways by itself;
  - a cursor is drawn on the input line wherever the real one is not shown (as a terminal always shows its cursor):
    on a touch screen before the first tap, not while its keyboard is open after a tap, again once the keyboard is
    closed with its own button (the input keeps the cursor), and after tapping outside the input;
  - the answer field types answers as entered on phones (no capitals, no autocorrect) and shows "send";
  - screen readers: new lines are read out (aria-live), box border lines are hidden from them, text lines are not;
  - the page stops iPhones enlarging the text in landscape (-webkit-text-size-adjust on <html>);
  - the tab icon, the iPhone home-screen icon and the share image are linked, and each loads as the right type.
Checked once, on a short phone screen (390 x 400, so the page is taller than the screen):
  - the page opens at its top, not scrolled down to the input line.
Checked once, at desktop size (1440 x 900):
  - the panel is 80 characters wide: an 80-character line fits on one line, an 81-character one wraps;
  - with a mouse (no touch screen), the drawn cursor is hidden while the input has the real one, and shows after
    clicking outside the input, even if the conversation was never clicked.
Checked once, for the languages:
  - "/" opens the page in the browser's language (Chinese -> /zh, English -> /en), unless the language cookie says
    otherwise;
  - clicking a language in the switch opens that page and saves the choice: "/" then opens it.
Checked once, at the end:
  - the browser console showed no errors or warnings (such as React's hydration warnings), even though the test
    adds the attribute Chrome on iOS puts on text fields (__gcruniqueid) before React starts, as Chrome does.

The script finds questions and results by their exact wording (TEXTS), so it must be updated when that changes.
*/
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STANDARD_SESSIONS = [[3, 10], [4, 5], [5, 3], [10, 1], [1000, 1]]; // [doors, rounds], in English
const CHINESE_SESSIONS = [[3, 2], [5, 1]]; // the smoke test of the Chinese page
const MAX_BOX_WIDTH = 50; // the widest box that fits on an iPhone 14 at 12.5px
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true };
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// What the test looks for on each language's page: the same texts as web/app/[lang]/dictionaries/en.ts and zh.ts.
const TEXTS = {
  en: {
    path: "/en", htmlLang: "en", ogLocale: "en_US", shareImage: "/share/en.png",
    host: "Host:", // starts the host's lines: the welcome box is the text before the first one
    warning: "(Invalid input. Please try again.)",
    // Text found only in each question (the latest one found is the question being asked).
    questions: { doors: "How many doors", door: "Which door", switch: "stay with door", again: "play again",
      ended: "start a new game" },
    reveal: /\(The host opens door (\d+) to reveal a GOAT!\)/,
    won: /Congratulations! You (stayed with|switched to) door (\d+) and won the CAR!/,
    lost: /Oops, you (stayed with|switched to) door (\d+) and got a GOAT\. The car was behind door (\d+)\./,
    stayed: "stayed with", switched: "switched to",
    summaryTitle: "Thanks for playing!", summaryDoors: /\| Doors: (\d+) +\|/,
    summaryRows: { total: "Total", stayed: "You STAYED", switched: "You SWITCHED" },
    end: "(Refresh the page to start a new game.)",
  },
  zh: {
    path: "/zh", htmlLang: "zh-Hans", ogLocale: "zh_CN", shareImage: "/share/zh.png",
    host: "主持人：",
    warning: "（无效输入，请重试。）",
    questions: { doors: "几扇门", door: "哪扇门", switch: "你要坚持选择", again: "再玩一局", ended: "开始新游戏" },
    reveal: /（主持人打开了 (\d+) 号门，后面是一只山羊！）/,
    won: /恭喜！你(坚持选择了|换到了) (\d+) 号门，赢得了汽车！/,
    lost: /哎呀，你(坚持选择了|换到了) (\d+) 号门，得到了一只山羊。汽车在 (\d+) 号门后面。/,
    stayed: "坚持选择了", switched: "换到了",
    summaryTitle: "感谢您的参与！", summaryDoors: /\| 门数：(\d+) +\|/,
    summaryRows: { total: "总计", stayed: "没有换门", switched: "换了门" },
    end: "（刷新页面即可开始新游戏。）",
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1)); // min to max, inclusive

// ---- The browser ----

// Starts headless Chrome and connects to its page. Collects console errors and warnings in browser.consoleProblems.
async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), "monty-hall-test-"));
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"],
  { stdio: ["ignore", "ignore", "pipe"] });
  let chromeErrors = "";
  chrome.stderr.on("data", (data) => { chromeErrors = (chromeErrors + data).slice(-2000); });
  let exited = false;
  chrome.once("exit", () => { exited = true; });
  chrome.once("error", (error) => { exited = true; chromeErrors += error.message; }); // e.g. Chrome not found

  // Chrome writes the port it chose into the profile folder. A first start on a fresh CI machine can be slow.
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 300 && !existsSync(portFile) && !exited; i++) await sleep(100);
  if (!existsSync(portFile)) {
    chrome.kill();
    throw new Error(`Chrome did not start (${exited ? "it exited" : "no answer after 30 s"}). Its output:\n${chromeErrors}`);
  }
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
  await send("Page.enable"); // needed for the script below to run on every page load
  await send("Emulation.setDeviceMetricsOverride", PHONE);
  // Like Chrome on iOS: add __gcruniqueid to the answer field as soon as it is in the page, before React starts.
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `new MutationObserver((changes, observer) => {
      const input = document.querySelector(".input-line input");
      if (input) { input.setAttribute("__gcruniqueid", "1"); observer.disconnect(); }
    }).observe(document, { childList: true, subtree: true });`,
  });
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
  constructor(browser, texts) {
    this.browser = browser;
    this.texts = texts; // the page's language (see TEXTS)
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
    return this.transcript.endsWith(this.texts.warning);
  }

  // The latest question asked. After a warning, the question stays the same.
  currentQuestion() {
    const positions = Object.fromEntries(Object.entries(this.texts.questions)
      .map(([question, text]) => [question, this.transcript.lastIndexOf(text)]));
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
      const match = game.since(game.texts.questions.door).match(game.texts.reveal);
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
        const result = game.since(game.texts.questions.switch);
        if (checkResult(game.texts, result, roundNo, final, revealed, problems)) wins++;
      }
      if (giveInvalid) {
        invalidSent.add(question);
        await game.send("maybe");
      } else {
        await game.send(roundNo < rounds ? "" : "exit");
      }
    }
  }

  checkSummary(game.texts, game.transcript, doors, rounds, wins, stays, switches, problems);
  await checkFit(game, problems);
  const shown = summaryBox(game.texts, game.transcript).join("\n");

  // After the summary, the game has ended: the last line says to refresh, and there is nothing to type on.
  if (!game.transcript.endsWith(game.texts.end)) problems.push(`the game does not end with '${game.texts.end}'`);
  if (await game.browser.evaluate(`document.querySelector(".input-line") !== null`)) {
    problems.push("the \"You:\" line is still shown after the game ended");
  }
  return [problems, shown];
}

// The lines of the summary box: from its top border (just above the title) to its bottom border.
function summaryBox(texts, transcript) {
  const lines = transcript.split("\n");
  const title = lines.findLastIndex((l) => l.includes(texts.summaryTitle));
  return lines.slice(title - 1).filter((l) => l.startsWith("+") || l.startsWith("|"));
}

// The text inside the box lines of a message, joined back into one line (the web version wraps long messages).
// Lines broken between words get a space back; lines broken between two Chinese characters do not (Chinese has no
// spaces between words).
function boxText(text) {
  const lines = text.split("\n").filter((l) => l.startsWith("|")).map((l) => l.slice(1, -1).trim());
  return lines.reduce((joined, l) => joined === "" ? l
    : joined + (textWidth(joined.at(-1)) === 2 && textWidth(l[0]) === 2 ? "" : " ") + l, "");
}

// Checks one round's result message against what the player typed. Returns true for a win.
function checkResult(texts, text, roundNo, final, revealed, problems) {
  const message = boxText(text);
  const win = message.match(texts.won);
  const lose = message.match(texts.lost);
  if (!win && !lose) {
    problems.push(`round ${roundNo}: no result message`);
    return false;
  }
  const action = (win ?? lose)[1];
  const saidFinal = Number((win ?? lose)[2]);
  const car = win ? saidFinal : Number(lose[3]);
  const expectedAction = roundNo % 2 === 1 ? texts.stayed : texts.switched;
  if (action !== expectedAction) problems.push(`round ${roundNo}: the result says '${action}', expected '${expectedAction}'`);
  if (saidFinal !== final) problems.push(`round ${roundNo}: the result says final door ${saidFinal}, expected ${final}`);
  if (lose && car === saidFinal) problems.push(`round ${roundNo}: a loss, but the car is behind the final door`);
  if (car === revealed) problems.push(`round ${roundNo}: the host opened the car door ${car}`);
  return Boolean(win);
}

// Checks the warnings and the summary box at the end of a session.
function checkSummary(texts, transcript, doors, rounds, wins, stays, switches, problems) {
  const warnings = transcript.split(texts.warning).length - 1;
  if (warnings !== 4) problems.push(`saw ${warnings} invalid-input warnings, expected 4`);

  const doorsMatch = transcript.match(texts.summaryDoors);
  if (!doorsMatch || Number(doorsMatch[1]) !== doors) problems.push(`the summary does not show ${doors} doors`);

  const row = (label) => {
    const found = transcript.match(new RegExp(`\\| ${label} +\\| +(\\d+) \\| +(\\d+) \\| +\\S+ \\|`));
    return found ? [Number(found[1]), Number(found[2])] : null;
  };
  const total = row(texts.summaryRows.total), stayed = row(texts.summaryRows.stayed);
  const switched = row(texts.summaryRows.switched);
  if (String(total) !== String([rounds, wins])) {
    problems.push(`Total row (played, won) is ${total}, expected ${[rounds, wins]}`);
  }
  if (!stayed || !switched || stayed[0] !== stays || switched[0] !== switches) {
    problems.push(`STAYED/SWITCHED rows are ${stayed}/${switched}, expected played ${stays}/${switches}`);
  } else if (stayed[1] + switched[1] !== wins) {
    problems.push("the STAYED and SWITCHED wins do not add up to the Total");
  }

  const widths = new Set(summaryBox(texts, transcript).map(textWidth));
  if (widths.size > 1) problems.push(`the summary box lines have different widths: ${[...widths].sort()}`);
}

// Checks that the boxes fit on the phone screen: none wider than 50 columns, and no sideways scrolling.
async function checkFit(game, problems) {
  const widest = Math.max(...(await game.browser.evaluate(
    `[...document.querySelectorAll(".terminal .line.fixed")].map((l) => l.textContent)`)).map(textWidth));
  if (widest > MAX_BOX_WIDTH) problems.push(`a box line is ${widest} columns wide, more than ${MAX_BOX_WIDTH}`);
  const overflow = await game.browser.evaluate(
    `(() => { const t = document.querySelector(".terminal"); return t.scrollWidth - t.clientWidth; })()`);
  if (overflow > 0) problems.push(`the terminal scrolls sideways by ${overflow}px on a ${PHONE.width}px screen`);
  const pageOverflow = await game.browser.evaluate(
    `document.documentElement.scrollWidth - document.documentElement.clientWidth`);
  if (pageOverflow > 0) problems.push(`the page scrolls sideways by ${pageOverflow}px on a ${PHONE.width}px screen`);

  // Screen readers: every box line that is only border is hidden from them, and no line with text is.
  const wrong = await game.browser.evaluate(`[...document.querySelectorAll(".terminal .line.fixed")]
    .filter((l) => /^[+\\-=|\\s]+$/.test(l.textContent) !== (l.getAttribute("aria-hidden") === "true")).length`);
  if (wrong > 0) problems.push(`${wrong} box line(s) in the conversation are wrongly shown to or hidden from screen readers`);
}

// ---- Checks of the page itself ----

// Checks the page as first loaded (phone size), in the language of texts. Returns the problems found.
async function checkPage(browser, url, texts) {
  const problems = [];
  const page = JSON.parse(await browser.evaluate(`JSON.stringify((() => {
    const terminal = document.querySelector(".terminal");
    const input = document.querySelector(".input-line input");
    const welcome = terminal.textContent.split("\\n").slice(0, terminal.textContent.split("\\n").findIndex((l) => l.startsWith(${JSON.stringify(texts.host)})));
    const hidden = [...terminal.querySelectorAll("[aria-hidden=true]")].map((e) => e.textContent.trim());
    const meta = (name) => document.querySelector(\`meta[name="\${name}"], meta[property="\${name}"]\`)?.content ?? null;
    const link = (rel) => document.querySelector(\`link[rel="\${rel}"]\`)?.href ?? null;
    return {
      welcomeLines: welcome.filter((l) => /^[+|]/.test(l)),
      hidden,
      terminalOverflowX: getComputedStyle(terminal).overflowX,
      input: ["autocapitalize", "autocorrect", "enterkeyhint", "spellcheck", "maxlength"]
        .map((a) => a + "=" + input.getAttribute(a)).join(" "),
      liveRegion: document.querySelector('[aria-live="polite"] .line') !== null,
      htmlStyle: document.documentElement.getAttribute("style") ?? "",
      icon: link("icon"), appleIcon: link("apple-touch-icon"), ogImage: meta("og:image"), twitterCard: meta("twitter:card"),
      htmlLang: document.documentElement.lang, ogLocale: meta("og:locale"),
    };
  })())`));

  const welcomeWidth = Math.max(...page.welcomeLines.map(textWidth));
  if (welcomeWidth > MAX_BOX_WIDTH) {
    problems.push(`the welcome box is ${welcomeWidth} columns wide, more than ${MAX_BOX_WIDTH}`);
  }
  if (new Set(page.welcomeLines.map(textWidth)).size > 1) problems.push("the welcome box lines have different widths");
  if (page.terminalOverflowX !== "visible") {
    problems.push(`the panel scrolls sideways by itself (overflow-x: ${page.terminalOverflowX}); only the page should`);
  }
  const expectedInput = "autocapitalize=none autocorrect=off enterkeyhint=send spellcheck=false maxlength=50";
  if (page.input !== expectedInput) problems.push(`the answer field has ${page.input}, expected ${expectedInput}`);
  if (!page.liveRegion) problems.push("the conversation is not in an aria-live region, so screen readers stay silent");
  const borders = page.welcomeLines.filter(isBorderText);
  const hiddenBorders = page.hidden.filter(isBorderText);
  if (hiddenBorders.length < borders.length) {
    problems.push(`only ${hiddenBorders.length} of the welcome box's ${borders.length} border lines are hidden from screen readers`);
  }
  // (Hidden elements without text, such as the drawn cursor, are fine.)
  if (page.hidden.some((text) => text !== "" && !isBorderText(text))) problems.push("a line with text is hidden from screen readers");
  if (!page.htmlStyle.includes("-webkit-text-size-adjust:100%")) {
    problems.push("<html> has no -webkit-text-size-adjust:100%, so iPhones enlarge the text in landscape");
  }
  if (page.twitterCard !== "summary_large_image") problems.push(`twitter:card is ${page.twitterCard}, expected summary_large_image`);
  // The drawn cursor (this browser is a touch screen, see main): [before a tap, after a tap with the keyboard open,
  // after closing the keyboard with its own button, after tapping outside]. Headless Chrome has no keyboard, so
  // the test makes one: it shortens the visible part of the page (the visual viewport) as a keyboard does.
  const caretShown = () => browser.evaluate(
    `(() => { const c = document.querySelector(".fake-caret"); return c !== null && getComputedStyle(c).display !== "none"; })()`);
  const keyboard = (open) => browser.evaluate(`(() => {
    if (${open}) Object.defineProperty(visualViewport, "height", { configurable: true, get: () => innerHeight - 300 });
    else delete visualViewport.height;
    visualViewport.dispatchEvent(new Event("resize"));
  })()`);
  const caret = [await caretShown()];
  await browser.evaluate(`document.querySelector(".terminal .line").click()`); // a tap on the conversation...
  await keyboard(true); // ...opens the keyboard
  await sleep(50);
  caret.push(await caretShown());
  await keyboard(false); // the keyboard's own close button: the input keeps the cursor
  await sleep(50);
  caret.push(await caretShown());
  await browser.evaluate(`document.querySelector(".input-line input").blur()`); // a tap outside the input
  await sleep(50);
  caret.push(await caretShown());
  if (String(caret) !== "true,false,true,true") {
    problems.push("the drawn cursor shows (before a tap, after a tap with the keyboard open, after closing the keyboard, "
      + `after tapping outside): ${caret}, expected true,false,true,true`);
  }  if (page.htmlLang !== texts.htmlLang) problems.push(`<html lang> is ${page.htmlLang}, expected ${texts.htmlLang}`);
  if (page.ogLocale !== texts.ogLocale) problems.push(`og:locale is ${page.ogLocale}, expected ${texts.ogLocale}`);
  if (page.ogImage && new URL(page.ogImage).pathname !== texts.shareImage) {
    problems.push(`the share image is ${page.ogImage}, expected ${texts.shareImage}`);
  }

  // The icons and the share image: linked from the page, and served as the right type. In development, their links
  // point at the dev server; elsewhere at the site's address, so load them from the address being tested.
  for (const [name, link, type] of [["tab icon", page.icon, "image/svg+xml"], ["iPhone icon", page.appleIcon, "image/png"],
    ["share image", page.ogImage, "image/png"]]) {
    if (!link) {
      problems.push(`the ${name} is not linked from the page`);
      continue;
    }
    const response = await fetch(new URL(new URL(link).pathname + new URL(link).search, url));
    const served = response.headers.get("content-type") ?? "";
    if (!response.ok || !served.startsWith(type)) problems.push(`the ${name} (${link}) is ${response.status} ${served}, expected ${type}`);
  }
  return problems;
}

// Checks that the page opens at its top on a screen shorter than the page. Returns the problems found.
async function checkOpensAtTop(browser, url) {
  await browser.send("Emulation.setDeviceMetricsOverride", { ...PHONE, height: 400 });
  await loadPage(browser, url);
  await sleep(200); // time for anything that runs once the page has started (it would scroll now)
  const scrollY = await browser.evaluate("window.scrollY");
  await browser.send("Emulation.setDeviceMetricsOverride", PHONE);
  return scrollY === 0 ? [] : [`the page opens scrolled down by ${scrollY}px, not at its top`];
}

// Checks the panel at desktop size: 80 characters fit on one line, 81 wrap. Returns the problems found.
async function checkDesktop(browser, url) {
  await browser.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await loadPage(browser, url);
  const lineCount = (n) => browser.evaluate(`(() => { const d = document.createElement("div"); d.className = "line";
    d.textContent = "x".repeat(${n}); document.querySelector(".terminal").appendChild(d);
    const count = Math.round(d.getBoundingClientRect().height / parseFloat(getComputedStyle(d).lineHeight)); d.remove(); return count; })()`);
  const problems = [];
  // The drawn cursor with a mouse: [when the page opens, after clicking outside the input].
  await browser.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await loadPage(browser, url);
  await sleep(50);
  const caretShown = () => browser.evaluate(
    `(() => { const c = document.querySelector(".fake-caret"); return c !== null && getComputedStyle(c).display !== "none"; })()`);
  const caret = [await caretShown()];
  await browser.evaluate(`document.querySelector(".input-line input").blur()`);
  await sleep(50);
  caret.push(await caretShown());
  if (String(caret) !== "false,true") {
    problems.push(`with a mouse, the drawn cursor shows (when the page opens, after clicking outside): ${caret}, expected false,true`);
  }
  await browser.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  if (await lineCount(80) !== 1) problems.push("at desktop size, an 80-character line does not fit on one line");
  if (await lineCount(81) !== 2) problems.push("at desktop size, an 81-character line does not wrap: the panel is wider than 80");
  await browser.send("Emulation.setDeviceMetricsOverride", PHONE);
  return problems;
}

// Checks the languages: where "/" sends a visitor, and the language switch. Returns the problems found.
async function checkLanguages(browser, url) {
  const problems = [];
  // "/" (fetched without following the redirect): the browser's language, unless the cookie says otherwise.
  for (const [headers, expected] of [
    [{ "accept-language": "zh-CN,zh;q=0.9,en;q=0.8" }, "/zh"],
    [{ "accept-language": "en-US,en;q=0.9" }, "/en"],
    [{ "accept-language": "fr-FR,fr;q=0.9" }, "/en"], // a language the site does not have: English
    [{ "accept-language": "zh-CN,zh;q=0.9", cookie: "lang=en" }, "/en"],
  ]) {
    const response = await fetch(new URL("/", url), { headers, redirect: "manual" });
    const location = response.headers.get("location");
    const path = location && new URL(location, url).pathname;
    if (path !== expected) problems.push(`"/" with ${JSON.stringify(headers)} goes to ${path}, expected ${expected}`);
  }
  // The switch: on the English page, click 中文. The Chinese page opens, and "/" then opens it too (thanks to the
  // cookie: this browser asks for English).
  await loadPage(browser, new URL(TEXTS.en.path, url).href);
  await browser.evaluate(`document.querySelector('.language-switcher a[href="/zh"]').click()`);
  await waitForPath(browser, "/zh");
  const lang = await browser.evaluate("document.documentElement.lang");
  if (lang !== TEXTS.zh.htmlLang) problems.push(`after clicking 中文, <html lang> is ${lang}, expected ${TEXTS.zh.htmlLang}`);
  await loadPage(browser, new URL("/", url).href);
  const path = await browser.evaluate("location.pathname");
  if (path !== "/zh") problems.push(`after choosing 中文, "/" opens ${path}, expected /zh`);
  return problems;
}

// Waits until the browser shows the page at path (after a link was clicked).
async function waitForPath(browser, path) {
  for (let i = 0; i < 250; i++) {
    if (await browser.evaluate(`location.pathname === ${JSON.stringify(path)} && document.readyState === "complete"`)) return;
    await sleep(20);
  }
  throw new Error(`the page did not move to ${path}`);
}

// True for a box line that is only border, the same rule as web/lib/borderLine.ts.
function isBorderText(text) {
  return /^[+\-=|\s]+$/.test(text);
}

// How many columns text takes: a wide character (Chinese, full-width punctuation, ...) counts 2, any other 1.
// The same rule and ranges as web/lib/textWidth.ts.
const WIDE_RANGES = [
  [0x1100, 0x115f], [0x2e80, 0x303e], [0x3041, 0x33ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xa000, 0xa4cf],
  [0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe30, 0xfe4f], [0xff00, 0xff60], [0xffe0, 0xffe6], [0x20000, 0x3fffd],
];
function textWidth(text) {
  let width = 0;
  for (const char of text) {
    const code = char.codePointAt(0);
    width += WIDE_RANGES.some(([first, last]) => code >= first && code <= last) ? 2 : 1;
  }
  return width;
}

// Prints the result of a group of checks. Returns true if there were problems.
function report(title, problems) {
  console.log(`${title}: ${problems.length ? "PROBLEMS" : "OK"}`);
  for (const problem of problems) console.log("  - " + problem);
  return problems.length > 0;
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
  // A touch screen, like the phones the page is shown at: the page draws its cursor differently on them.
  await browser.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  // A focused window, like the tab a person is looking at (headless Chrome has none, so focus events would not fire).
  await browser.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  let failed = false;
  // Plays sessions on the page at pageUrl, in the language of texts.
  const play = async (pageUrl, texts, list, label = "") => {
    const game = new Game(browser, texts);
    for (const [doors, rounds] of list) {
      await loadPage(browser, pageUrl); // a new game, as when the player refreshes the page
      const [problems, summary] = await playSession(game, doors, rounds);
      console.log(`${label}doors=${doors} rounds=${rounds}: ${problems.length ? "PROBLEMS" : "OK"}`);
      for (const problem of problems) console.log("  - " + problem);
      console.log(summary + "\n");
      failed ||= problems.length > 0;
    }
  };
  try {
    // English, reached from the address given ("/" sends this browser, which asks for English, to /en).
    await loadPage(browser, url);
    failed = report("Page (phone size)", await checkPage(browser, url, TEXTS.en)) || failed;
    failed = report("Short phone screen", await checkOpensAtTop(browser, url)) || failed;
    failed = report("Desktop size", await checkDesktop(browser, url)) || failed;
    await play(url, TEXTS.en, sessions);

    // Chinese: the smoke test (only with the standard sessions, not when one session was asked for).
    if (args.length === 0) {
      const chineseUrl = new URL(TEXTS.zh.path, url).href;
      await loadPage(browser, chineseUrl);
      failed = report("Chinese page (phone size)", await checkPage(browser, chineseUrl, TEXTS.zh)) || failed;
      await play(chineseUrl, TEXTS.zh, CHINESE_SESSIONS, "Chinese ");
      failed = report("Languages (redirect, switch)", await checkLanguages(browser, url)) || failed;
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
