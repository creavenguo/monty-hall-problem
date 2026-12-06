import fs from "node:fs";
import path from "node:path";
import type { ConvergencePoint } from "./ConvergenceChart";
import StatisticsCharts, { type DoorsChart } from "./StatisticsCharts";

// The results of the Java auto mode, copied here by hand from a run of `auto --max-doors=20 --rounds=1000`. Columns:
// number_of_doors,strategy,round,won,wins_so_far
const CSV_FILE = path.join(process.cwd(), "data", "monty-hall-results.csv");

// The most doors charted: from about 10 doors on, staying and switching win almost equally often, so more charts
// add nothing. The data file may hold more door counts; they are left out.
const MAX_CHART_DOORS = 10;

// How many rounds the charts can show, from round 0; the round slider picks how many of them are shown.
const CHART_ROUNDS = 1000;

// Statistics from the Java auto mode: one chart of the wins so far for each door count in the data file up to
// MAX_CHART_DOORS (3 to 10), under the round slider.
// The file is read with readFileSync, so it is read once when the site is built, not on every visit.
export default function Statistics() {
  const rows = fs.readFileSync(CSV_FILE, "utf-8").trim().split("\n").slice(1) // without the header
    .map((line) => line.split(","));
  return (
    <main className="statistics">
      <StatisticsCharts charts={doorsCharts(rows)} rounds={CHART_ROUNDS} />
    </main>
  );
}

// One chart for each door count in the rows up to MAX_CHART_DOORS, fewest doors first: the wins so far for STAY and SWITCH after each of
// the first CHART_ROUNDS rounds, starting from round 0 (no games played yet, so no wins).
function doorsCharts(rows: string[][]): DoorsChart[] {
  const pointsByDoors = new Map<number, ConvergencePoint[]>();
  for (const [doors, strategy, round, , winsSoFar] of rows) {
    const numDoors = Number(doors);
    if (numDoors > MAX_CHART_DOORS || Number(round) > CHART_ROUNDS) {
      continue;
    }
    let points = pointsByDoors.get(numDoors);
    if (!points) {
      points = Array.from({ length: CHART_ROUNDS + 1 }, (_, i) => ({ round: i, stay: 0, switch: 0 }));
      pointsByDoors.set(numDoors, points);
    }
    points[Number(round)][strategy === "STAY" ? "stay" : "switch"] = Number(winsSoFar);
  }
  return [...pointsByDoors].map(([numDoors, points]) => ({ numDoors, points })).sort((a, b) => a.numDoors - b.numDoors);
}
