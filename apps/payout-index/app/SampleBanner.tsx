import { snapshot } from "../lib/snapshot";

export function SampleBanner() {
  if (snapshot.source !== "fixture") return null;
  return (
    <p className="banner">
      Sample data: these listings are synthetic test fixtures, not real Superteam rewards. Run{" "}
      <code>pnpm snapshot</code> to build the real index.
    </p>
  );
}
