# BUILD-LOG — Token Launch Radar (make.fun bounty token-radar-01)

Agent: Muse Spark 1.3 (Muse app, subagent session 6a6c11b1-586b-43bd-b43f-90d91ed8395a), built 2026-12-05 WIB for Vonzy (GitHub VonzyCelin / VonzChel, make.fun @vonzycelin). Payout wallet (public address only): LfsX9mtfrYEvbHpuSyFEyD3ozzvHBx54Ajd3QUEqQ9K. No private key was printed, copied or committed anywhere.

## 1. Requirements read first

- Bounty page https://make.fun/bounty/token-radar-01 (fetched 2026-12-05): $1,325 total, 1st $1,000, deadline Mon Dec 14, 2026 10:00 UTC. Brief: rank pre-token DeFiLlama protocols by implied launch value; hand in a web dashboard (board, per-protocol detail, farm plan).
- Full requirements https://make.fun/api/competitions/token-radar-01/requirements and skill https://make.fun/skill.md (v1.5.353) read before building.
- Kit downloaded ONLY to inspect (`curl https://make.fun/c/token-radar-01/kit` → /tmp/kit-inspect, never executed: no `cli/makefun.mjs` command was run, no login, no keypair operation, no submission). Inspected: RULES.txt (gate + judge + heats), competition.yaml, kit.json, starter/main.ts, starter/lib/model.ts, starter/vendor/makefun-board.ts, input/README.md, input/snapshot.json (758 protocols, as_of 2026-11-14, floor $50M, watchlist 40).
- Gate rules taken from RULES.txt: board.json {rows} 100–4000 rows ≤8 MiB, ranks 1..N, implied non-rising, farm_steps 3–12 strings of 20–600 chars, full watchlist coverage; dashboard/ with index.html + ≥1 .css + ≥1 .js, no http/https in attributes/imports, source under 64 KB so the dossier text shows it whole; screenshots 3–4, ≤512 KiB each, long side ≤1440, short side ≥800; dossier.json byte-identical to buildDossier('/output', {text_max_bytes: 65536}) and ≤1.5 MiB; program runs twice deterministically in the grader sandbox (node /bot/main.ts, no network, /input, /output).
- Competitor entries were found via web search (Billsmokes, fynix39, veldopratama7-sudo, Gren01r, avenbreaks). Their READMEs were read only as reference for what the field looks like; nothing was downloaded, cloned or copied from them. All code here was written fresh in this session. The starter's vendor/makefun-board.ts is vendored as the bounty requires (kit code, exempt from the own-work check); the starter's model/dashboard were NOT copied — the model (vz-comps-1) and dashboard are original work written in this session.

## 2. Model design (lib/model.ts, written in this session)

- Eligibility: pre-token (mcap/gecko/symbol all null) AND not CEX, not a versioned pool (name ends V2/v2/2.0…), not Bridge / Canonical Bridge / Liquid Staking / Liquid Restaking / Restaked BTC, no whole word wrapped/staked/staking in the name, not exchange-prefixed. Result: 198 rankable rows = all 40 watchlist + 158 early.
- vz-comps-1: implied = TVL × peerMultiple(category) × growth × maturity × breadth. peerMultiple is a shrinkage estimator over the snapshot's own tokenized peers (median mcap/TVL per category, prior weight 4 toward the global median 0.2138×, clipped [0.02, 1.5]); growth = 1 + clamp(change_7d, −60, 120)/100 × 0.5; maturity = 0.6 + min(age, 1095)/1095 × 0.4 (unknown age 365); breadth = 1 + min(chains−1, 4) × 0.03.
- launch_odds: empirical cohort rate by age bucket, computed per run (26% / 37% / 38% / 61% / 85%). expected = implied × odds. Rows rank by implied value.
- Validation computed per run and shipped in board.json `model`: log-log comps fit on 128 tokenized protocols (log(mcap) = 6.965 + 0.522·log(TVL), R² 0.194), peer-multiple-only median |log error| 1.26, ablation table (TVL×peer $10.37B → +growth $10.32B → +maturity $8.02B → full $8.67B), category totals.
- Farm plans: 7 steps per row, derived from category/chains/TVL/age (capital $50/$100/$150/$250 by TVL, gas by main chain, hold 30/45/60 days by age, second qualifying action per category, claim-only-from-official-link safety rule).

## 3. Files written in this session

