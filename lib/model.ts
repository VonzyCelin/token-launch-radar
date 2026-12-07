// Token Launch Radar — model "vz-comps-1" (Node 22, standard library only).
//
// What the board ranks: every protocol in the sealed DefiLlama snapshot that
// records no token (no market cap, no CoinGecko id, no symbol) and is not a
// wrapped, staked or bridged product of a token that already trades, an
// exchange, or a versioned pool of another protocol. The snapshot's 40-row
// watchlist (TVL >= floor) is the floor, never the ceiling: this board ranks
// all 198 protocols that pass the rule, watchlist and early rows alike.
//
// Implied value — fitted from the snapshot itself on every run, never from a
// hardcoded list of names:
//
//   peerMultiple(cat) = clip( (n * median(mcap/TVL of cat's tokenized peers)
//                              + 4 * globalMedian) / (n + 4), 0.02, 1.5 )
//   growthMult   = 1 + clamp(change_7d, -60, 120) / 100 * 0.5
//   maturityMult = 0.6 + min(age_days, 1095) / 1095 * 0.4   (unknown age: 365)
//   breadthMult  = 1 + min(chains - 1, 4) * 0.03
//   implied      = max(1, round(TVL * peerMultiple * growthMult
//                                * maturityMult * breadthMult))
//
// The peer multiple is a shrinkage estimator: a category with few tokenized
// peers is pulled toward the global median (prior weight 4), and the clip
// stops one wild peer (a single-token category at 400x mcap/TVL) from
// deciding a whole category. A log-log comps curve
// log(mcap) = a + b * log(TVL) is fitted on the same tokenized protocols and
// reported as validation, with its R^2 and the peer model's median absolute
// log error against the comps' real market caps.
//
// launch_odds is an empirical cohort rate, computed per run: among dated
// protocols that are neither exchanges nor versioned pools, the share that
// already have a token, by age bucket. It is a cohort rate, never a launch
// date — the snapshot carries no launch dates, so no launch clock is built.
// expected_value_usd = implied * launch_odds. Rows rank by implied value.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  peer_prior_weight: number;
  peer_clip_low: number;
  peer_clip_high: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
}

export const MODEL: ModelConstants = {
  peer_prior_weight: 4,
  peer_clip_low: 0.02,
  peer_clip_high: 1.5,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  breadth_per_chain: 0.03,
  breadth_max_chains: 4,
};

export const MODEL_VERSION = 'vz-comps-1';
export const LIVE_ROWS = 30;

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  expected_value_usd: number;
  launch_odds: number;
  model: {
    peer_multiple: number;
    peer_count: number;
    category_median_multiple: number | null;
    global_median_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  expected_value_usd: number;
  launch_odds: number;
  watchlist: boolean;
  peer_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface CategoryStat {
  category: string;
  rows: number;
  combined_implied_usd: number;
  peer_count: number;
  peer_multiple: number;
}

export interface ModelReport {
  version: string;
  peer_prior_weight: number;
  peer_clip: [number, number];
  global_median_multiple: number;
  comps_count: number;
  loglog_intercept: number;
  loglog_slope: number;
  loglog_r2: number;
  peer_median_abs_log_error: number;
  age_buckets: { bucket: string; with_token: number; total: number; rate: number }[];
  ablation: { variant: string; combined_implied_usd: number }[];
  categories: CategoryStat[];
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  model_report: ModelReport;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  funnel: { snapshot: number; pre_token: number; rankable: number; watchlist: number; live_token: number };
  total_implied_usd: number;
  total_expected_usd: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round3 = (n: number): number => Math.round(n * 1e3) / 1e3;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  if (v.length === 0) return 0;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** Categories that are wrapped, staked, bridged products of a token that trades, or exchanges. */
const EXCLUDED_CATEGORIES = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX',
]);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool, not a wrapped/staked/bridged product. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((e) => p.name.startsWith(e))) return false;
  return true;
}

/** Whether a protocol belongs in the launch-odds cohort (dated, not excluded, not versioned). */
function inCohort(p: SnapshotProtocol): boolean {
  if (p.listed_at === null) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  return true;
}

function ageBucket(age: number): string {
  if (age < 180) return '0–180 days';
  if (age < 365) return '180–365 days';
  if (age < 730) return '365–730 days';
  if (age < 1100) return '730–1100 days';
  return '1100+ days';
}

export interface Calibration {
  globalMedian: number;
  byCategory: Map<string, { median: number | null; n: number; multiple: number }>;
  comps: SnapshotProtocol[];
  loglog: { intercept: number; slope: number; r2: number; n: number };
  peerMedianAbsLogError: number;
  oddsByBucket: Map<string, number>;
  buckets: { bucket: string; with_token: number; total: number; rate: number }[];
}

