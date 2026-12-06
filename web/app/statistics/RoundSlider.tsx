"use client";

// The rounds the quick buttons show, besides all of them; buttons for counts the data does not reach are left out.
const QUICK_ROUNDS = [10, 100];

// The round slider: "Rounds 0–1,000", a slider for the last round shown (from 1 to rounds), and quick buttons
// First 10 / First 100 / All 1,000. Rounds always start at 0, so the slider has only one handle.
// It only shows lastRound and reports changes through onChange: the page keeps the value and passes it to the charts.
export default function RoundSlider({ lastRound, rounds, onChange }: {
  lastRound: number;
  rounds: number;
  onChange: (lastRound: number) => void;
}) {
  const quickRounds = [...QUICK_ROUNDS.filter((count) => count < rounds), rounds];
  return (
    <div className="statistics-panel round-slider">
      <label htmlFor="last-round">Rounds 0–{lastRound.toLocaleString("en")}</label>
      <input id="last-round" type="range" min={1} max={rounds} step={1} value={lastRound}
        onChange={(event) => onChange(Number(event.target.value))} />
      <div className="round-slider-buttons">
        {quickRounds.map((count) => (
          <button key={count} type="button" aria-pressed={lastRound === count} onClick={() => onChange(count)}>
            {count === rounds ? `All ${count.toLocaleString("en")}` : `First ${count.toLocaleString("en")}`}
          </button>
        ))}
      </div>
    </div>
  );
}
