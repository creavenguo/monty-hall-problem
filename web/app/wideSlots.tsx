import type { ReactNode } from "react";
import { isWide } from "@/lib/textWidth";

// Text as shown in the terminal: each wide character (e.g. Chinese) in its own slot exactly two columns wide
// (.wide in globals.css), so lines with wide characters line up with the rest. The browser's Chinese font draws
// a character a little narrower than two Latin characters; the slot makes up the difference, whatever the font.
// Text without wide characters is returned unchanged.
export function wideSlots(text: string): ReactNode {
  if (![...text].some(isWide)) {
    return text;
  }
  const nodes: ReactNode[] = [];
  let narrow = "";
  for (const char of text) {
    if (isWide(char)) {
      if (narrow) {
        nodes.push(narrow);
        narrow = "";
      }
      nodes.push(<span key={nodes.length} className="wide">{char}</span>);
    } else {
      narrow += char;
    }
  }
  if (narrow) {
    nodes.push(narrow);
  }
  return nodes;
}

// Text as shown in a line that lines up with nothing (the conversation): each run of wide characters in a span
// with a little extra letter-spacing (.wide-run in globals.css), so Chinese is not crammed at the terminal's small
// size. Other characters are left as they are. Text without wide characters is returned unchanged.
export function wideRuns(text: string): ReactNode {
  if (![...text].some(isWide)) {
    return text;
  }
  const nodes: ReactNode[] = [];
  let run = "";
  let runIsWide = false;
  const flush = () => {
    if (run) {
      nodes.push(runIsWide ? <span key={nodes.length} className="wide-run">{run}</span> : run);
    }
    run = "";
  };
  for (const char of text) {
    if (run && isWide(char) !== runIsWide) {
      flush();
    }
    runIsWide = isWide(char);
    run += char;
  }
  flush();
  return nodes;
}