export function calibrate(snapshot: Snapshot, model: ModelConstants): Calibration {
  const comps = snapshot.protocols.filter(
    (p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
  const globalMedian = median(comps.map((p) => p.mcap_usd! / p.tvl_usd));
  const byCat = new Map<string, SnapshotProtocol[]>();
  for (const p of comps) {
    const key = p.category ?? 'Uncategorised';
    const arr = byCat.get(key) ?? [];
    arr.push(p);
    byCat.set(key, arr);
  }
  const byCategory = new Map<string, { median: number | null; n: number; multiple: number }>();
  for (const [cat, arr] of byCat) {
    const med = median(arr.map((p) => p.mcap_usd! / p.tvl_usd));
    const multiple = Math.min(
      model.peer_clip_high,
      Math.max(model.peer_clip_low, (arr.length * med + model.peer_prior_weight * globalMedian) / (arr.length + model.peer_prior_weight)),
    );
    byCategory.set(cat, { median: round4(med), n: arr.length, multiple: round4(multiple) });
  }
  // Log-log comps curve, least squares on the tokenized protocols.
  const xs = comps.map((p) => Math.log(p.tvl_usd));
  const ys = comps.map((p) => Math.log(p.mcap_usd!));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i]! - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const intercept = my - slope * mx;
  const ssRes = xs.reduce((a, x, i) => a + (ys[i]! - (intercept + slope * x)) ** 2, 0);
  const ssTot = ys.reduce((a, y) => a + (y - my) ** 2, 0);
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  // Peer model's in-sample check: implied (peer multiple only) vs real mcap, median |log error|.
  const errs = comps.map((p) => {
    const entry = byCategory.get(p.category ?? 'Uncategorised');
    const mult = entry?.multiple ?? globalMedian;
    return Math.abs(Math.log((p.tvl_usd * mult) / p.mcap_usd!));
  });
  const peerMedianAbsLogError = median(errs);
  // Launch odds by age bucket, empirical cohort rates.
  const bucketCounts = new Map<string, { with_token: number; total: number }>();
  for (const p of snapshot.protocols) {
    if (!inCohort(p)) continue;
    const age = ageDays(snapshot.as_of, p.listed_at);
    if (age === null) continue;
    const b = ageBucket(age);
    const c = bucketCounts.get(b) ?? { with_token: 0, total: 0 };
    c.total += 1;
    if (!isPreToken(p)) c.with_token += 1;
    bucketCounts.set(b, c);
  }
  const order = ['0–180 days', '180–365 days', '365–730 days', '730–1100 days', '1100+ days'];
  const buckets = order.map((bucket) => {
    const c = bucketCounts.get(bucket) ?? { with_token: 0, total: 0 };
    return { bucket, with_token: c.with_token, total: c.total, rate: c.total === 0 ? 0 : round3(c.with_token / c.total) };
  });
  const oddsByBucket = new Map(buckets.map((b) => [b.bucket, b.rate]));
  return {
    globalMedian: round4(globalMedian),
    byCategory,
    comps,
    loglog: { intercept: round3(intercept), slope: round3(slope), r2: round3(r2), n: comps.length },
    peerMedianAbsLogError: round3(peerMedianAbsLogError),
    oddsByBucket,
    buckets,
  };
}

export function peerMultipleFor(p: SnapshotProtocol, cal: Calibration, model: ModelConstants): number {
  const entry = cal.byCategory.get(p.category ?? 'Uncategorised');
  if (entry !== undefined) return entry.multiple;
  return Math.min(model.peer_clip_high, Math.max(model.peer_clip_low, cal.globalMedian));
}

export function impliedValue(
  p: SnapshotProtocol,
  asOf: string,
  cal: Calibration,
  model: ModelConstants,
): { implied: number; peer: number; growthPct: number; growthMult: number; maturityMult: number; breadthMult: number; age: number | null } {
  const age = ageDays(asOf, p.listed_at);
  const peer = peerMultipleFor(p, cal, model);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, finite(p.change_7d, 0)));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const breadthMult = 1 + Math.min(Math.max(p.chains.length - 1, 0), model.breadth_max_chains) * model.breadth_per_chain;
  const implied = Math.max(1, Math.round(p.tvl_usd * peer * growthMult * maturityMult * breadthMult));
  return { implied, peer, growthPct, growthMult, maturityMult, breadthMult, age };
}

export function launchOdds(p: SnapshotProtocol, asOf: string, cal: Calibration): number {
  const age = ageDays(asOf, p.listed_at);
  if (age === null) return cal.oddsByBucket.get('365–730 days') ?? 0.38;
  return cal.oddsByBucket.get(ageBucket(age)) ?? 0.38;
}

