"use client";

import { type CallLogEntry, isFigure, type Maybe } from "@long-tail/core";
import Link from "next/link";
import { useState } from "react";
import { pct, tokens, usd } from "../lib/format";
import { coverageNote } from "../lib/totals";
import type { TokenCoverage, TokenRow } from "../lib/types";
import { Source } from "./Source";

type Key = "change" | "listings" | "deadline" | "today";

const num = (m: Maybe<number>) => (isFigure(m) ? m.value : Number.NEGATIVE_INFINITY);
const val = (r: TokenRow, k: Key) =>
  k === "listings" ? r.listings : k === "change" ? num(r.change) : num(r.values[k]);

/** Payout tokens (spec 002 US2): sortable; ties break by value at the deadline. */
export function Leaderboard({
  rows,
  log,
  nowLabel,
  coverage,
}: {
  rows: TokenRow[];
  coverage: Record<string, TokenCoverage>;
  log: CallLogEntry[];
  nowLabel: string;
}) {
  const [key, setKey] = useState<Key>("change");
  const sorted = [...rows].sort(
    (a, b) => val(b, key) - val(a, key) || num(b.values.deadline) - num(a.values.deadline),
  );
  const th = (k: Key, label: string) => (
    <th aria-sort={key === k ? "descending" : "none"}>
      <button type="button" onClick={() => setKey(k)}>
        {label}
        {key === k ? " ↓" : ""}
      </button>
    </th>
  );
  return (
    <div className="table-wrap">
      <table className="board">
        <thead>
          <tr>
            <th>Token</th>
            {th("listings", "Listings")}
            <th>Tokens promised</th>
            {th("deadline", "At deadline")}
            {th("today", nowLabel)}
            {th("change", "Change")}
            <th>Best / worst listing</th>
            <th>Mint</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const c = coverage[r.mint] ?? {
              listings: r.listings,
              deadline: r.listings,
              today: r.listings,
              matched: r.listings,
            };
            const dNote = coverageNote(c.deadline, c.listings);
            const tNote = coverageNote(c.today, c.listings);
            return (
              <tr key={r.mint}>
                <td>
                  <strong>{r.symbol}</strong>
                  {r.smallSample && <span className="flag">small sample</span>}
                </td>
                <td>{r.listings}</td>
                <td>{tokens(r.tokens)}</td>
                <td>
                  {usd(r.values.deadline)}
                  <Source m={r.values.deadline} log={log} />
                  {dNote && <span className="flag">{dNote}</span>}
                </td>
                <td>
                  {usd(r.values.today)}
                  <Source m={r.values.today} log={log} />
                  {tNote && <span className="flag">{tNote}</span>}
                </td>
                <td className={isFigure(r.change) && r.change.value < 0 ? "down" : "up"}>
                  {pct(r.change)}
                  <Source m={r.change} log={log} />
                  <span className="muted">
                    {" "}
                    matched subset: {c.matched} of {c.listings} listings priced at both points
                  </span>
                </td>
                <td>
                  {r.best && <Link href={`/l/${r.best.slug}`}>{r.best.slug}</Link>}
                  {r.worst && (
                    <>
                      {" / "}
                      <Link href={`/l/${r.worst.slug}`}>{r.worst.slug}</Link>
                    </>
                  )}
                </td>
                <td>
                  {r.audit ? (
                    <span title="Read on Solana with getAccountInfo">
                      {r.audit.mintAuthority ? "mintable" : "fixed supply"}
                      {r.audit.freezeAuthority ? " · freezable" : ""}
                    </span>
                  ) : (
                    "n/a"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
