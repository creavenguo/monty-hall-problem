import fs from "node:fs";
import path from "node:path";
import { Suspense } from "react";
import ConvergenceChart, { CHART_HEIGHT, type ConvergencePoint } from "./ConvergenceChart";

// The results of the Java auto mode, copied here by hand from a run of `auto --max-doors=20 --rounds=1000`. Columns:
// number_of_doors,strategy,round,won,wins_so_far
const CSV_FILE = path.join(process.cwd(), "data", "monty-hall-results.csv");

// How many rounds the charts show, from round 1.
const CHART_ROUNDS = 1000;

// Statistics from the Java auto mode: for now, one chart of the wins so far with 3 doors.
// The file is read with readFileSync, so it is read once when the site is built, not on every visit.
export default function Statistics() {
  const rows = fs.readFileSync(CSV_FILE, "utf-8").trim().split("\n").slice(1) // without the header
    .map((line) => line.split(","));
  return (
    <main className="statistics">
      <h2>3 doors</h2>
      {/* The chart is drawn in the browser; until then, its space is kept empty so the page does not jump. */}
      <Suspense fallback={<div style={{ height: CHART_HEIGHT }} />}>
        <ConvergenceChart points={convergencePoints(rows, 3)} />
      </Suspense>
    </main>
  );
}

// The wins so far for STAY and SWITCH after each of the first CHART_ROUNDS rounds with the given number of doors,
// starting from round 0 (no games played yet, so no wins).
function convergencePoints(rows: string[][], numDoors: number): ConvergencePoint[] {
  const points: ConvergencePoint[] = Array.from({ length: CHART_ROUNDS + 1 },
    (_, round) => ({ round, stay: 0, switch: 0 }));
  for (const [doors, strategy, round, , winsSoFar] of rows) {
    if (Number(doors) === numDoors && Number(round) <= CHART_ROUNDS) {
      points[Number(round)][strategy === "STAY" ? "stay" : "switch"] = Number(winsSoFar);
    }
  }
  return points;
}
