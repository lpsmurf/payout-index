# Payout Index

What Superteam rewards paid in tokens were worth at the deadline, at payout and at the latest snapshot.

**Track:** Analytics, Data & Media · Long Tail hackathon (CoinGecko API × Superteam)
**Live:** https://payout-index.vercel.app · **Code:** https://github.com/lpsmurf/payout-index · **Demo video (≤ 3 min):** coming soon

<p align="center">
  <img src="./docs/assets/screen-home.png" alt="Payout Index: what Superteam token rewards were worth at the deadline, at announcement and at the snapshot" width="880" />
</p>
<p align="center">
  <img src="./docs/assets/screen-more.png" alt="Payout Index: the payout tokens and listings behind the totals" width="430" />
  <img src="./docs/assets/screen-detail.png" alt="Payout Index: how the numbers are calculated" width="430" />
</p>

## What it does
Values every Superteam Earn reward paid in a token other than a stablecoin at three points: the
deadline, the winner announcement (the closest public proxy for payout) and the snapshot time. The site reads a
committed snapshot; stories are in `specs/002-payout-index/spec.md`, the video script in
[DEMO.md](DEMO.md).

Build the snapshot (server-side, needs the CoinGecko key):

```bash
pnpm --filter @long-tail/payout-index snapshot            # all token-paid listings
pnpm --filter @long-tail/payout-index snapshot --limit 50  # newest 50, for a quick run
```

It writes `data/snapshot.json` with every figure and the full call log.

### Methodology
- Listings: `GET superteam.fun/api/listings?status=completed&context=all`, then details and
  winners per token-paid listing. Stablecoin rewards and variable or range compensation are left
  out and counted.
- Tokens promised = the reward for each winning place, bonus spots included (place 99).
- Price at a point = the last CoinGecko price at or before it, within 3 days. A token without a
  price at a point is left out of that point's total and counted as "not priced", never as zero.
- Held = value at the snapshot ÷ value at announcement − 1, weighted by value at announcement.
- Payout transactions and winner wallets are not public (only sponsors see them), so payouts are
  not verified on Solana. Solana is read for a mint audit instead.

## Setup
Requirements: Node 22.18+, pnpm 10, a CoinGecko Pro API key (Analyst plan or higher).

```bash
pnpm install
cp .env.example apps/payout-index/.env.local   # fill in COINGECKO_API_KEY and the other values
pnpm --filter @long-tail/payout-index dev
```

Open http://localhost:3000. Tests run offline: `pnpm test`.

## Environment
See `.env.example`. Every key is read on the server only and never reaches the browser.

## How CoinGecko API is used
| Endpoint | What it powers |
|---|---|
| `GET /coins/{id}/contract/{contract_address}` (id `solana`) | Reward mint to coin id |
| `GET /onchain/networks/solana/tokens/{address}/info` | Coin id and name for tokens the first call doesn't know |
| `GET /coins/{id}/market_chart/range` | Price at the deadline and at the announcement |
| `GET /onchain/networks/solana/tokens/{token_address}/ohlcv/day` | Daily close for tokens without a coin id |
| `GET /simple/price` | Price at snapshot |
| `GET /onchain/simple/networks/solana/token_price/{addresses}` | Price at snapshot for tokens without a coin id |

Every figure on screen links to the endpoint and time that produced it.

## How Solana is used
Each payout token's mint is read with `getAccountInfo`: current supply, and whether a mint or freeze
authority is still set. An open mint authority means the supply can still grow after rewards were
paid; a freeze authority means winners' token accounts can be frozen. Nothing is signed: the app is
read-only and never holds a private key.

## Deploy (Vercel)
One Vercel project per app, all from this repository.

1. New Project → import the repository → **Root Directory** `apps/payout-index`. Leave "Include
   files outside the root directory" on (the app builds `packages/core` from source).
2. `vercel.json` in this folder sets the framework, a filtered pnpm install and an ignore step that
   skips a build when nothing in this app, `packages/core` or the lockfile changed.
3. The site reads the committed `data/snapshot.json` at build time, so no CoinGecko key is needed on
   Vercel. Build the real snapshot locally and commit it before the production deploy; until then
   the page shows the sample-data banner.
4. Environment variables, names only here (the snapshot script reads `COINGECKO_API_KEY` and
   `SOLANA_RPC_URL` locally; the site needs neither):

   | Name | Required | Notes |
   |---|---|---|
   | `ENABLE_EXPERIMENTAL_COREPACK` | yes | `1`, so Vercel uses the pnpm version in `packageManager` |

5. Deploy. The Production URL goes in the **Live** line above and in the submission.

## Built during the hackathon
All code was written from 1 Dec 2026 onward. Nothing has been ported so far.

## Attribution
Data provided by [CoinGecko](https://www.coingecko.com/en/api).
