// How many columns text takes in the terminal: like a real terminal, a wide character (Chinese, Japanese and Korean
// characters, and full-width punctuation such as "，" and "！") takes two columns, every other character one.
// On the page, each wide character is drawn in a slot exactly two columns wide (see wideSlots.tsx), so boxes line up.

// The Unicode ranges of wide characters (East Asian Wide and Fullwidth), the ones the game can show.
const WIDE_RANGES: [number, number][] = [
  [0x1100, 0x115f], // Hangul Jamo
  [0x2e80, 0x303e], // CJK radicals, symbols and punctuation (、。「」 and the ideographic space)
  [0x3041, 0x33ff], // Hiragana, Katakana, CJK compatibility
  [0x3400, 0x4dbf], // CJK Unified Ideographs Extension A
  [0x4e00, 0x9fff], // CJK Unified Ideographs (the common Chinese characters)
  [0xa000, 0xa4cf], // Yi
  [0xac00, 0xd7a3], // Hangul syllables
  [0xf900, 0xfaff], // CJK compatibility ideographs
  [0xfe30, 0xfe4f], // CJK compatibility forms
  [0xff00, 0xff60], // Full-width forms (，！？：（）)
  [0xffe0, 0xffe6], // Full-width signs
  [0x20000, 0x3fffd], // CJK Unified Ideographs Extensions B and later
];

export function isWide(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return WIDE_RANGES.some(([first, last]) => code >= first && code <= last);
}

export function textWidth(text: string): number {
  let width = 0;
  for (const char of text) {
    width += isWide(char) ? 2 : 1;
  }
  return width;
}

// Like padEnd and padStart, but counting columns, so text with wide characters is padded correctly.
export function padEndColumns(text: string, width: number): string {
  return text + " ".repeat(Math.max(0, width - textWidth(text)));
}

export function padStartColumns(text: string, width: number): string {
  return " ".repeat(Math.max(0, width - textWidth(text))) + text;
}
