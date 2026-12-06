"use client";

import { use } from "react";
import { browser } from "react-dom";
import { CartesianGrid, LabelList, Line, LineChart, Tooltip, XAxis, YAxis, type TooltipContentProps }
  from "recharts";

/** The chart's height in pixels, also used for the space kept for it until it is drawn. */
export const CHART_HEIGHT = 320;

/** One point of the chart: the wins so far for each strategy after a round (round 0: before the first game). */
export type ConvergencePoint = { round: number; stay: number; switch: number };

// The two strategies, in the order they are played. Colours are defined in globals.css (--stay, --switch).
const STRATEGIES = [
  { key: "stay", name: "STAY", color: "var(--stay)" },
  { key: "switch", name: "SWITCH", color: "var(--switch)" },
] as const;

// Wins so far against rounds played, one line per strategy, for one door count.
// The y-axis runs from 0 to the number of rounds, so charts for different door counts share the same scale.
// Drawn only in the browser (render it inside <Suspense>), for two reasons:
// - Recharts measures the page to size the chart, which only the browser can do.
// - Recharts keeps each chart's state in a Redux store, created when the chart is first drawn. Setting up the store,
//   Redux checks it with a test action whose name is made with Math.random(). The value is harmless, but with
//   cacheComponents Next.js refuses any Math.random() while prerendering, so the chart cannot be built ahead of time.
export default function ConvergenceChart({ points }: { points: ConvergencePoint[] }) {
  use(browser("Recharts sizes the chart from the page, and its Redux store uses Math.random() when it is created."));
  const rounds = points[points.length - 1].round;
  const ticks = [0, 1, 2, 3, 4].map((quarter) => Math.round((rounds * quarter) / 4)); // 0, 25, 50, 75, 100
  return (
    <LineChart responsive data={points} style={{ width: "100%", height: CHART_HEIGHT }}
      margin={{ top: 16, right: 64, bottom: 8, left: 0 }}>
      <CartesianGrid stroke="var(--grid)" vertical={false} />
      <XAxis dataKey="round" type="number" domain={[0, rounds]} ticks={ticks} tick={{ fill: "var(--muted)" }}
        stroke="var(--grid)" label={{ value: "Round", position: "insideBottom", offset: -4, fill: "var(--muted)" }}
        height={40} />
      {/* 20px wider than Recharts' 60px default, with "Wins" near the left edge, so the label stays clear of the
          tick numbers (up to "1000"). */}
      <YAxis domain={[0, rounds]} ticks={ticks} tick={{ fill: "var(--muted)" }} stroke="var(--grid)" width={80}
        label={{ value: "Wins", angle: -90, position: "insideLeft", offset: 8, fill: "var(--muted)" }} />
      <Tooltip content={(props) => <RoundTooltip {...props} rounds={rounds} />} cursor={{ stroke: "var(--muted)" }} />
      {STRATEGIES.map(({ key, name, color }) => (
        <Line key={key} dataKey={key} name={name} stroke={color} strokeWidth={2} dot={false}
          isAnimationActive={false}>
          {/* The strategy's name at the end of its line, instead of a legend. */}
          <LabelList position="right" fill="var(--foreground)"
            valueAccessor={(_, index) => (index === points.length - 1 ? name : null)} />
        </Line>
      ))}
    </LineChart>
  );
}

// The box shown when hovering over a round: the round, then each strategy's wins so far and its win rate so far
// (wins / rounds played), in the same order and colours as the lines. Names and numbers are padded so the numbers
// line up (the page's font is monospace):
//   Round 515
//   ━ STAY     170 wins (33.0%)
//   ━ SWITCH   350 wins (68.0%)
// At round 0 no game has been played yet, so there is no rate to show.
function RoundTooltip({ active, payload, rounds }: TooltipContentProps & { rounds: number }) {
  const point: ConvergencePoint | undefined = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }
  const nameWidth = Math.max(...STRATEGIES.map(({ name }) => name.length));
  const winsWidth = String(rounds).length;
  const rate = (wins: number) =>
    point.round === 0 ? "" : ` ${`(${((100 * wins) / point.round).toFixed(1)}%)`.padStart("(100.0%)".length)}`;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-round">Round {point.round}</div>
      {STRATEGIES.map(({ key, name, color }) => (
        <div key={key}>
          <span className="chart-tooltip-sample" style={{ background: color }} aria-hidden="true" />
          {name.padEnd(nameWidth)} {String(point[key]).padStart(winsWidth)} wins{rate(point[key])}
        </div>
      ))}
    </div>
  );
}