// ---------------------------------------------------------------- farm plans

function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function gasFor(chain: string): string {
  if (chain === 'Ethereum') return 'about $12';
  if (chain === 'Solana') return 'about $0.05';
  if (['Base', 'Arbitrum', 'Optimism', 'Polygon', 'Unichain', 'Ink', 'Sonic', 'Berachain', 'Hyperliquid L1'].includes(chain)) return 'about $1';
  return 'about $0.50';
}

interface CategoryPlan {
  main: (name: string, capital: number, chain: string) => string;
  second: (name: string, capital: number, chain: string) => string;
}

function categoryPlan(p: SnapshotProtocol): CategoryPlan {
  const c = (p.category ?? '').toLowerCase();
  const lend: CategoryPlan = {
    main: (n, k, ch) => `Supply $${k} of USDC to ${n} on ${ch} and keep the position open.`,
    second: (n, k, ch) => `Borrow a small amount against the supply on ${n}, then repay it in full.`,
  };
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return lend;
  if (c.includes('dex') || c.includes('liquidity manager') || c.includes('leveraged farm')) return {
    main: (n, k, ch) => `Provide $${k} of liquidity to ${n}'s main pool on ${ch} and keep the position open.`,
    second: (n, k, ch) => `Swap $${Math.max(10, Math.round(k / 5))} through ${n} on ${ch} once a week.`,
  };
  if (c.includes('bridge')) return {
    main: (n, k, ch) => `Bridge $${k} of USDC to ${ch} through ${n} and use the bridged funds in its app.`,
    second: (n, k, ch) => `Bridge a second, smaller amount back through ${n} the following week.`,
  };
  if (c.includes('staking') || c.includes('restak')) return {
    main: (n, k, ch) => `Stake $${k} of the chain's staking asset through ${n} and keep the receipt.`,
    second: (n, k, ch) => `Restake or delegate the receipt token once through ${n} if it offers the option.`,
  };
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options') || c.includes('basis')) return {
    main: (n, k, ch) => `Deposit $${k} of USDC as margin on ${n} and open one small hedge.`,
    second: (n, k, ch) => `Close the hedge, then open a second small position in the opposite direction.`,
  };
  if (c.includes('prediction')) return {
    main: (n, k, ch) => `Fund $${k} and place one market position on ${n}.`,
    second: (n, k, ch) => `Place a second, smaller position on a different market on ${n}.`,
  };
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield aggregator') || c.includes('yield')) return {
    main: (n, k, ch) => `Deposit $${k} into a ${n} vault on ${ch} and keep the shares.`,
    second: (n, k, ch) => `Deposit a second, smaller amount into a different ${n} vault on ${ch}.`,
  };
  if (c.includes('stable')) return {
    main: (n, k, ch) => `Mint or deposit $${k} of the stable asset through ${n} on ${ch}.`,
    second: (n, k, ch) => `Swap a small amount of the stable asset on ${n}'s own market on ${ch}.`,
  };
  if (c.includes('rwa')) return {
    main: (n, k, ch) => `Mint $${k} of the protocol's yield asset on ${ch} and hold it.`,
    second: (n, k, ch) => `Use the minted asset once as collateral or in a vault ${n} supports.`,
  };
  if (c.includes('insurance')) return {
    main: (n, k, ch) => `Buy $${k} of cover from ${n} on ${ch} and keep the policy.`,
    second: (n, k, ch) => `Provide $${Math.max(10, Math.round(k / 5))} to a ${n} cover pool on ${ch}.`,
  };
  if (c.includes('launchpad')) return {
    main: (n, k, ch) => `Commit $${k} to one live sale or pool on ${n} on ${ch}.`,
    second: (n, k, ch) => `Vote or stake the sale receipt once on ${n} if it offers the option.`,
  };
  if (c.includes('payment')) return {
    main: (n, k, ch) => `Send $${k} through ${n} on ${ch} to a wallet you control.`,
    second: (n, k, ch) => `Repeat the payment once a week for three weeks through ${n}.`,
  };
  return {
    main: (n, k, ch) => `Deposit $${k} of USDC into ${n} on ${ch} and keep the position open.`,
    second: (n, k, ch) => `Use a second feature of ${n} once — a swap, a vote or a claim — on ${ch}.`,
  };
}