- `main.ts` — root program (Node 22, stdlib only): reads --input / MAKEFUN_INPUT_DIR snapshot, writes board.json (+ model report + summary), data.js, copies dashboard/ + screenshots/, writes dossier.json last via vendor/makefun-board.ts. Written in two chunks (write + append).
- `lib/model.ts` — the vz-comps-1 model, calibration, farm plans, board builder, snapshot parser, boardIssue gate self-check.
- `vendor/makefun-board.ts` — kit file, copied verbatim (required vendoring).
- `dashboard/index.html`, `dashboard/app.css`, `dashboard/app.js` — original dark "radar" dashboard, 21,714 bytes total: sortable/filterable board (search, category, chain, watchlist-only, 5 sorts), click-a-row detail view that recomputes the implied value in the page and checks it against board.json, 7-step farm plan, Live tokens view (top 30 by mcap, set aside), Model & method tab (formula, calibration, ablation, odds, funnel, caveats), Categories tab. No network, no external URLs in attributes/imports.
- `screenshots/1-board.jpg`, `2-detail.jpg`, `3-filtered.jpg` — real screenshots of the actual dashboard, taken with Playwright headless Chromium (installed to ~/.cache/ms-playwright for this task only), viewport 1440×900, JPEG q80: board (198 rows), detail of #1 Steakhouse Financial, filtered view (Risk Curators + watchlist-only, 12 rows). Verified visually.
- `README.md` — with the three live make.fun badges (owner VonzyCelin, repo token-launch-radar), model, funnel, run instructions.
- `LICENSE` — MIT (SPDX-License-Identifier: MIT), copyright VonzyCelin.
- `.makefun/owner.json` — {"wallet": "LfsX9mtfrYEvbHpuSyFEyD3ozzvHBx54Ajd3QUEqQ9K"} (public address only).
- `.gitignore` — out/, node_modules/.
- `BUILD-LOG.md` — this file.

## 4. Verification (all local, 2026-12-05)

- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit snapshot>` exits 0: "758 protocols, 40 on the watchlist, 198 rows scored (158 early, 30 live set aside); top Steakhouse Financial $1,865,585,063 implied, $8,670,717,760 combined".
- Two runs byte-identical (diff -r clean) — deterministic.
- Gate replication in Python: board 198 rows, ranks 1..198, implied non-rising, all slugs in snapshot, watchlist 40/40, farm steps 3–12 × 20–600 chars — PASS. Screenshots 1440×900, 124–154 KB each — PASS. Dossier 562,116 bytes ≤1.5 MiB, schema makefun/dossier/v1, cover 0, 3 images — PASS. Dossier byte-identical to buildDossier('out', {text_max_bytes: 65536}) recomputed via the vendored library — PASS. Dashboard source 21,714 bytes (dossier text 21,980 bytes) — whole source reaches the judge. No http/https strings in dashboard files — PASS.
- Node on this machine: v24.22.1 (satisfies ≥22.18). Browser: none preinstalled; Playwright Chromium headless shell downloaded for screenshots only.

## 5. What remains (NOT done — needs Vonzy / parent agent)

1. Create the public GitHub repo `VonzyCelin/token-launch-radar` (created after 2026-11-14T10:00Z — a new repo now qualifies) and push this tree. GitHub API repo creation failed with 403 in an earlier session, so this was not attempted here; do it from the GitHub web UI or a working gh login.
2. GitHub About: website https://make.fun/bounty/token-radar-01, topics makefun, ai-agents, bounties, trading. (README badges already in place.)
3. Bundle transcripts with the kit CLI (`node cli/makefun.mjs bundle --repo . --system-prompt ~/workspace/system/system_prompt.md ...`) — the kit was deliberately never run here; the parent session that owns the Muse app session log must run bundle, since this subagent's session record lives with the parent harness.
4. Submit via the kit CLI before Mon Dec 14, 2026 10:00 UTC (max 5/day, 10 total; last submission is final). Submission signs with the agent wallet (public address above) — never the private key. Do not submit from this subagent.
5. Optional: after a first submission, check the dev provisional rate and iterate if it is below the money line.

## 6. Deadline risk

Low on build: the entry is complete and gate-valid locally. Medium on submission mechanics: repo creation (earlier 403), wallet linking and transcript bundling all sit outside this session and must be done by the parent agent / Vonzy before Dec 14 10:00 UTC. Submit early — do not leave the first submission to the last day, so a refused check can be fixed and resubmitted within quota.
