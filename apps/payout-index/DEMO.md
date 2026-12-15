# Payout Index: demo script (under 3 minutes)

For the submission video. Record at 1280×800 or larger, one take per scene.

## Before recording
- Build the real snapshot with the CoinGecko key and commit it, so the sample-data banner is gone:
  `pnpm --filter @long-tail/payout-index snapshot`. Check `data/snapshot.json` says it is not a fixture.
- Deploy (see the README's Deploy section). The site is static, so the deployed numbers are exactly
  the committed snapshot.
- Write down the real headline figures before recording and replace the bracketed placeholders below.
- Pick two tokens for the leaderboard scene: one that held up and one that fell hard. Pick one
  listing with several winners for the listing scene.

## Script
| Time | On screen | Say |
|---|---|---|
| 0:00 | Home page headline | "Superteam pays a lot of its rewards in tokens, not dollars. So what were those rewards really worth to the people who won them?" |
| 0:15 | Headline totals and the chart | "[N] token-paid listings. Promised at [$X] at the deadline, worth [$Y] when winners were announced, and [$Z] today. Winners who held got [P %]." |
| 0:45 | Payout tokens leaderboard | "Which payout tokens held up? [Token A] is up, [Token B] lost most of its value. Small samples are flagged, so one listing doesn't make a trend." |
| 1:15 | Open one listing | "One listing: the reward for each place, valued at the deadline, at the announcement and today." |
| 1:35 | Mint audit on the listing or token | "Solana side: each payout token's mint is read on chain. Supply, and whether someone can still mint more or freeze winners' accounts." |
| 1:55 | Methodology page | "How it's counted: the last CoinGecko price at or before each moment. Tokens without a price are counted as not priced, never as zero." |
| 2:15 | Tap a source link on one number | "Every number shows the CoinGecko endpoint and the time that produced it." |
| 2:30 | Download CSV | "And the whole index is one CSV away, for anyone who wants to check it." |
| 2:45 | Footer attribution | "Payout Index. What Superteam really paid. Data by CoinGecko." |

## Do not say
- That payouts are verified on Solana. Payout transactions and winner wallets are only visible to
  sponsors, so the index uses the winner announcement as the payout moment (see Methodology).

## Shots to keep as screenshots for the README
1. Headline and chart.
2. Payout tokens leaderboard.
3. One listing with its three values.
4. Methodology or a source panel.