export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const plan = categoryPlan(p);
  return [
    { text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`, cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
    { text: plan.main(p.name, capital, chain), cost: `$${capital} of capital and ${gas} of gas`, time: '15 minutes to set up' },
    { text: plan.second(p.name, capital, chain), cost: `${gas} of gas`, time: '10 minutes' },
    { text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`, cost: 'about $2 of gas a week', time: '10 minutes a week' },
    { text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, cost: `the $${capital} stays in the position`, time: `${hold} days` },
    { text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
    { text: `Write the wallet, the dates and every transaction in a farm log, then unwind in small steps and check each one landed.`, cost: 'nothing but the log', time: '5 minutes' },
  ];
}

// ---------------------------------------------------------------- board

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; cal: Calibration } {
  const cal = calibrate(snapshot, model);
  const watch = new Set(snapshot.watchlist);
  const chosen = snapshot.protocols.filter(isRankable);
  const scored = chosen.map((p) => {
    const v = impliedValue(p, snapshot.as_of, cal, model);
    const odds = launchOdds(p, snapshot.as_of, cal);
    return { p, v, odds };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const board: BoardRow[] = scored.map((s, i) => {
    const entry = cal.byCategory.get(s.p.category ?? 'Uncategorised');
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      watchlist: watch.has(s.p.slug),
      age_days: s.v.age,
      implied_value_usd: s.v.implied,
      expected_value_usd: Math.max(1, Math.round(s.v.implied * s.odds)),
      launch_odds: s.odds,
      model: {
        peer_multiple: round4(s.v.peer),
        peer_count: entry?.n ?? 0,
        category_median_multiple: entry?.median ?? null,
        global_median_multiple: cal.globalMedian,
        growth_pct: round4(s.v.growthPct),
        growth_multiplier: round4(s.v.growthMult),
        maturity_multiplier: round4(s.v.maturityMult),
        breadth_multiplier: round4(s.v.breadthMult),
        age_days: s.v.age,
      },
      farm_steps: farmSteps(s.p, s.v.age).map(stepText),
    };
  });
  return { board, cal };
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d }));
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    expected_value_usd: row.expected_value_usd,
    launch_odds: row.launch_odds,
    watchlist: row.watchlist,
    peer_multiple: row.model.peer_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    farm_steps: row.farm_steps,
  };
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData; report: ModelReport } {
  const { board, cal } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !r.watchlist).length;
  const preToken = snapshot.protocols.filter(isPreToken).length;
  const rankable = board.length;
  // Ablation: combined implied value with each factor switched off in turn.
  const total = (rows: BoardRow[]) => rows.reduce((a, r) => a + r.implied_value_usd, 0);
  const ablation = [
    { variant: 'TVL x peer multiple only', combined_implied_usd: Math.round(board.reduce((a, r) => a + r.tvl_usd * r.model.peer_multiple, 0)) },
    { variant: '+ 7-day growth', combined_implied_usd: Math.round(board.reduce((a, r) => a + r.tvl_usd * r.model.peer_multiple * r.model.growth_multiplier, 0)) },
    { variant: '+ maturity', combined_implied_usd: Math.round(board.reduce((a, r) => a + r.tvl_usd * r.model.peer_multiple * r.model.growth_multiplier * r.model.maturity_multiplier, 0)) },
    { variant: 'full model (+ breadth)', combined_implied_usd: total(board) },
  ];
  const catMap = new Map<string, CategoryStat>();
  for (const r of board) {
    const key = r.category ?? 'Uncategorised';
    const s = catMap.get(key) ?? { category: key, rows: 0, combined_implied_usd: 0, peer_count: r.model.peer_count, peer_multiple: r.model.peer_multiple };
    s.rows += 1;
    s.combined_implied_usd += r.implied_value_usd;
    catMap.set(key, s);
  }
  const categories = [...catMap.values()].sort((a, b) => b.combined_implied_usd - a.combined_implied_usd);
  const report: ModelReport = {
    version: MODEL_VERSION,
    peer_prior_weight: model.peer_prior_weight,
    peer_clip: [model.peer_clip_low, model.peer_clip_high],
    global_median_multiple: cal.globalMedian,
    comps_count: cal.comps.length,
    loglog_intercept: cal.loglog.intercept,
    loglog_slope: cal.loglog.slope,
    loglog_r2: cal.loglog.r2,
    peer_median_abs_log_error: cal.peerMedianAbsLogError,
    age_buckets: cal.buckets,
    ablation,
    categories,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    model_report: report,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    funnel: {
      snapshot: snapshot.protocols.length,
      pre_token: preToken,
      rankable: rankable,
      watchlist: snapshot.watchlist.length,
      live_token: snapshot.protocols.length - preToken,
    },
    total_implied_usd: total(board),
    total_expected_usd: board.reduce((a, r) => a + r.expected_value_usd, 0),
    rows: board.map(radarRow),
    live,
  };
  return { board, radar, report };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
