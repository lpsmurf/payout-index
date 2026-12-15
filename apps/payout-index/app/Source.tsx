import type { CallLogEntry, Maybe } from "@long-tail/core";

/** The calls behind a figure (constitution I): endpoint, parameters and time, no JavaScript. */
export function Source({ m, log }: { m: Maybe<number>; log: CallLogEntry[] }) {
  if (m.sources.length === 0) return null;
  const byId = new Map(log.map((e) => [e.id, e]));
  return (
    <details className="source">
      <summary aria-label="Show source">ⓘ</summary>
      <ul>
        {m.sources.map((r) => {
          const e = byId.get(r.callId);
          const params = e
            ? Object.entries(e.params)
                .map(([k, v]) => `${k}=${v}`)
                .join(" ")
            : "";
          return (
            <li key={r.callId}>
              <code>
                {r.source} {r.endpoint}
              </code>{" "}
              {params && <span className="params">{params}</span>} ·{" "}
              {r.asOf.replace("T", " ").slice(0, 19)} UTC
            </li>
          );
        })}
      </ul>
      {m.kind === "missing" && m.detail && <p>{m.detail}</p>}
    </details>
  );
}
