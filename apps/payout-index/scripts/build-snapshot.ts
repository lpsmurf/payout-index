/**
 * Builds data/snapshot.json (spec 002 FR-001, SC-004). Server-side only: reads COINGECKO_API_KEY
 * and SOLANA_RPC_URL from the environment. Usage:
 *   pnpm --filter @long-tail/payout-index snapshot [--limit N]
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CoinGeckoClient } from "@long-tail/core/server";
import { buildSnapshot } from "../lib/data/snapshot";
import { SuperteamClient } from "../lib/data/superteam";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "snapshot.json");
const limitArg = process.argv.indexOf("--limit");
const limit = limitArg > 0 ? Number(process.argv[limitArg + 1]) : undefined;

const coingecko = CoinGeckoClient.fromEnv(process.env);
const snapshot = await buildSnapshot({
  superteam: new SuperteamClient(),
  coingecko,
  rpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
  ...(limit && Number.isFinite(limit) ? { limit } : {}),
  onProgress: (m) => console.log(m),
});
await mkdir(dirname(out), { recursive: true });
await writeFile(out, `${JSON.stringify(snapshot, null, 1)}\n`);
console.log(
  `Wrote ${out}: ${snapshot.listings.length} listings, ${snapshot.tokens.length} tokens, ${snapshot.callLog.length} calls.`,
);
