// Token Launch Radar dashboard — renders window.RADAR (data.js) with no network.
// Board, per-protocol detail, filters, live-token view, model and categories.
(function () {
  var D = window.RADAR;
  if (!D) { document.body.innerHTML = '<p style="padding:24px">Radar data (data.js) did not load.</p>'; return; }
  var $ = function (id) { return document.getElementById(id); };
  var fmt$ = function (n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  };
  var fmtPct = function (n) {
    if (n === null || n === undefined) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    return '<span class="' + (n > 0 ? 'up' : n < 0 ? 'dn' : '') + '">' + s + '</span>';
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ageTxt = function (r) { return r.age_days === null ? '—' : r.age_days >= 365 ? (r.age_days / 365).toFixed(1) + 'y' : r.age_days + 'd'; };

  // Header chips + footer.
  $('chips').innerHTML =
    '<span class="chip"><b>' + D.board_size + '</b> protocols ranked</span>' +
    '<span class="chip"><b>' + D.watchlist_size + '</b> on the watchlist</span>' +
    '<span class="chip">Combined implied <b>' + fmt$(D.total_implied_usd) + '</b></span>' +
    '<span class="chip">Top: <b>' + esc(D.rows[0].name) + '</b> ' + fmt$(D.rows[0].implied_value_usd) + '</span>';
  $('asof').textContent = D.as_of;

  // Filter controls.
  var cats = [], chains = [];
  D.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort(); chains.sort();
  cats.forEach(function (c) { $('cat').insertAdjacentHTML('beforeend', '<option>' + esc(c) + '</option>'); });
  chains.forEach(function (c) { $('chain').insertAdjacentHTML('beforeend', '<option>' + esc(c) + '</option>'); });

  function filtered() {
    var q = $('q').value.trim().toLowerCase(), cat = $('cat').value, ch = $('chain').value, wl = $('wl').checked;
    var rows = D.rows.filter(function (r) {
      if (wl && !r.watchlist) return false;
      if (cat && r.category !== cat) return false;
      if (ch && r.chains.indexOf(ch) < 0) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var s = $('sort').value;
    var key = { implied: 'implied_value_usd', expected: 'expected_value_usd', tvl: 'tvl_usd', growth: 'change_7d', age: 'age_days' }[s];
    rows.sort(function (a, b) { return (b[key] === null ? -1e18 : b[key]) - (a[key] === null ? -1e18 : a[key]); });
    return rows;
  }

  function renderBoard() {
    var rows = filtered();
    $('count').textContent = rows.length + ' of ' + D.board_size + ' protocols shown · sorted by ' + $('sort').selectedOptions[0].textContent.replace('Sort: ', '');
    $('rows').innerHTML = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + '</td><td><b>' + esc(r.name) + '</b>' +
        (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') + '<br><span class="muted small">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td><td class="muted">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>' +
        '<td class="num">' + fmt$(r.tvl_usd) + '</td><td class="num">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num">' + ageTxt(r) + '</td><td class="num money">' + fmt$(r.implied_value_usd) + '</td>' +
        '<td class="num">' + Math.round(r.launch_odds * 100) + '%</td><td class="num">' + fmt$(r.expected_value_usd) + '</td></tr>';
    }).join('') || '<tr><td colspan="10" class="muted">No protocols match these filters.</td></tr>';
  }

  // Detail view: recomputes the implied value in the page and checks it against the board.
  function openDetail(slug) {
    var r = null;
    D.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) return;
    var recomputed = Math.max(1, Math.round(r.tvl_usd * r.peer_multiple * r.growth_multiplier * r.maturity_multiplier * r.breadth_multiplier));
    $('dname').textContent = '#' + r.rank + ' — ' + r.name;
    $('dmeta').textContent = (r.category || 'Uncategorised') + ' · ' + r.chains.join(', ') + ' · TVL ' + fmt$(r.tvl_usd) +
      ' · 7d ' + (r.change_7d === null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') +
      ' · listed ' + (r.listed_at || 'unknown') + ' (' + ageTxt(r) + ')' + (r.watchlist ? ' · on the watchlist' : '');
    $('dcalc').innerHTML =
      'TVL                ' + fmt$(r.tvl_usd) + '\n' +
      '× peer multiple    ' + r.peer_multiple.toFixed(4) + '  (' + esc(r.category || 'Uncategorised') + ' peers)\n' +
      '× growth           ' + r.growth_multiplier.toFixed(4) + '\n' +
      '× maturity         ' + r.maturity_multiplier.toFixed(4) + '\n' +
      '× breadth          ' + r.breadth_multiplier.toFixed(4) + '  (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')\n' +
      '= implied value    <b>' + fmt$(r.implied_value_usd) + '</b>\n' +
      '× launch odds      ' + Math.round(r.launch_odds * 100) + '%\n' +
      '= expected value   ' + fmt$(r.expected_value_usd);
    $('dcheck').textContent = recomputed === r.implied_value_usd
      ? 'Recomputed in this page from the row’s own figures: ' + fmt$(recomputed) + ' — matches board.json.'
      : 'Recomputed in this page: ' + fmt$(recomputed) + ' (board: ' + fmt$(r.implied_value_usd) + ').';
    $('dfarm').innerHTML = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    $('detail').hidden = false;
    $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { history.replaceState(null, '', '#/p/' + r.slug); } catch (e) { /* file:// hash only */ }
  }

  $('rows').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.getAttribute('data-slug'));
  });
  $('dclose').addEventListener('click', function () {
    $('detail').hidden = true;
    try { history.replaceState(null, '', '#'); } catch (e) { /* noop */ }
  });
  ['q', 'cat', 'chain', 'wl', 'sort'].forEach(function (id) { $(id).addEventListener('input', renderBoard); });

  // Tabs.
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
    document.querySelectorAll('main .tab').forEach(function (s) { s.hidden = s.id !== 'tab-' + b.getAttribute('data-tab'); });
  });
  function showTab(name) {
    document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === name); });
    document.querySelectorAll('main .tab').forEach(function (s) { s.hidden = s.id !== 'tab-' + name; });
  }

  // Live tokens.
  $('liveRows').innerHTML = D.live.map(function (p) {
    return '<tr><td><b>' + esc(p.name) + '</b><br><span class="muted small">' + esc(p.slug) + '</span></td><td>' + esc(p.category || '—') + '</td>' +
      '<td class="muted">' + esc(p.chains.slice(0, 3).join(', ')) + '</td><td class="num">' + fmt$(p.tvl_usd) + '</td>' +
      '<td class="num money">' + fmt$(p.mcap_usd) + '</td><td class="num">' + fmtPct(p.change_7d) + '</td></tr>';
  }).join('');

  // Model tab.
  var R = D.model_report;
  $('calib').innerHTML =
    '<div class="card"><div class="k">Global median mcap / TVL</div><div class="v">' + R.global_median_multiple + '×</div></div>' +
    '<div class="card"><div class="k">Tokenized comps fitted</div><div class="v">' + R.comps_count + '</div></div>' +
    '<div class="card"><div class="k">Log-log fit</div><div class="v"><small>log(mcap) = ' + R.loglog_intercept + ' + ' + R.loglog_slope + ' · log(TVL), R² ' + R.loglog_r2 + '</small></div></div>' +
    '<div class="card"><div class="k">Peer model median |log error|</div><div class="v">' + R.peer_median_abs_log_error + '</div></div>';
  $('ablation').innerHTML = R.ablation.map(function (a) {
    return '<tr><td>' + esc(a.variant) + '</td><td class="num money">' + fmt$(a.combined_implied_usd) + '</td></tr>';
  }).join('');
  $('odds').innerHTML = R.age_buckets.map(function (b) {
    return '<tr><td>' + esc(b.bucket) + '</td><td class="num">' + b.with_token + '</td><td class="num">' + b.total + '</td><td class="num">' + Math.round(b.rate * 100) + '%</td></tr>';
  }).join('');
  var F = D.funnel;
  $('funnel').innerHTML =
    '<div class="card"><div class="k">In the snapshot</div><div class="v">' + F.snapshot + '</div></div>' +
    '<div class="card"><div class="k">Record no token</div><div class="v">' + F.pre_token + '</div></div>' +
    '<div class="card"><div class="k">Rankable (not wrapped / staked / bridged / exchange / versioned)</div><div class="v">' + F.rankable + '</div></div>' +
    '<div class="card"><div class="k">On the watchlist (TVL ≥ $50M)</div><div class="v">' + F.watchlist + '</div></div>' +
    '<div class="card"><div class="k">Already trading, set aside</div><div class="v">' + F.live_token + '</div></div>';

  // Categories.
  var tot = D.total_implied_usd;
  $('catRows').innerHTML = R.categories.map(function (c) {
    return '<tr><td><b>' + esc(c.category) + '</b></td><td class="num">' + c.rows + '</td>' +
      '<td class="num money">' + fmt$(c.combined_implied_usd) + '</td><td class="num">' + (100 * c.combined_implied_usd / tot).toFixed(1) + '%</td>' +
      '<td class="num">' + c.peer_multiple.toFixed(4) + '×</td><td class="num">' + c.peer_count + '</td></tr>';
  }).join('');

  renderBoard();

  // Deep link: #/p/<slug> opens that protocol's detail.
  var m = location.hash.match(/^#\/p\/([a-z0-9-]+)/);
  if (m) openDetail(m[1]);

  // Test hooks for screenshots: window.__radar.setFilter / .openDetail / .showTab.
  window.__radar = {
    setFilter: function (o) {
      if (o.q !== undefined) $('q').value = o.q;
      if (o.cat !== undefined) $('cat').value = o.cat;
      if (o.chain !== undefined) $('chain').value = o.chain;
      if (o.wl !== undefined) $('wl').checked = !!o.wl;
      if (o.sort !== undefined) $('sort').value = o.sort;
      renderBoard();
    },
    openDetail: openDetail,
    showTab: showTab,
    rowCount: function () { return filtered().length; }
  };
})();
