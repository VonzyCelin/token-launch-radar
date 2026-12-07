# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/VonzyCelin/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/VonzyCelin/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar — every DefiLlama protocol that still records no token, ranked by what its launch would be worth. **198 rows**: the full 40-protocol watchlist (TVL ≥ $50M, no token) plus every other pre-token protocol that passes the launch-candidate rule. Each row carries an implied launch value, launch odds, an expected value and a 7-step farm plan. A static dashboard (`dashboard/`) shows the board, a detail view for every protocol, live-token, model and category views — with no network.

## The model (vz-comps-1)

Fitted from the sealed snapshot itself on every run; no protocol name is special-cased.

```
peerMultiple(cat) = clip( (n · median(mcap/TVL of the category's tokenized peers)
                           + 4 · globalMedian) / (n + 4), 0.02, 1.5 )
growth    = 1 + clamp(change_7d, −60%, +120%) × 0.5
maturity  = 0.6 + min(age_days, 1095) / 1095 × 0.4   (unknown age: 365 days)
breadth   = 1 + min(chains − 1, 4) × 0.03
implied   = TVL × peerMultiple × growth × maturity × breadth
launch odds = empirical cohort rate by age bucket (share of dated protocols
              like this one that already have a token)
expected  = implied × launch odds
```

Calibration on this snapshot (2026-11-14, 758 protocols): 128 tokenized comps, global median mcap/TVL **0.2138×**, log-log fit `log(mcap) = 6.965 + 0.522 · log(TVL)` (R² 0.194), peer-multiple-only median |log error| against real market caps 1.26 (the peer multiple alone is a blunt instrument — growth, maturity and breadth are what separate the rows). Launch odds rise with age: 26% (0–180d), 37% (180–365d), 38% (365–730d), 61% (730–1100d), 85% (1100d+).

Top of the board: Steakhouse Financial ($1.87B implied, $2.75B TVL), Sentora Curator ($1.74B), Gauntlet ($1.11B). Risk Curators hold the most combined implied value ($5.95B across 34 rows).

## The board

| Step | Count |
| --- | --- |
| Protocols in the snapshot | 758 |
| Record no token | 342 |
| Rankable (not wrapped / staked / bridged, not an exchange, not a versioned pool) | 198 |
| On the watchlist (TVL ≥ $50M) | 40 |
| **Rows on the board** | **198** |

A protocol is ranked when it records no token and passes the same exclusions the watchlist rule uses. The 30 largest protocols whose tokens already trade are set aside in the Live tokens view at market value, never mixed into the ranking.

## Farm plans

Seven steps per protocol, derived from its category, chains, TVL and age — capital by TVL ($50 / $100 / $150 / $250), gas priced by main chain, hold by age, a second qualifying action per category, and a safety rule: claim only from a link the protocol itself publishes, never pay to claim.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Node 22.18 or later, standard library only. The run writes `board.json` (the ranked rows, with the fitted model report), `data.js` (the dashboard's data), copies of `dashboard/` and `screenshots/`, and `dossier.json` (built with `vendor/makefun-board.ts`) into the output directory. Two runs on the same snapshot write the same bytes.

## Caveats

The board says a protocol *records* no token, never that it has none: a protocol on the list may still have a token its DefiLlama record does not carry. Implied value is the model's claim about a launch that may never happen, not a price and not a prediction of whether or when a token is issued.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
