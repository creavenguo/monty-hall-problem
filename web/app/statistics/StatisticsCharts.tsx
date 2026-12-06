"use client";

import { Suspense, useDeferredValue, useState } from "react";
import ConvergenceChart, { CHART_HEIGHT, type ConvergencePoint } from "./ConvergenceChart";
import RoundSlider from "./RoundSlider";

/** The data of one chart: its door count and the wins so far after each round, from round 0. */
export type DoorsChart = { numDoors: number; points: ConvergencePoint[] };

// The round slider on its own panel, then the charts on a panel below it. The last round chosen with the slider is
// kept here and shown by every chart. It starts at the last round of the data, to show everything.
export default function StatisticsCharts({ charts, rounds }: { charts: DoorsChart[]; rounds: number }) {
  const [lastRound, setLastRound] = useState(rounds);
  // The charts follow the slider a moment behind while it is dragged, so the slider itself stays smooth.
  const shownRound = useDeferredValue(lastRound);
  return (
    <>
      <RoundSlider lastRound={lastRound} rounds={rounds} onChange={setLastRound} />
      <div className="statistics-panel">
        {charts.map(({ numDoors, points }) => (
          <section key={numDoors}>
            <h2>{numDoors} doors</h2>
            {/* The chart is drawn in the browser; until then, its space is kept empty so the page does not jump. */}
            <Suspense fallback={<div style={{ height: CHART_HEIGHT }} />}>
              <ConvergenceChart points={points} lastRound={shownRound} />
            </Suspense>
          </section>
        ))}
      </div>
    </>
  );
}
