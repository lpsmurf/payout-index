import data from "../data/snapshot.json";
import { nowLabel } from "./format";
import type { Snapshot } from "./types";

/** The committed snapshot, read at build time. */
export const snapshot = data as unknown as Snapshot;

export const POINT_LABEL = {
  deadline: "At deadline",
  announced: "At winner announcement",
  /** The current valuation is dated by the snapshot's price timestamp, never "Today". */
  today: nowLabel(snapshot.builtAt),
} as const;
