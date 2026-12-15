"use client";

import { isFigure } from "@long-tail/core";
import { useState } from "react";
import { usd } from "../lib/format";
import { type Headline, POINTS } from "../lib/types";

/**
 * Total value of token rewards at the three points: one series, one hue, values labelled on the
 * bars. "By year" splits the same bars into small multiples on a shared scale.
 */
export function TotalsChart({
  overall,
  years,
  nowLabel,
}: {
  overall: Headline;
  years: { year: string; headline: Headline }[];
  nowLabel: string;
}) {
  const LABEL = { deadline: "Deadline", announced: "Announced", today: nowLabel } as const;
  const [split, setSplit] = useState(false);
  const panels = split
    ? years.map((y) => ({ title: y.year, h: y.headline }))
    : [{ title: "", h: overall }];
  const max = Math.max(
    1,
    ...panels.flatMap((p) =>
      POINTS.map((k) => (isFigure(p.h.totals[k].value) ? p.h.totals[k].value.value : 0)),
    ),
  );
  return (
    <figure className="chart">
      <fieldset className="toggle">
        <legend className="sr-only">View</legend>
        <button type="button" aria-pressed={!split} onClick={() => setSplit(false)}>
          All years
        </button>
        <button type="button" aria-pressed={split} onClick={() => setSplit(true)}>
          By year
        </button>
      </fieldset>
      <div className="panels">
        {panels.map((p) => (
          <div key={p.title || "all"} className="panel">
            {p.title && <h3>{p.title}</h3>}
            <div className="bars">
              {POINTS.map((k) => {
                const t = p.h.totals[k];
                const v = isFigure(t.value) ? t.value.value : 0;
                const tip = `${usd(t.value)} · ${t.listings} ${t.listings === 1 ? "listing" : "listings"}, ${t.tokens} ${t.tokens === 1 ? "token" : "tokens"}${t.notPriced ? ` · ${t.notPriced} not priced` : ""}`;
                return (
                  <button
                    type="button"
                    key={k}
                    className="bar-col"
                    aria-label={`${LABEL[k]}: ${tip}`}
                  >
                    <span className="bar-value">{usd(t.value)}</span>
                    <div className="bar" style={{ height: `${(v / max) * 100}%` }} />
                    <span className="bar-label">
                      {LABEL[k]}
                      {t.notPriced > 0 && ` (${t.notPriced} not priced)`}
                    </span>
                    <span className="tip" role="tooltip">
                      {tip}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}
