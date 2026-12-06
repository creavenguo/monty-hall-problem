"use client";

import { Suspense, useDeferredValue, useState } from "react";
import ConvergenceChart, { CHART_HEIGHT, type ConvergencePoint } from "./ConvergenceChart";

/** The data of one chart: its door count and the wins so far after each round, from round 0. */
export type DoorsChart = { numDoors: number; points: ConvergencePoint[] };

// The rounds the quick buttons show, besides all of them; buttons for counts the data does not reach are left out.
const QUICK_ROUNDS = [10, 100];

// The round slider and the charts. The slider sets the last round shown, for every chart at once: rounds always
// start at 0, so it has only one handle. It starts at the last round of the data, to show everything.
export default function StatisticsCharts({ charts, rounds }: { charts: DoorsChart[]; rounds: number }) {
  const [lastRound, setLastRound] = useState(rounds);
  // The charts follow the slider a moment behind while it is dragged, so the slider itself stays smooth.
  const shownRound = useDeferredValue(lastRound);
  const quickRounds = [...QUICK_ROUNDS.filter((count) => count < rounds), rounds];
  return (
    <>
      <div className="round-slider">
        <label htmlFor="last-round">Rounds 0–{lastRound.toLocaleString("en")}</label>
        <input id="last-round" type="range" min={1} max={rounds} step={1} value={lastRound}
          onChange={(event) => setLastRound(Number(event.target.value))} />
        <div className="round-slider-buttons">
          {quickRounds.map((count) => (
            <button key={count} type="button" aria-pressed={lastRound === count} onClick={() => setLastRound(count)}>
              {count === rounds ? `All ${count.toLocaleString("en")}` : `First ${count.toLocaleString("en")}`}
            </button>
          ))}
        </div>
      </div>
      {charts.map(({ numDoors, points }) => (
        <section key={numDoors}>
          <h2>{numDoors} doors</h2>
          {/* The chart is drawn in the browser; until then, its space is kept empty so the page does not jump. */}
          <Suspense fallback={<div style={{ height: CHART_HEIGHT }} />}>
            <ConvergenceChart points={points} lastRound={shownRound} />
          </Suspense>
        </section>
      ))}
    </>
  );
}
