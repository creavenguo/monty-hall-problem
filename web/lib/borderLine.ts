// True for a box line that is only border: "+-----+", "+=====+", "+----+----+" or an empty row "|     |".
// Screen readers would read these out character by character, so the page hides them from screen readers.
export function isBorderLine(text: string): boolean {
  return /^[+\-=|\s]+$/.test(text);
}
