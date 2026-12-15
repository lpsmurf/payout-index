import { CoinGeckoAttribution } from "@long-tail/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { date, observationNote, pct, tokens, usd } from "../../../lib/format";
import { POINT_LABEL, snapshot } from "../../../lib/snapshot";
import { POINTS } from "../../../lib/types";
import { SampleBanner } from "../../SampleBanner";
import { Source } from "../../Source";

export const dynamicParams = false;

export function generateStaticParams() {
  return snapshot.listings.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = snapshot.listings.find((x) => x.slug === slug);
  return { title: l ? `${l.title} · Payout Index` : "Payout Index" };
}

export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = snapshot.listings.find((x) => x.slug === slug);
  if (!l) notFound();
  const log = snapshot.callLog;
  const places = Object.entries(l.rewards).sort(([a], [b]) => Number(a) - Number(b));
  return (
    <main>
      <SampleBanner />
      <p>
        <Link href="/">← Payout Index</Link>
      </p>
      <h1>{l.title}</h1>
      <p className="muted">
        {l.sponsor} · {l.type} · deadline {date(l.deadline)} · winners announced{" "}
        {date(l.announcedAt)}
      </p>
      <h2>Rewards</h2>
      <table className="board kv">
        <tbody>
          {places.map(([place, amount]) => (
            <tr key={place}>
              <td>{place === "99" ? "Each bonus spot" : `Place ${place}`}</td>
              <td>
                {tokens(amount)} {l.token.symbol}
              </td>
            </tr>
          ))}
          <tr>
            <td>
              <strong>Promised to {l.winners || "all"} winners</strong>
            </td>
            <td>
              <strong>
                {tokens(l.tokens.value)} {l.token.symbol}
              </strong>
              <Source m={l.tokens} log={log} />
            </td>
          </tr>
        </tbody>
      </table>
      <h2>Worth</h2>
      <table className="board kv">
        <tbody>
          {POINTS.map((p) => (
            <tr key={p}>
              <td>{POINT_LABEL[p]}</td>
              <td>
                {usd(l.values[p])}
                <Source m={l.values[p]} log={log} />
                {p !== "today" && l.priceObservations?.[p] && (
                  <div className="muted">{observationNote(l.priceObservations[p])}</div>
                )}
              </td>
            </tr>
          ))}
          <tr>
            <td>Held since the announcement</td>
            <td>
              {pct(l.held)}
              <Source m={l.held} log={log} />
            </td>
          </tr>
        </tbody>
      </table>
      <p className="muted">
        Payout transactions are not public, so the announcement date stands in for payout
        (&ldquo;announced, payout not verified&rdquo;). Token mint:{" "}
        <a
          href={`https://explorer.solana.com/address/${l.token.mint}`}
          target="_blank"
          rel="noreferrer"
        >
          <code>{l.token.mint}</code>
        </a>
      </p>
      <CoinGeckoAttribution variant="both" className="attribution" />
    </main>
  );
}
