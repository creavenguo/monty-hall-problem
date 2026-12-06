import fs from "node:fs";
import path from "node:path";

// The results of the Java auto mode, copied here by hand from a run of `auto --max-doors=20 --rounds=1000`. Columns:
// number_of_doors,strategy,round,won,wins_so_far
const CSV_FILE = path.join(process.cwd(), "data", "monty-hall-results.csv");

// Statistics from the Java auto mode. For now it only shows what the data file holds.
// The file is read with readFileSync, so it is read once when the site is built, not on every visit.
export default function Statistics() {
  const rows = fs.readFileSync(CSV_FILE, "utf-8").trim().split("\n").slice(1) // without the header
    .map((line) => line.split(","));
  // reduce rather than Math.max(...values): spreading tens of thousands of values can exceed the argument limit.
  const doors = rows.map((row) => Number(row[0]));
  const minDoors = doors.reduce((a, b) => Math.min(a, b));
  const maxDoors = doors.reduce((a, b) => Math.max(a, b));
  const rounds = rows.map((row) => Number(row[2])).reduce((a, b) => Math.max(a, b));
  return (
    <main>
      <p>
        {rows.length.toLocaleString("en")} games, doors {minDoors}–{maxDoors},{" "}
        {rounds.toLocaleString("en")} rounds
      </p>
    </main>
  );
}
