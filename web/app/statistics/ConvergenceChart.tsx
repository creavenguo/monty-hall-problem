"use client";

import { use } from "react";
import { browser } from "react-dom";
import { CartesianGrid, Line, LineChart, ReferenceDot, Tooltip, XAxis, YAxis, type TooltipContentProps }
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
type ConvergencePointKey = (typeof STRATEGIES)[number]["key"];

// Wins so far against rounds played, one line per strategy, for one door count, from round 0 to lastRound.
// Both axes run from 0 to lastRound, so charts for different door counts share the same scale.
// Drawn only in the browser (render it inside <Suspense>), for two reasons:
// - Recharts measures the page to size the chart, which only the browser can do.
// - Recharts keeps each chart's state in a Redux store, created when the chart is first drawn. Setting up the store,
//   Redux checks it with a test action whose name is made with Math.random(). The value is harmless, but with
//   cacheComponents Next.js refuses any Math.random() while prerendering, so the chart cannot be built ahead of time.
export default function ConvergenceChart({ points, lastRound }: { points: ConvergencePoint[]; lastRound: number }) {
  use(browser("Recharts sizes the chart from the page, and its Redux store uses Math.random() when it is created."));
  const shown = points.slice(0, lastRound + 1); // points[i] is round i
  const ticks = roundTicks(lastRound);
  // When the two lines end closer than a line of text, push their end labels apart (SWITCH up, STAY down, or the
  // reverse when STAY is higher). The plot area is the chart height minus the top margin, x-axis and bottom margin.
  const end = shown[shown.length - 1];
  const gap = ((end.switch - end.stay) / lastRound) * (CHART_HEIGHT - 16 - 40 - 12); // pixels, SWITCH above if > 0
  const push = (Math.max(0, 16 - Math.abs(gap)) / 2) * (gap >= 0 ? 1 : -1);
  // The end labels, padded so the two line up (the page's font is monospace): names to the longest name, rates to the
  // longer of the two, for example "SWITCH (67.1%)" over "STAY   (34.1%)". SVG text drops repeated spaces, so the
  // padding uses non-breaking spaces.
  const rate = (key: ConvergencePointKey) => ((100 * end[key]) / lastRound).toFixed(1);
  const nameWidth = Math.max(...STRATEGIES.map(({ name }) => name.length));
  const rateWidth = Math.max(...STRATEGIES.map(({ key }) => rate(key).length));
  const endLabel = (key: ConvergencePointKey, name: string) =>
    `${name.padEnd(nameWidth)} (${rate(key).padStart(rateWidth)}%)`.replaceAll(" ", "\u00A0");
  return (
    <LineChart responsive data={shown} style={{ width: "100%", height: CHART_HEIGHT }}
      margin={{ top: 16, right: 136, bottom: 12, left: 0 }}>
      <CartesianGrid stroke="var(--grid)" vertical={false} />
      <XAxis dataKey="round" type="number" domain={[0, lastRound]} ticks={ticks} tick={{ fill: "var(--muted)" }}
        stroke="var(--grid)" label={{ value: "Round", position: "insideBottom", offset: -4, fill: "var(--muted)" }}
        height={40} />
      {/* 20px wider than Recharts' 60px default, with "Wins" near the left edge, so the label stays clear of the
          tick numbers (up to "1000"). */}
      <YAxis domain={[0, lastRound]} ticks={ticks} tick={{ fill: "var(--muted)" }} stroke="var(--grid)" width={80}
        label={{ value: "Wins", angle: -90, position: "insideLeft", offset: 8, fill: "var(--muted)" }} />
      <Tooltip content={(props) => <RoundTooltip {...props} rounds={lastRound} />} cursor={{ stroke: "var(--muted)" }} />
      {STRATEGIES.map(({ key, name, color }) => (
        <Line key={key} dataKey={key} name={name} stroke={color} strokeWidth={2} dot={false}
          isAnimationActive={false} />
      ))}
      {/* Each strategy's name and win rate at the last round shown, at the end of its line, instead of a legend,
          for example "SWITCH (66.9%)" (endLabel): one invisible dot per line carrying the label. (A LabelList on the line would
          make a label element for every point, thousands per chart, which made the slider slow.) The right margin
          fits the longest label, "SWITCH (100.0%)". */}
      {STRATEGIES.map(({ key, name }) => (
        <ReferenceDot key={key} x={lastRound} y={end[key]} r={0}
          label={{ value: endLabel(key, name), position: "right",
            fill: "var(--foreground)", dy: key === "switch" ? -push : push }} />
      ))}
    </LineChart>
  );
}

// The most tick marks on an axis; the smallest round step that stays within it usually gives 5 or 6.
const MAX_TICKS = 6;

// Tick marks for an axis from 0 to lastRound: whole numbers at the smallest round step (1, 2, 2.5 or 5 times a power
// of 10) that gives at most MAX_TICKS marks, for example 0, 200, ..., 1000 or 0, 100, ..., 400 or 0, 2, ..., 10.
function roundTicks(lastRound: number): number[] {
  for (let power = 1; ; power *= 10) {
    for (const step of [1, 2, 2.5, 5].map((factor) => factor * power)) {
      const count = Math.floor(lastRound / step) + 1;
      if (Number.isInteger(step) && count <= MAX_TICKS) {
        return Array.from({ length: count }, (_, i) => i * step);
      }
    }
  }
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
